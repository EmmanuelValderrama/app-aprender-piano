import { isBlack } from '../input/notes'

export type KeyRect = { midi: number; black: boolean; x: number; width: number }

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
