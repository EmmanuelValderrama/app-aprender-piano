const NAMES = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si']

export const noteName = (midi: number) => NAMES[midi % 12]
export const octave = (midi: number) => Math.floor(midi / 12) - 1
export const fullName = (midi: number) => `${noteName(midi)}${octave(midi)}`
export const isBlack = (midi: number) => [1, 3, 6, 8, 10].includes(midi % 12)

export const midiToFrequency = (midi: number, a4 = 440) => a4 * 2 ** ((midi - 69) / 12)
export const frequencyToMidi = (frequency: number, a4 = 440) => 69 + 12 * Math.log2(frequency / a4)
