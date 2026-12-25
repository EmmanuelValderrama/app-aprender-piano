import { isBlack } from '../input/notes'

export type Mark = 'target' | 'sounding' | 'wrong'

/** Dibuja un teclado y devuelve la función que marca sus teclas. */
export function createKeyboard(element: HTMLElement, lowest: number, highest: number) {
  const keys = new Map<number, HTMLElement>()
  const range = Array.from({ length: highest - lowest + 1 }, (_, i) => lowest + i)
  const width = 100 / range.filter((midi) => !isBlack(midi)).length
  let whites = 0
  for (const midi of range) {
    const key = document.createElement('div')
    const black = isBlack(midi)
    key.className = black ? 'key black' : 'key'
    key.style.left = `${black ? whites * width - width * 0.3 : whites * width}%`
    key.style.width = `${black ? width * 0.6 : width}%`
    if (!black) whites++
    element.append(key)
    keys.set(midi, key)
  }
  return (marks: Partial<Record<Mark, number | null>>) => {
    for (const [midi, key] of keys) {
      for (const mark of ['target', 'sounding', 'wrong'] as const) {
        key.classList.toggle(mark, marks[mark] === midi)
      }
    }
  }
}
