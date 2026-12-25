import { PitchDetector } from 'pitchy'
import { frequencyToMidi } from './notes'
import type { NoteEvent } from './types'

/** Lo que oye el micrófono en un instante, para mostrarlo en pantalla. */
export type Frame = {
  time: number
  rms: number
  gate: number
  clarity: number
  /** Nota con decimales (60.1 = Do central, 10 cents alto), o null si no hay tono. */
  pitch: number | null
}

export type DetectedNote = NoteEvent & {
  /** Desviación respecto a la nota afinada, en cents. */
  cents: number
  /** Momento en que se tomó la decisión; `time` es el del ataque. */
  detectedAt: number
}

type Options = {
  sampleRate: number
  a4?: number
  onNote: (note: DetectedNote) => void
  onFrame?: (frame: Frame) => void
}

const HOP_SECONDS = 0.0107
const WINDOW_HOPS = 4
const MIN_CLARITY = 0.9
const MIN_MIDI = 36
const MAX_MIDI = 96
const WARMUP_SECONDS = 0.3
const REFRACTORY_SECONDS = 0.1
const PENDING_SECONDS = 0.4
const ONSET_RATIO = 1.4
const STABLE_HOPS_AFTER_ONSET = 3
const STABLE_HOPS_WITHOUT_ONSET = 6
// Intervalos entre una nota y sus armónicos. Mientras una nota se apaga, el
// detector puede saltar a uno de ellos sin que se haya tocado nada nuevo.
const HARMONIC_INTERVALS = new Set([12, 19, 24, 28, 31, 34, 36])

/**
 * Detecta notas sueltas de piano. No depende del navegador: recibe muestras y
 * emite notas, así que se puede probar con grabaciones.
 *
 * Busca el ataque (subida brusca de volumen), espera a que la ventana de
 * análisis contenga solo sonido posterior al ataque y exige que el tono se
 * mantenga estable durante varios análisis.
 */
export class NoteDetector {
  private readonly sampleRate: number
  private readonly a4: number
  private readonly onNote: Options['onNote']
  private readonly onFrame: Options['onFrame']

  private readonly hop: number
  private readonly window: Float32Array
  private readonly pitchDetector: PitchDetector<Float32Array>

  private filled = 0 // muestras del salto actual ya copiadas
  private startFrame: number | null = null
  private endFrame = 0
  private hops = 0

  private rmsHistory: number[] = []
  private noiseFloor = Infinity
  private pendingOnset: number | null = null
  private lastOnset = -Infinity
  private candidate: number | null = null
  private candidateHops = 0
  private active: number | null = null

  constructor({ sampleRate, a4 = 440, onNote, onFrame }: Options) {
    this.sampleRate = sampleRate
    this.a4 = a4
    this.onNote = onNote
    this.onFrame = onFrame
    this.hop = Math.round(sampleRate * HOP_SECONDS)
    this.window = new Float32Array(this.hop * WINDOW_HOPS)
    this.pitchDetector = PitchDetector.forFloat32Array(this.window.length)
  }

  /** `frame` es la posición de la primera muestra en el reloj de audio. */
  process(samples: Float32Array, frame: number) {
    if (this.startFrame === null) {
      this.startFrame = frame
      this.endFrame = frame
    }
    let read = 0
    while (read < samples.length) {
      const count = Math.min(this.hop - this.filled, samples.length - read)
      const offset = this.window.length - this.hop + this.filled
      this.window.set(samples.subarray(read, read + count), offset)
      this.filled += count
      read += count
      if (this.filled === this.hop) {
        this.endFrame = frame + read
        this.analyze()
        this.window.copyWithin(0, this.hop)
        this.filled = 0
      }
    }
  }

