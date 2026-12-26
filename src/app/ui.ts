import type { SongNote } from '../engine/song'
import { fullName, label, type Naming } from '../input/notes'
import {
  keyRange,
  keyRects,
  middleCGroupIndex,
  outOfRangeNotes,
  PIANO_RANGES,
  type PianoSize,
  visibleZoneInPiano,
} from '../render/keys'
import { noteColorStyle } from '../render/note-colors'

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
  speaker: 'M11 5L6 9H3v6h3l5 4V5zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13',
  stop: 'M7 7h10v10H7z',
  sticker: 'M12 3l2.6 5.3 5.9.9-4.2 4.1 1 5.8L12 16.3 6.7 19.1l1-5.8-4.2-4.1 5.9-.9z',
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

/** Aviso breve cuando una lección o canción usa notas fuera del rango físico del piano elegido. */
export function outOfRangeNotice(midis: Iterable<number>, pianoSize: PianoSize, naming: Naming): string {
  const outside = outOfRangeNotes(midis, PIANO_RANGES[pianoSize])
  if (!outside.length) return ''
  const shown = outside
    .slice(0, 6)
    .map((m) => (naming === 'c' ? `${label(m, 'c')}${Math.floor(m / 12) - 1}` : fullName(m)))
    .join(', ')
  const suffix = outside.length > 6 ? '…' : ''
  return `<p class="range-warning" role="note">Aviso: incluye notas fuera de tu piano de ${pianoSize} teclas (${escapeHtml(shown + suffix)}). No se han recortado.</p>`
}

/** Mini mapa del piano completo destacando la zona mostrada y el Do central (MIDI 60). */
export function pianoMiniMapSvg(
  shownRange: readonly [number, number],
  pianoSize: PianoSize,
  naming: Naming,
  compact = false,
  kidMode = false,
): string {
  const pianoRange = PIANO_RANGES[pianoSize]
  const [pianoLow, pianoHigh] = pianoRange
  const width = 700
  const topPad = compact ? 15 : 22
  const keyH = compact ? 22 : 34
  const bottomPad = 4
  const totalH = topPad + keyH + bottomPad
  const rects = keyRects(pianoLow, pianoHigh, width)
  const zone = visibleZoneInPiano(shownRange, pianoRange)

  const byMidi = new Map(rects.map((k) => [k.midi, k]))
  const middleC = byMidi.get(60)

  const zoneSvg = zone
    ? (() => {
        const startRect = byMidi.get(zone[0])
        const endRect = byMidi.get(zone[1])
        if (!startRect || !endRect) return ''
        const x1 = startRect.x
        const x2 = endRect.x + endRect.width
        const zw = Math.max(4, x2 - x1)
        return `<rect class="minimap-zone-fill" x="${x1}" y="${topPad - 2}" width="${zw}" height="${keyH + 4}" rx="3"/>
                <rect class="minimap-zone-frame" x="${x1}" y="${topPad - 2}" width="${zw}" height="${keyH + 4}" rx="3" fill="none"/>`
      })()
    : ''

  const drawKeys = (black: boolean) =>
    rects
      .filter((k) => k.black === black)
      .map((k) => {
        const inZone = zone ? k.midi >= zone[0] && k.midi <= zone[1] : false
        const h = black ? keyH * 0.62 : keyH
        if (kidMode) {
          const nc = noteColorStyle(k.midi)
          const op = inZone ? 1 : 0.45
          if (black) {
            return `<rect x="${k.x}" y="${topPad}" width="${Math.max(1.2, k.width)}" height="${h}" fill="${nc.fill}" opacity="${op}"/>
                    <rect x="${k.x + 0.5}" y="${topPad + h - 4}" width="${Math.max(1, k.width - 1)}" height="3" fill="${nc.baseFill}" opacity="${op}"/>`
          }
          return `<rect x="${k.x}" y="${topPad}" width="${Math.max(1.2, k.width)}" height="${h}" fill="${nc.fill}" opacity="${op}" stroke="var(--ink)" stroke-width="0.7"/>`
        }
        const fill = black
          ? inZone
            ? 'var(--black)'
            : 'color-mix(in srgb, var(--black) 65%, var(--soft))'
          : inZone
            ? 'var(--white)'
            : 'color-mix(in srgb, var(--white) 72%, var(--rule))'
        const stroke = black ? 'none' : 'var(--ink)'
        const strokeW = black ? 0 : 0.7
        return `<rect x="${k.x}" y="${topPad}" width="${Math.max(1.2, k.width)}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeW}"/>`
      })
      .join('')

  const middleCMark = middleC
    ? (() => {
        const cx = middleC.x + middleC.width / 2
        const labelText = compact ? (naming === 'c' ? 'C4' : 'Do central') : naming === 'c' ? 'C4' : 'Do central'
        const triY = topPad - 2
        const triSize = compact ? 5 : 6.5
        const textAnchor = cx < 60 ? 'start' : cx > width - 60 ? 'end' : 'middle'
        return `${kidMode ? '' : `<rect x="${middleC.x + 0.4}" y="${topPad}" width="${Math.max(2, middleC.width - 0.8)}" height="${keyH}" fill="var(--right)" opacity="0.55"/>`}
                <polygon class="minimap-c-shape" points="${cx},${triY} ${cx - triSize},${triY - triSize * 1.1} ${cx + triSize},${triY - triSize * 1.1}" fill="var(--ink)"/>
                <text class="minimap-c-label" x="${cx}" y="${compact ? 7.5 : 11}" text-anchor="${textAnchor}" font-size="${compact ? 9.5 : 12}" font-weight="800">${labelText}</text>`
      })()
    : ''

  const cGroup = middleCGroupIndex(pianoRange)
  const zoneDesc = zone
    ? `Zona resaltada: de ${fullName(zone[0])} a ${fullName(zone[1])}.`
    : 'La zona mostrada queda fuera del rango del piano.'
  const aria = `Mapa de tu piano completo de ${pianoSize} teclas (de ${fullName(pianoLow)} a ${fullName(pianoHigh)}). ${zoneDesc} Do central marcado en el ${cGroup}.º grupo de dos teclas negras.`

  return `<svg class="minimap-svg ${compact ? 'is-compact' : ''} ${kidMode ? 'is-kid' : ''}" viewBox="0 0 ${width} ${totalH}" role="img" aria-label="${escapeHtml(aria)}">
    <rect x="0" y="${topPad - 2}" width="${width}" height="${keyH + 4}" rx="4" fill="var(--black)"/>
    ${drawKeys(false)}
    ${drawKeys(true)}
    ${zoneSvg}
    ${middleCMark}
  </svg>`
}

