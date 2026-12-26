import { isBlack } from '../input/notes'

export type NoteColorInfo = {
  /** Color de fondo principal (siempre estable para la nota Do..Si). */
  fill: string
  /** Color de texto con alto contraste sobre `fill`. */
  ink: string
  /** Color del borde para contraste claro/oscuro. */
  stroke: string
  /** true cuando es sostenido o bemol (tecla negra). */
  accidental: boolean
  /** Color de la nota natural base en sostenidos/bemoles (para franja/contorno). */
  baseFill: string
}

/**
 * Paleta de 7 notas inspirada en Okabe-Ito (distinguible con daltonismo, sin rojo puro).
 * Se usa solo para las notas en Modo niño; la paleta base de la app no cambia.
 */
const NATURAL_COLORS: Record<number, { fill: string; ink: string; stroke: string }> = {
  0: { fill: '#E69F00', ink: '#000807', stroke: '#7A5200' }, // Do - ámbar
  2: { fill: '#56B4E9', ink: '#000807', stroke: '#1B5E86' }, // Re - azul cielo
  4: { fill: '#009E73', ink: '#000807', stroke: '#005740' }, // Mi - verde esmeralda
  5: { fill: '#F0E442', ink: '#000807', stroke: '#7D7400' }, // Fa - amarillo
  7: { fill: '#0072B2', ink: '#fbf9ff', stroke: '#003F63' }, // Sol - azul zafiro
  9: { fill: '#9792E3', ink: '#000807', stroke: '#4A4591' }, // La - lavanda (paleta base)
  11: { fill: '#CC79A7', ink: '#000807', stroke: '#6E3556' }, // Si - magenta suave
}

/** Devuelve el estilo de color estable para cualquier tecla MIDI (blanca o negra). */
export function noteColorStyle(midi: number, flat = false): NoteColorInfo {
  const pc = ((midi % 12) + 12) % 12
  if (!isBlack(pc)) {
    const info = NATURAL_COLORS[pc]
    return {
      fill: info.fill,
      ink: info.ink,
      stroke: info.stroke,
      accidental: false,
      baseFill: info.fill,
    }
  }
  // En sostenidos se toma la nota natural de la izquierda; en bemoles, la de la derecha.
  const basePc = flat ? (pc + 1) % 12 : (pc + 11) % 12
  const base = NATURAL_COLORS[basePc] ?? NATURAL_COLORS[0]
  return {
    fill: '#23232e',
    ink: '#fbf9ff',
    stroke: base.fill,
    accidental: true,
    baseFill: base.fill,
  }
}

/** Color de etiqueta legible para mostrar sobre el fondo de una tecla blanca o negra. */
export const KID_NOTE_COLORS_LIST = Object.values(NATURAL_COLORS).map((c) => c.fill)
