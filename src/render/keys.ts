import { isBlack } from '../input/notes'

export type KeyRect = { midi: number; black: boolean; x: number; width: number }

export const PIANO_SIZES = [49, 61, 76, 88] as const
export type PianoSize = (typeof PIANO_SIZES)[number]

export const PIANO_RANGES: Record<PianoSize, readonly [number, number]> = {
  49: [36, 84],
  61: [36, 96],
  76: [28, 103],
  88: [21, 108],
}

export const DEFAULT_PIANO_SIZE: PianoSize = 61

export function cleanPianoSize(value: unknown): PianoSize {
  return PIANO_SIZES.includes(value as PianoSize) ? (value as PianoSize) : DEFAULT_PIANO_SIZE
}

/** Cuenta qué grupo completo de dos teclas negras (desde la izquierda) queda justo a la derecha del Do central (MIDI 60). */
export function middleCGroupIndex(pianoRange: readonly [number, number]): number {
  const [low, high] = pianoRange
  let groups = 0
  for (let midi = low; midi <= high; midi++) {
    // Do# y Re# (1 y 3 mod 12) forman un grupo completo de dos teclas negras.
    if (midi % 12 === 1 && midi + 2 <= high) {
      groups++
      if (midi === 61) return groups
    }
  }
  return groups
}

/** Texto explicativo para hallar el Do central según el tamaño del piano elegido. */
export function middleCHint(size: PianoSize): string {
  const range = PIANO_RANGES[size]
  const n = middleCGroupIndex(range)
  const ordinals: Record<number, string> = { 1: 'primer', 2: 'segundo', 3: 'tercer', 4: 'cuarto', 5: 'quinto' }
  const ord = ordinals[n] ?? `${n}.º`
  return `En tu piano de ${size} teclas, el Do central es la blanca pegada a la izquierda del ${ord} grupo de dos teclas negras contando desde la izquierda.`
}

/** Tramo de `shownRange` que queda dentro de `pianoRange` (solo para dibujar la banda resaltada). */
export function visibleZoneInPiano(
  shownRange: readonly [number, number],
  pianoRange: readonly [number, number],
): [number, number] | null {
  const start = Math.max(shownRange[0], pianoRange[0])
  const end = Math.min(shownRange[1], pianoRange[1])
  return start <= end ? [start, end] : null
}

/** Notas que quedan fuera del rango físico del piano elegido (sin recortarlas). */
export function outOfRangeNotes(midis: Iterable<number>, pianoRange: readonly [number, number]): number[] {
  const [low, high] = pianoRange
  return [...new Set([...midis].filter((m) => m < low || m > high))].sort((a, b) => a - b)
}

/** Amplía el rango hasta teclas blancas y un mínimo que se reconozca como teclado. */
export function keyRange(midis: number[], minWhites = 8): [number, number] {
  let low = Math.min(...midis)
  let high = Math.max(...midis)
  // Empezar en Do o Fa y acabar en Mi o Si deja completos los grupos de negras.
  while (![0, 5].includes(low % 12)) low--
  while (![4, 11].includes(high % 12)) high++
  // Se amplía por los dos lados para que las notas queden centradas.
  for (let up = true; keyRects(low, high, 1).filter((k) => !k.black).length < minWhites; up = !up) {
    if (up) do high++; while (![4, 11].includes(high % 12))
    else do low--; while (![0, 5].includes(low % 12))
  }
  return [low, high]
}

export function keyRects(low: number, high: number, width: number): KeyRect[] {
  const range = Array.from({ length: high - low + 1 }, (_, i) => low + i)
  const white = width / range.filter((midi) => !isBlack(midi)).length
  let whites = 0
  return range.map((midi) =>
    isBlack(midi)
      ? { midi, black: true, x: whites * white - white * 0.3, width: white * 0.6 }
      : { midi, black: false, x: whites++ * white, width: white },
  )
}
