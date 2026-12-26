import type { SongNote } from '../engine/song'
import { label, type Naming } from '../input/notes'
import { keyRange, keyRects } from '../render/keys'

export const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

const PATHS = {
  back: 'M15 5l-7 7 7 7',
  pause: 'M9 6v12M15 6v12',
  star: 'M12 3l2.7 5.8 6.3.8-4.600 4.400 1.200 6.300L12 17.200 6.400 20.300l1.200-6.300L3 9.600l6.300-.8z',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M6 11h12a1 1 0 0 1 1 1v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7a1 1 0 0 1 1-1z',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H5a2 2 0 0 0 2 3.5M16 6h3a2 2 0 0 1-2 3.5M12 13v4M9 20h6M10 17h4',
  flame: 'M12 3c.5 3.5-2.5 5-2.5 8.5a4.5 4.5 0 0 0 9 0c0-2-1-3.5-2-5 0 2-1.5 2.5-1.5 2.5C15 6 13.5 4 12 3z',
  note: 'M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zm10-2a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  // Iconos propios por nivel del plan de estudio:
  piano: 'M3 5h18v14H3zM9 5v8M15 5v8M7 13v6M12 13v6M17 13v6',
  hand: 'M7 12V6a1 1 0 0 1 2 0v5M9 11V4a1 1 0 0 1 2 0v7M11 11V5a1 1 0 0 1 2 0v6M13 11V7a1 1 0 0 1 2 0v7c0 4-2.5 6-5.5 6S4 18 4 14v-2a1 1 0 0 1 2 0',
  clef: 'M4 8h16M4 12h16M4 16h16M13 5v14a2.5 2.5 0 0 1-5 0M13 5c3 0 3 4 0 5',
  chord: 'M4 17l5-5 4 4 7-9M4 20h16M8 6h.01M12 6h.01M16 6h.01',
  wave: 'M2 12c2.5-5 5-5 7.5 0s5 5 7.5 0 3.5-3 5 0',
  compass: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm3.5 5.5l-2 5-5 2 2-5 5-2z',
  target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 4a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0 4a1 1 0 1 0 0 2 1 1 0 0 0 0-2z',
}

export type IconName = keyof typeof PATHS

export const icon = (name: IconName) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="${PATHS[name]}"/></svg>`

export const stars = (count: number) =>
  `<span class="stars" role="img" aria-label="${count} de 3 estrellas">${[1, 2, 3]
    .map((n) => `<svg viewBox="0 0 24 24" class="${n <= count ? 'on' : ''}"><path d="${PATHS.star}"/></svg>`)
    .join('')}</span>`

/** Teclado decorativo para la portada (aria-hidden), dibujado con la paleta actual. */
export function heroPianoSvg() {
  const whiteCount = 10
  const w = 40
  const h = 136
  const totalW = whiteCount * w
  const whites = Array.from({ length: whiteCount }, (_, i) => {
    const highlight = i === 0 ? 'hero-key hero-key-a' : i === 4 ? 'hero-key hero-key-b' : 'hero-key'
    return `<rect class="${highlight}" x="${i * w + 1}" y="6" width="${w - 2}" height="${h - 10}" rx="5" fill="var(--white)" stroke="var(--black)" stroke-width="2"/>`
  }).join('')
  const blackAfter = [0, 1, 3, 4, 5, 7, 8]
  const blacks = blackAfter
    .map(
      (i) =>
        `<rect x="${(i + 1) * w - 13}" y="6" width="26" height="80" rx="5" fill="var(--black)"/>
         <rect x="${(i + 1) * w - 9}" y="10" width="3" height="62" rx="1.5" fill="var(--white)" opacity="0.16"/>`,
    )
    .join('')
  const dots = `<circle class="hero-dot dot-a" cx="${w * 0.5}" cy="112" r="8" fill="var(--right)" stroke="var(--black)" stroke-width="1.5"/>
    <circle class="hero-dot dot-b" cx="${w * 2.5}" cy="112" r="8" fill="var(--ok)" stroke="var(--black)" stroke-width="1.5"/>
    <circle class="hero-dot dot-c" cx="${w * 4.5}" cy="112" r="8" fill="var(--right)" stroke="var(--black)" stroke-width="1.5"/>`
  return `<svg class="hero-piano" viewBox="0 0 ${totalW} ${h + 4}" aria-hidden="true">
    <rect x="0" y="0" width="${totalW}" height="${h + 4}" rx="10" fill="var(--black)"/>
    ${whites}${blacks}${dots}
  </svg>`
}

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

const DIATONIC_INDEX = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6]
const diatonicStep = (midi: number) => Math.floor(midi / 12) * 7 + DIATONIC_INDEX[midi % 12]

/** Pentagrama SVG didáctico para unidades de lectura en clave de sol o de fa. */
export function staffSvg(clef: 'treble' | 'bass', midis: number[], naming: Naming) {
  const stepSpacing = 9
  const topLineY = 38
  const lineY = (n: number) => topLineY + n * stepSpacing * 2
  const refMidi = clef === 'treble' ? 64 : 43
  const refStep = diatonicStep(refMidi)
  const bottomLineY = lineY(4)
  const noteY = (midi: number) => bottomLineY - (diatonicStep(midi) - refStep) * stepSpacing
  const width = 620
  const startX = 96
  const gap = (width - startX - 36) / Math.max(1, midis.length)

  const lines = [0, 1, 2, 3, 4]
    .map((i) => `<line x1="20" y1="${lineY(i)}" x2="${width - 20}" y2="${lineY(i)}" stroke="currentColor" stroke-width="1.6" opacity="0.75"/>`)
    .join('')

  const clefLabel =
    clef === 'treble'
      ? `<text x="38" y="${lineY(3) + 12}" font-size="68" font-family="serif" fill="currentColor">𝄞</text>`
      : `<text x="36" y="${lineY(3) + 3}" font-size="56" font-family="serif" fill="currentColor">𝄢</text>`

  const notes = midis
    .map((midi, i) => {
      const x = startX + i * gap + gap / 2
      const y = noteY(midi)
      const isMiddleC = midi === 60
      const ledger =
        isMiddleC || y > bottomLineY + stepSpacing * 0.5 || y < topLineY - stepSpacing * 0.5
          ? `<line x1="${x - 14}" y1="${y}" x2="${x + 14}" y2="${y}" stroke="currentColor" stroke-width="2"/>`
          : ''
      return `${ledger}
        <ellipse cx="${x}" cy="${y}" rx="9.5" ry="7" transform="rotate(-14 ${x} ${y})" fill="var(--${clef === 'treble' ? 'right' : 'left'})" stroke="var(--ink)" stroke-width="1.5"/>
        <text x="${x}" y="142" text-anchor="middle" font-size="14" font-weight="800" fill="currentColor">${label(midi, naming)}</text>`
    })
    .join('')

  return `<svg class="staff" viewBox="0 0 ${width} 156" role="img" aria-label="Pentagrama en clave de ${clef === 'treble' ? 'sol' : 'fa'}">${lines}${clefLabel}${notes}</svg>`
}
