import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { WaitSession } from '../src/engine/session'
import { melody } from '../src/engine/song'
import { HybridDetector } from '../src/input/hybrid-detector'
import type { DetectedNote } from '../src/input/note-detector'
import { midiToFrequency } from '../src/input/notes'

type Played = { midi: number; at: number; length?: number; gain?: number }

/** Piano sintético con armónicos inarmónicos y ruido de fondo leve. */
function render(played: Played[], seconds: number, sampleRate = 48000, a4 = 440, noise = 0.0005) {
  const out = new Float32Array(Math.ceil(seconds * sampleRate))
  let seed = 17
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5
  for (let i = 0; i < out.length; i++) out[i] = random() * 2 * noise
  for (const { midi, at, length = 0.9, gain = 0.1 } of played) {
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

const feed = (detector: HybridDetector, audio: Float32Array, chunk = 512, from = 0) => {
  for (let i = 0; i < audio.length; i += chunk) {
    detector.process(audio.subarray(i, i + chunk), from + i)
  }
}

describe('HybridDetector', () => {
  it('usa pitchy para nota suelta y la detecta limpia una sola vez', () => {
    const notes: DetectedNote[] = []
    const detector = new HybridDetector({ sampleRate: 48000, onNote: (n) => notes.push(n) })
    detector.setExpected([60], { stepSize: 1, resetStep: true })
    expect(detector.activeMode).toBe('single')

    feed(detector, render([{ midi: 60, at: 0.5, length: 1.2 }], 2.2))
    const ons = notes.filter((n) => n.type === 'on')
    expect(ons.map((n) => n.midi)).toEqual([60])
    expect(Math.abs(ons[0].time - 0.5)).toBeLessThan(0.03)
  })

  it('usa PitchListener para dos manos simultáneas y detecta ambas notas sin eventos off', () => {
    const notes: DetectedNote[] = []
    const detector = new HybridDetector({ sampleRate: 48000, onNote: (n) => notes.push(n) })
    detector.setExpected([48, 64], { stepSize: 2, resetStep: true })
    expect(detector.activeMode).toBe('poly')

    feed(detector, render([{ midi: 48, at: 0.5 }, { midi: 64, at: 0.5 }], 1.8))
    const got = new Set(notes.map((n) => n.midi))
    expect(got.has(48)).toBe(true)
    expect(got.has(64)).toBe(true)
    expect(notes.every((n) => n.type === 'on')).toBe(true)
  })

  it('detecta una tríada mayor completa indicándole las notas esperadas', () => {
    const notes: DetectedNote[] = []
    const triad = [60, 64, 67]
    const detector = new HybridDetector({ sampleRate: 48000, onNote: (n) => notes.push(n) })
    detector.setExpected(triad, { stepSize: 3, resetStep: true })

    feed(detector, render(triad.map((midi) => ({ midi, at: 0.5, length: 1.0 })), 2.0))
    const got = new Set(notes.map((n) => n.midi))
    expect(triad.every((m) => got.has(m))).toBe(true)
  })

  it('no penaliza una nota falsa ni ecos de notas ya acertadas en un acorde por micrófono', () => {
    const [c, e, g] = melody('C4 E4 G4')
    const session = new WaitSession([c, { ...e, beat: 0 }, { ...g, beat: 0 }])

    // Acierto parcial
    expect(session.play({ midi: 60, time: 1.0, source: 'mic' }).kind).toBe('ok')
    // Repetición de la misma nota ya acertada -> ignored
    expect(session.play({ midi: 60, time: 1.3, source: 'mic' }).kind).toBe('ignored')
    // Nota falsa / armónico no esperado -> hint, sin bajar precisión
    expect(session.play({ midi: 74, time: 1.35, source: 'mic' }).kind).toBe('hint')
    // Completa el acorde
    expect(session.play({ midi: 64, time: 1.4, source: 'mic' }).kind).toBe('ok')
    expect(session.play({ midi: 67, time: 1.42, source: 'mic' }).kind).toBe('ok')

    expect(session.done).toBe(true)
    expect(session.result().accuracy).toBe(100)
    expect(session.result().hard.size).toBe(0)
  })

  it('no repite una nota que aún resuena al cambiar entre detectores', () => {
    const notes: DetectedNote[] = []
    const sampleRate = 48000
    const detector = new HybridDetector({ sampleRate, onNote: (n) => notes.push(n) })
    detector.setExpected([60], { stepSize: 1, resetStep: true })

    // Toca C4 en modo single y deja que siga sonando
    const audio = render([{ midi: 60, at: 0.5, length: 2.0 }], 2.2, sampleRate)
    const switchAt = Math.round(0.68 * sampleRate)
    feed(detector, audio.subarray(0, switchAt), 512, 0)

    // Cambia a modo poly mientras C4 aún resuena
    detector.setExpected([60, 64], { stepSize: 2, resetStep: true })
    feed(detector, audio.subarray(switchAt), 512, switchAt)

    const c4Hits = notes.filter((n) => n.type === 'on' && n.midi === 60)
    expect(c4Hits.length).toBeLessThanOrEqual(1)
  })

  it('respeta la calibración a4 también en el detector de acordes', () => {
    const notes: DetectedNote[] = []
    const triad = [60, 64, 67]
    const detector = new HybridDetector({ sampleRate: 48000, a4: 425, onNote: (n) => notes.push(n) })
    detector.setExpected(triad, { stepSize: 3, resetStep: true })

    feed(detector, render(triad.map((midi) => ({ midi, at: 0.5, length: 1.0 })), 2.0, 48000, 425))
    const got = new Set(notes.map((n) => n.midi))
    expect(triad.every((m) => got.has(m))).toBe(true)
  })

  it('mantiene modo poly aunque solo falte 1 nota de la tríada por tocar', () => {
    const detector = new HybridDetector({ sampleRate: 48000, onNote: () => {} })
    detector.setExpected([60, 64, 67], { stepSize: 3, resetStep: true })
    expect(detector.activeMode).toBe('poly')

    detector.markAccepted(60)
    detector.markAccepted(64)
    detector.setExpected([67], { stepSize: 3, resetStep: false })
    expect(detector.activeMode).toBe('poly')

    // Al avanzar al siguiente paso de una sola nota, vuelve a single (pitchy)
    detector.setExpected([62], { stepSize: 1, resetStep: true })
    expect(detector.activeMode).toBe('single')
  })

  it('reconoce notas sueltas solapadas (60→64→67) sin alucinar subarmónicos graves', () => {
    const score = melody('C4 E4 G4')
    const session = new WaitSession(score)
    const detector = new HybridDetector({
      sampleRate: 48000,
      onNote: (note) => {
        if (note.type !== 'on') return
        const verdict = session.play({ midi: note.midi, time: note.time, source: 'mic' })
        if (verdict.kind === 'ok' && !session.done) {
          detector.setExpected(
            session.expected.map((n) => n.midi),
            { stepSize: session.expected.length, resetStep: true },
          )
        }
      },
    })
    detector.setExpected(
      session.expected.map((n) => n.midi),
      { stepSize: session.expected.length, resetStep: true },
    )

    const audio = render(
      [
        { midi: 60, at: 0.4, length: 2.0 },
        { midi: 64, at: 1.0, length: 1.6 },
        { midi: 67, at: 1.6, length: 1.2 },
      ],
      3.0,
    )
    feed(detector, audio)

    expect(session.done).toBe(true)
    expect(session.result().accuracy).toBe(100)
    expect(session.result().hard.size).toBe(0)
  })

  it('reconoce notas sueltas solapadas (60→62→64→65) con 100 % de precisión', () => {
    const score = melody('C4 D4 E4 F4')
    const session = new WaitSession(score)
    const detector = new HybridDetector({
      sampleRate: 48000,
      onNote: (note) => {
        if (note.type !== 'on') return
        const verdict = session.play({ midi: note.midi, time: note.time, source: 'mic' })
        if (verdict.kind === 'ok' && !session.done) {
          detector.setExpected(
            session.expected.map((n) => n.midi),
            { stepSize: session.expected.length, resetStep: true },
          )
        }
      },
    })
    detector.setExpected(
      session.expected.map((n) => n.midi),
      { stepSize: session.expected.length, resetStep: true },
    )

    const audio = render(
      [
        { midi: 60, at: 0.4, length: 2.6 },
        { midi: 62, at: 1.0, length: 2.2 },
        { midi: 64, at: 1.6, length: 1.8 },
        { midi: 65, at: 2.2, length: 1.4 },
      ],
      3.8,
    )
    feed(detector, audio)

    expect(session.done).toBe(true)
    expect(session.result().accuracy).toBe(100)
    expect(session.result().hard.size).toBe(0)
  })

  it('sigue avisando si en modo de una nota se toca una tecla equivocada real', () => {
    const notes: DetectedNote[] = []
    const detector = new HybridDetector({ sampleRate: 48000, onNote: (n) => notes.push(n) })
    detector.setExpected([60], { stepSize: 1, resetStep: true })

    feed(detector, render([{ midi: 62, at: 0.5, length: 0.8 }], 2.0))
    const ons = notes.filter((n) => n.type === 'on')
    expect(ons.map((n) => n.midi)).toEqual([62])
  })

  it('la calibración exige Do central exacto, acota La (427–453 Hz) y ofrece volver a 440 Hz', () => {
    const main = readFileSync('src/app/main.ts', 'utf8')
    expect(main).toContain('if (note.midi !== 60)')
    expect(main).toContain('Math.max(427, Math.min(453,')
    expect(main).toContain('id="reset-a4"')
  })
})
