import type { NoteEvent } from '../input/types'
import type { SongNote } from './song'

export type Verdict = {
  kind: 'ok' | 'early' | 'late' | 'wrong' | 'ignored' | 'hint'
  midi: number
  note?: SongNote
}

export type Result = {
  total: number
  /** 0..100 */
  accuracy: number
  /** Veces que falló cada nota pedida. */
  hard: Map<number, number>
  /** Desviación típica en segundos; positiva si se toca tarde. Solo en ritmo. */
  offset: number | null
}

type Played = Pick<NoteEvent, 'midi' | 'time' | 'source'>

const ECHO_SECONDS = 0.25
const count = (map: Map<number, number>, midi: number) => map.set(midi, (map.get(midi) ?? 0) + 1)

/** Modo espera: no avanza hasta que suena lo que toca. */
export class WaitSession {
  private readonly steps: SongNote[][]
  private step = 0
  private pending: SongNote[]
  private failed = false
  private clean = 0
  private hard = new Map<number, number>()
  private last: { midi: number; time: number } | null = null
  readonly played = new Set<SongNote>()

  constructor(
    private readonly notes: SongNote[],
    private readonly strictOctave = false,
  ) {
    const byBeat = new Map<number, SongNote[]>()
    for (const note of notes) byBeat.set(note.beat, [...(byBeat.get(note.beat) ?? []), note])
    this.steps = [...byBeat.entries()].sort((a, b) => a[0] - b[0]).map(([, group]) => group)
    this.pending = [...(this.steps[0] ?? [])]
  }

  get done() {
    return this.step >= this.steps.length
  }
  get expected(): readonly SongNote[] {
    return this.pending
  }
  get stepSize() {
    return this.steps[this.step]?.length ?? 0
  }
  get stepIndex() {
    return this.step
  }
  get beat() {
    return (this.steps[this.step] ?? this.steps.at(-1))?.[0].beat ?? 0
  }
  get progress() {
    return this.played.size / this.notes.length
  }

  play({ midi, time, source }: Played): Verdict {
    if (this.done) return { kind: 'ignored', midi }
    const isPolyStep = this.stepSize >= 2
    const match =
      this.pending.find((n) => n.midi === midi) ??
      // El micrófono puede confundir la octava por los armónicos.
      (source === 'mic' && !this.strictOctave ? this.pending.find((n) => Math.abs(n.midi - midi) === 12) : undefined)
    if (match) {
      this.last = { midi, time }
      this.hit(match)
      return { kind: 'ok', midi, note: match }
    }
    if (source === 'mic' && isPolyStep) {
      // Descarta repeticiones de una nota ya acertada en este mismo acorde.
      const alreadyHit = this.steps[this.step].some(
        (n) => this.played.has(n) && (n.midi === midi || (!this.strictOctave && Math.abs(n.midi - midi) === 12)),
      )
      if (alreadyHit) return { kind: 'ignored', midi }
      // En pasos de varias notas por micrófono, una nota no esperada no penaliza.
      return { kind: 'hint', midi, note: this.pending[0] }
    }
    // La nota anterior, que aún resuena, no es un error.
    if (source === 'mic' && this.last?.midi === midi && time - this.last.time < ECHO_SECONDS) {
      return { kind: 'ignored', midi }
    }
    this.failed = true
    count(this.hard, this.pending[0].midi)
    return { kind: 'wrong', midi, note: this.pending[0] }
  }

  /** «Sí la toqué»: da por buena la nota pedida y retira sus fallos. */
  forgive() {
    if (this.done) return
    for (const note of [...this.pending]) {
      this.hard.delete(note.midi)
      this.failed = false
      this.hit(note)
    }
  }

  private hit(note: SongNote) {
    this.played.add(note)
    this.pending.splice(this.pending.indexOf(note), 1)
    if (this.pending.length) return
    if (!this.failed) this.clean++
    this.failed = false
    this.step++
    this.pending = [...(this.steps[this.step] ?? [])]
  }

  result(): Result {
    const total = this.steps.length
    return { total, accuracy: Math.round((this.clean / total) * 100), hard: this.hard, offset: null }
  }
}

const GOOD_SECONDS = 0.16
const REACH_SECONDS = 0.4

/** Modo ritmo: la canción avanza sola y se evalúa cuándo suena cada nota. */
export class RhythmSession {
  readonly played = new Set<SongNote>()
  readonly missed = new Set<SongNote>()
  private points = 0
  private offsets: number[] = []
  private hard = new Map<number, number>()

  constructor(private readonly notes: SongNote[]) {}

  get done() {
    return this.played.size + this.missed.size >= this.notes.length
  }
  get progress() {
    return (this.played.size + this.missed.size) / this.notes.length
  }
  get expected(): readonly SongNote[] {
    const next = this.notes.find((n) => !this.played.has(n) && !this.missed.has(n))
    return next ? this.notes.filter((n) => n.beat === next.beat && !this.played.has(n) && !this.missed.has(n)) : []
  }
  get stepSize() {
    const next = this.notes.find((n) => !this.played.has(n) && !this.missed.has(n))
    return next ? this.notes.filter((n) => n.beat === next.beat).length : 0
  }
  get stepIndex() {
    const next = this.notes.find((n) => !this.played.has(n) && !this.missed.has(n))
    return next ? next.beat : -1
  }

  /** Alcance en pulsos: nunca más de medio pulso y algo, para no robar la nota vecina. */
  private reach(beatsPerSecond: number) {
    return Math.min(REACH_SECONDS * beatsPerSecond, 0.6)
  }

  play({ midi, source }: Played, beat: number, beatsPerSecond: number): Verdict {
    const reach = this.reach(beatsPerSecond)
    let best: SongNote | undefined
    for (const note of this.notes) {
      if (this.played.has(note) || this.missed.has(note)) continue
      if (note.midi !== midi && !(source === 'mic' && Math.abs(note.midi - midi) === 12)) continue
      const distance = Math.abs(note.beat - beat)
      if (distance <= reach && (!best || distance < Math.abs(best.beat - beat))) best = note
    }
    if (!best) {
      if (source === 'mic' && this.stepSize >= 2 && this.expected.length) {
        return { kind: 'hint', midi, note: this.expected[0] }
      }
      return { kind: this.expected.length ? 'wrong' : 'ignored', midi, note: this.expected[0] }
    }
    const offset = (beat - best.beat) / beatsPerSecond
    this.played.add(best)
    this.offsets.push(offset)
    const good = Math.abs(offset) <= GOOD_SECONDS
    this.points += good ? 1 : 0.5
    return { kind: good ? 'ok' : offset < 0 ? 'early' : 'late', midi, note: best }
  }

  /** Marca como perdidas las notas que ya no se pueden tocar a tiempo. */
  advance(beat: number, beatsPerSecond: number) {
    const lost: SongNote[] = []
    for (const note of this.notes) {
      if (this.played.has(note) || this.missed.has(note)) continue
      if (beat - note.beat <= this.reach(beatsPerSecond)) continue
      this.missed.add(note)
      count(this.hard, note.midi)
      lost.push(note)
    }
    return lost
  }

  result(): Result {
    const sorted = [...this.offsets].sort((a, b) => a - b)
    return {
      total: this.notes.length,
      accuracy: Math.round((this.points / this.notes.length) * 100),
      hard: this.hard,
      offset: sorted.length >= 4 ? sorted[Math.floor(sorted.length / 2)] : null,
    }
  }
}

export const starsFor = (accuracy: number) => (accuracy >= 95 ? 3 : accuracy >= 80 ? 2 : 1)
