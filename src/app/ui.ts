import type { SongNote } from '../engine/song'
import { label, type Naming } from '../input/notes'
import { keyRange, keyRects } from '../render/keys'

export const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

const PATHS = {
  back: 'M15 5l-7 7 7 7',
  pause: 'M9 6v12M15 6v12',
  star: 'M12 3l2.7 5.8 6.3.8-4.600 4.400 1.200 6.300L12 17.200 6.400 20.300l1.200-6.300L3 9.600l6.300-.8z',
}
export const icon = (name: 'back' | 'pause') =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="${PATHS[name]}"/></svg>`

export const stars = (count: number) =>
  `<span class="stars" role="img" aria-label="${count} de 3 estrellas">${[1, 2, 3]
    .map((n) => `<svg viewBox="0 0 24 24" class="${n <= count ? 'on' : ''}"><path d="${PATHS.star}"/></svg>`)
    .join('')}</span>`

/** Teclado estático que señala las teclas de una lección. */
export function keyboardSvg(notes: SongNote[], naming: Naming) {
  const byKey = new Map(notes.map((n) => [n.midi, n]))
  const [low, high] = keyRange([...byKey.keys()], 10)
  const rects = keyRects(low, high, 700)
  const draw = (black: boolean) =>
    rects
      .filter((k) => k.black === black)
      .map((k) => {
        const note = byKey.get(k.midi)
        const height = black ? 118 : 188
        const middle = k.x + k.width / 2
        const radius = Math.min(k.width * 0.44, 22)
        return `<rect x="${k.x + 1}" y="0" width="${k.width - 2}" height="${height}" rx="5" fill="var(--${black ? 'black' : 'white'})" stroke="var(--black)" stroke-width="2"/>${
          note
            ? `<rect x="${middle - radius}" y="${height - 14 - radius * 2}" width="${radius * 2}" height="${radius * 2}" rx="${note.hand === 'R' ? 5 : radius}" fill="var(--${note.hand === 'R' ? 'right' : 'left'})"/>
               <text x="${middle}" y="${height - 14 - radius + 6}" text-anchor="middle" fill="var(--${note.hand === 'R' ? 'right-ink' : 'left-ink'})" font-weight="800" font-size="${radius > 18 ? 17 : 13}">${label(k.midi, naming, note.flat)}</text>`
            : ''
        }`
      })
      .join('')
  return `<svg class="keys" viewBox="0 0 700 190" role="img" aria-label="Teclas que se usan: ${[...byKey.values()]
    .sort((a, b) => a.midi - b.midi)
    .map((n) => label(n.midi, naming, n.flat))
    .join(', ')}">${draw(false)}${draw(true)}</svg>`
}