  private analyze() {
    this.hops++
    const end = this.endFrame / this.sampleRate
    const elapsed = (this.hops * this.hop) / this.sampleRate
    const rms = this.recentRms()

    // El ruido de fondo baja rápido y sube muy despacio, para no confundir una
    // nota larga con ruido.
    if (this.hops >= WINDOW_HOPS) this.noiseFloor = Math.min(rms, this.noiseFloor * 1.0005)
    const gate = Math.min(0.02, Math.max(0.0015, this.noiseFloor * 4))

    const previous = this.rmsHistory.at(-3) ?? rms
    this.rmsHistory.push(rms)
    if (this.rmsHistory.length > 3) this.rmsHistory.shift()

    const { clarity, pitch } = this.findPitch(rms, gate)
    this.onFrame?.({ time: end, rms, gate, clarity, pitch })
    if (elapsed < WARMUP_SECONDS) return

    const isOnset =
      rms > gate && rms > previous * ONSET_RATIO && end - this.lastOnset > REFRACTORY_SECONDS
    if (isOnset) {
      this.pendingOnset = end - this.hop / this.sampleRate
      this.lastOnset = end
      this.resetCandidate()
    }

    if (rms < gate * 0.7) {
      this.release(end)
      this.pendingOnset = null
      this.resetCandidate()
      return
    }

    if (this.pendingOnset !== null) {
      const sinceOnset = end - this.pendingOnset
      if (sinceOnset > PENDING_SECONDS) {
        this.pendingOnset = null // golpe o ruido sin tono
        this.resetCandidate()
      } else if (sinceOnset < this.window.length / this.sampleRate) {
        return // la ventana todavía contiene sonido anterior al ataque
      }
    }

    this.updateCandidate(pitch)
    if (this.candidate === null || pitch === null) return

    if (this.pendingOnset !== null) {
      if (this.candidateHops >= STABLE_HOPS_AFTER_ONSET) {
        this.emit(this.pendingOnset, end, pitch, clarity, rms)
      }
      return
    }

    // Ataque demasiado suave para notarse en el volumen, pero con otro tono.
    const isNewPitch =
      rms > gate &&
      this.candidate !== this.active &&
      (this.active === null || !HARMONIC_INTERVALS.has(Math.abs(this.candidate - this.active)))
    if (isNewPitch && this.candidateHops >= STABLE_HOPS_WITHOUT_ONSET) {
      const start = end - (this.candidateHops * this.hop + this.window.length / 2) / this.sampleRate
      this.emit(start, end, pitch, clarity, rms)
    }
  }

  private recentRms() {
    let sum = 0
    const from = this.window.length - this.hop * 2
    for (let i = from; i < this.window.length; i++) sum += this.window[i] ** 2
    return Math.sqrt(sum / (this.hop * 2))
  }

  private findPitch(rms: number, gate: number) {
    if (rms < gate * 0.7) return { clarity: 0, pitch: null }
    const [frequency, clarity] = this.pitchDetector.findPitch(this.window, this.sampleRate)
    if (clarity < MIN_CLARITY || frequency <= 0) return { clarity, pitch: null }
    const pitch = frequencyToMidi(frequency, this.a4)
    const inRange = pitch >= MIN_MIDI - 0.5 && pitch <= MAX_MIDI + 0.5
    return { clarity, pitch: inRange ? pitch : null }
  }

  private updateCandidate(pitch: number | null) {
    const midi = pitch === null ? null : Math.round(pitch)
    if (midi !== null && midi === this.candidate) {
      this.candidateHops++
    } else {
      this.candidate = midi
      this.candidateHops = midi === null ? 0 : 1
    }
  }

  private resetCandidate() {
    this.candidate = null
    this.candidateHops = 0
  }

  private emit(start: number, end: number, pitch: number, clarity: number, rms: number) {
    this.release(start)
    const midi = Math.round(pitch)
    this.active = midi
    this.pendingOnset = null
    this.onNote({
      type: 'on',
      midi,
      time: start,
      detectedAt: end,
      velocity: Math.min(1, rms * 5),
      confidence: Math.min(1, clarity),
      cents: Math.round((pitch - midi) * 100),
      source: 'mic',
    })
  }

  private release(time: number) {
    if (this.active === null) return
    const midi = this.active
    this.active = null
    this.onNote({ type: 'off', midi, time, detectedAt: time, confidence: 1, cents: 0, source: 'mic' })
  }
}
