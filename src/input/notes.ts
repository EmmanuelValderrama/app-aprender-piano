const NAMES = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si']

export const noteName = (midi: number) => NAMES[midi % 12]
export const octave = (midi: number) => Math.floor(midi / 12) - 1
export const fullName = (midi: number) => `${noteName(midi)}${octave(midi)}`
export const isBlack = (midi: number) => [1, 3, 6, 8, 10].includes(midi % 12)

export const midiToFrequency = (midi: number, a4 = 440) => a4 * 2 ** ((midi - 69) / 12)
export const frequencyToMidi = (frequency: number, a4 = 440) => 69 + 12 * Math.log2(frequency / a4)

export type Naming = 'do' | 'c'
const LETTERS = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']

/** Nombre según la preferencia del usuario; con `flat`, la negra se llama por su vecina de la derecha. */
export function label(midi: number, naming: Naming, flat = false) {
  const names = naming === 'do' ? NAMES : LETTERS
  return flat && isBlack(midi) ? `${names[(midi + 1) % 12]}♭` : names[midi % 12]
}
