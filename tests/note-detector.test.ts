import { describe, expect, it } from 'vitest'
import { type DetectedNote, NoteDetector } from '../src/input/note-detector'
import { fullName, midiToFrequency } from '../src/input/notes'

type Played = { midi: number; at: number; length?: number; gain?: number }

/** Piano sintético: armónicos algo inarmónicos que se apagan, más ruido de fondo. */
function render(played: Played[], seconds: number, sampleRate: number, a4 = 440, noise = 0.0003) {
  const out = new Float32Array(Math.ceil(seconds * sampleRate))
  let seed = 1
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5
  for (let i = 0; i < out.length; i++) out[i] = random() * 2 * noise
  for (const { midi, at, length = 0.8, gain = 0.1 } of played) {
    const f0 = midiToFrequency(midi, a4)
    const start = Math.round(at * sampleRate)
    for (let n = 1; n <= 10; n++) {
      const frequency = n * f0 * Math.sqrt(1 + 0.0004 * n * n)
      if (frequency > sampleRate / 2) break
      for (let i = 0; start + i < out.length; i++) {
        const t = i / sampleRate
        const attack = Math.min(1, t / 0.004)
        const damper = t > length ? Math.exp(-(t - length) * 40) : 1
        if (damper < 1e-4) break
        const decay = Math.exp(-t * (1 + 0.6 * n))
        out[start + i] += (gain / n ** 1.2) * attack * damper * decay * Math.sin(2 * Math.PI * frequency * t + n)
      }
    }
  }
  return out
}

function detect(audio: Float32Array, sampleRate: number, a4 = 440, chunk = 512) {
  const notes: DetectedNote[] = []
  const detector = new NoteDetector({ sampleRate, a4, onNote: (note) => notes.push(note) })
  for (let i = 0; i < audio.length; i += chunk) detector.process(audio.subarray(i, i + chunk), i)
  return notes
}

const ons = (notes: DetectedNote[]) => notes.filter((note) => note.type === 'on')
const range = Array.from({ length: 37 }, (_, i) => 48 + i)

describe.each([44100, 48000])('a %i Hz', (sampleRate) => {
  it.each(range)('detecta la nota MIDI %i una sola vez y a tiempo', (midi) => {
    const found = ons(detect(render([{ midi, at: 0.5, length: 1.5 }], 2.5, sampleRate), sampleRate))
    expect(found.map((note) => fullName(note.midi))).toEqual([fullName(midi)])
    expect(Math.abs(found[0].time - 0.5)).toBeLessThan(0.03)
    expect(found[0].detectedAt - 0.5).toBeLessThan(0.15)
  })
})

it('distingue notas repetidas', () => {
  const played = [0.5, 1, 1.5, 2].map((at) => ({ midi: 60, at, length: 0.4 }))
  expect(ons(detect(render(played, 3, 48000), 48000)).map((n) => n.midi)).toEqual([60, 60, 60, 60])
})

it('sigue una melodía ligada, con las notas algo solapadas', () => {
  const melody = [64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 62]
  const played = melody.map((midi, i) => ({ midi, at: 0.5 + i * 0.5, length: melody[i + 1] === midi ? 0.42 : 0.52 }))
  expect(ons(detect(render(played, 7.5, 48000), 48000)).map((n) => n.midi)).toEqual(melody)
})

it('emite el final de la nota', () => {
  const notes = detect(render([{ midi: 60, at: 0.5, length: 0.5 }], 2, 48000), 48000)
  expect(notes.map((note) => note.type)).toEqual(['on', 'off'])
  expect(notes[1].time).toBeGreaterThan(1)
  expect(notes[1].time).toBeLessThan(1.3)
})

it('no inventa notas con silencio ni con ruido', () => {
  expect(detect(new Float32Array(96000), 48000)).toEqual([])
  expect(detect(render([], 4, 48000, 440, 0.02), 48000)).toEqual([])
})

it('admite un piano desafinado si se ajusta el La', () => {
  const [note] = detect(render([{ midi: 60, at: 0.5 }], 1.5, 48000, 425), 48000, 425)
  expect(note.midi).toBe(60)
  expect(Math.abs(note.cents)).toBeLessThan(10)
})

it('da lo mismo sin importar el tamaño de los bloques', () => {
  const audio = render([{ midi: 60, at: 0.5 }, { midi: 67, at: 1.5 }], 3, 48000)
  expect(detect(audio, 48000, 440, 128)).toEqual(detect(audio, 48000, 440, 4096))
})
