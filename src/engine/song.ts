export type Hand = 'L' | 'R'
export type Mode = 'espera' | 'ritmo'

export type SongNote = {
  midi: number
  beat: number
  duration: number
  hand: Hand
  finger?: number
  /** Se escribe con bemol en vez de sostenido. */
  flat?: boolean
}

export type Song = {
  id: string
  title: string
  bpm: number
  timeSignature: [number, number]
  notes: SongNote[]
  /** Modo recomendado para este ejercicio. */
  mode?: Mode
  /** No perdonar que suene en otra octava. */
  strictOctave?: boolean
}

const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

/**
 * Escribe melodías de forma compacta: `C4` es una negra, `C4:2` dura dos
 * pulsos, `F#4` y `Bb4` son teclas negras, `-` es un silencio. `R` y `L`
 * cambian de mano y `|` solo separa compases para leerlos mejor.
 */
export function melody(text: string, hand: Hand = 'R'): SongNote[] {
  const notes: SongNote[] = []
  let beat = 0
  for (const token of text.split(/\s+/)) {
    if (!token || token === '|') continue
    if (token === 'R' || token === 'L') {
      hand = token
      continue
    }
    const match = /^(?:-|([A-G])([#b]?)(\d))(?::([\d.]+))?$/.exec(token)
    if (!match) throw new Error(`Nota mal escrita: ${token}`)
    const [, letter, accidental, octave, length] = match
    const duration = length ? Number(length) : 1
    if (letter) {
      const midi = STEPS[letter] + (accidental === '#' ? 1 : accidental === 'b' ? -1 : 0) + (Number(octave) + 1) * 12
      const note: SongNote = { midi, beat, duration, hand }
      // Posición de cinco dedos sobre Do: el pulgar derecho en Do4, el meñique izquierdo en Do3.
      const place = [0, 2, 4, 5, 7].indexOf(midi - (hand === 'R' ? 60 : 48))
      if (place >= 0) note.finger = hand === 'R' ? place + 1 : 5 - place
      if (accidental === 'b') note.flat = true
      notes.push(note)
    }
    beat += duration
  }
  return notes
}

export const songEnd = (song: Song) => Math.max(...song.notes.map((n) => n.beat + n.duration))
export const barCount = (song: Song) => Math.ceil(songEnd(song) / song.timeSignature[0])

/** Notas de los compases `from` a `to`, contando desde 1 y ambos incluidos. */
export function notesInBars(song: Song, from: number, to: number) {
  const size = song.timeSignature[0]
  return song.notes.filter((n) => n.beat >= (from - 1) * size && n.beat < to * size)
}