/** Teclado estático que señala las teclas de una lección. Por defecto muestra la zona recortada. */
export function keyboardSvg(
  notes: SongNote[],
  naming: Naming,
  options: { fullRange?: readonly [number, number]; highlightRange?: readonly [number, number]; kidMode?: boolean } = {},
) {
  const kidMode = Boolean(options.kidMode)
  const byKey = new Map(notes.map((n) => [n.midi, n]))
  const [low, high] = options.fullRange ?? keyRange([...byKey.keys()], 10)
  const whiteCount = keyRects(low, high, 1).filter((k) => !k.black).length
  const width = options.fullRange ? Math.max(700, whiteCount * 24) : 700
  const rects = keyRects(low, high, width)
  const byMidi = new Map(rects.map((k) => [k.midi, k]))

  const zoneHighlight =
    options.fullRange && options.highlightRange
      ? (() => {
          const z = visibleZoneInPiano(options.highlightRange, options.fullRange)
          if (!z) return ''
          const a = byMidi.get(z[0])
          const b = byMidi.get(z[1])
          if (!a || !b) return ''
          return `<rect x="${a.x}" y="0" width="${b.x + b.width - a.x}" height="190" fill="var(--ok)" opacity="0.14" pointer-events="none"/>`
        })()
      : ''

  const draw = (black: boolean) =>
    rects
      .filter((k) => k.black === black)
      .map((k) => {
        const note = byKey.get(k.midi)
        const height = black ? 118 : 188
        const middle = k.x + k.width / 2
        const radius = Math.min(k.width * 0.44, 22)
        const isMidC = Boolean(options.fullRange) && k.midi === 60
        if (kidMode) {
          const nc = noteColorStyle(k.midi, note?.flat)
          const keyFill = nc.fill
          const accentStrip = black
            ? `<rect x="${k.x + 2.5}" y="${height - 16}" width="${Math.max(1.5, k.width - 5)}" height="9" rx="2" fill="${nc.baseFill}"/>`
            : ''
          const baseName =
            !black && !note && k.width >= 18
              ? `<text x="${middle}" y="${height - 14}" text-anchor="middle" fill="${nc.ink}" font-weight="800" font-size="${Math.max(9, Math.min(13, k.width * 0.3))}">${label(k.midi, naming)}</text>`
              : ''
          const handLetter = note?.hand === 'L' ? 'I' : 'D'
          const marker = note
            ? `<rect x="${middle - radius}" y="${height - 14 - radius * 2}" width="${radius * 2}" height="${radius * 2}" rx="${note.hand === 'R' ? 5 : radius}" fill="${black ? nc.baseFill : 'var(--bg)'}" stroke="#000807" stroke-width="2.2"/>
               <text x="${middle}" y="${height - 14 - radius + (radius >= 16 ? 1 : 5)}" text-anchor="middle" fill="#000807" font-weight="800" font-size="${Math.max(9.5, Math.min(15, radius * 0.78))}">${label(k.midi, naming, note.flat)}</text>
               ${radius >= 14 ? `<text x="${middle}" y="${height - 14 - radius + Math.min(15, radius * 0.72)}" text-anchor="middle" fill="#000807" font-weight="800" font-size="${Math.max(8, Math.min(11, radius * 0.5))}">${handLetter}</text>` : ''}`
            : baseName
          return `<rect x="${k.x + 1}" y="0" width="${Math.max(1.5, k.width - 2)}" height="${height}" rx="${options.fullRange ? 3 : 5}" fill="${keyFill}" stroke="var(--black)" stroke-width="${options.fullRange ? 1.5 : 2}"/>${accentStrip}${marker}`
        }
        const midCTag =
          isMidC && !note
            ? `<text x="${middle}" y="${height - 16}" text-anchor="middle" fill="var(--ink)" font-weight="800" font-size="11">${naming === 'c' ? 'C4' : 'Do'}</text>`
            : ''
        return `<rect x="${k.x + 1}" y="0" width="${Math.max(1.5, k.width - 2)}" height="${height}" rx="${options.fullRange ? 3 : 5}" fill="var(--${black ? 'black' : 'white'})" stroke="var(--black)" stroke-width="${options.fullRange ? 1.3 : 2}"/>${
          note
            ? `<rect x="${middle - radius}" y="${height - 14 - radius * 2}" width="${radius * 2}" height="${radius * 2}" rx="${note.hand === 'R' ? 5 : radius}" fill="var(--${note.hand === 'R' ? 'right' : 'left'})"/>
               <text x="${middle}" y="${height - 14 - radius + 6}" text-anchor="middle" fill="var(--${note.hand === 'R' ? 'right-ink' : 'left-ink'})" font-weight="800" font-size="${Math.max(10, Math.min(17, radius * 0.9))}">${label(k.midi, naming, note.flat)}</text>`
            : midCTag
        }`
      })
      .join('')
  const roleLabel = options.fullRange
    ? `Piano completo con las teclas que se usan: ${[...byKey.values()]
        .sort((a, b) => a.midi - b.midi)
        .map((n) => label(n.midi, naming, n.flat))
        .join(', ')}`
    : `Teclas que se usan: ${[...byKey.values()]
        .sort((a, b) => a.midi - b.midi)
        .map((n) => label(n.midi, naming, n.flat))
        .join(', ')}`

  return `<svg class="keys ${options.fullRange ? 'is-full' : ''} ${kidMode ? 'is-kid' : ''}" viewBox="0 0 ${width} 190" role="img" aria-label="${escapeHtml(roleLabel)}"${options.fullRange ? ` style="min-width:${width}px"` : ''}>${zoneHighlight}${draw(false)}${draw(true)}</svg>`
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
