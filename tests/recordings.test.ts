import { readdirSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { type DetectedNote, NoteDetector } from '../src/input/note-detector'
import { fullName } from '../src/input/notes'
import { GOAL, summarize, type Take } from '../src/lab/take'
import { decodeWav } from '../src/lab/wav'

// Grabaciones descargadas desde la página de prueba: nombre.wav + nombre.json
const folder = new URL('./fixtures/', import.meta.url)
const names = readdirSync(folder)
  .filter((file) => file.endsWith('.wav'))
  .map((file) => file.slice(0, -4))

if (names.length === 0) it.skip('aún no hay grabaciones en tests/fixtures')

it.each(names)('la grabación %s cumple la meta', (name) => {
  const take: Take = JSON.parse(readFileSync(new URL(`${name}.json`, folder), 'utf8'))
  const { samples, sampleRate } = decodeWav(new Uint8Array(readFileSync(new URL(`${name}.wav`, folder))).buffer)
  const notes: DetectedNote[] = []
  new NoteDetector({ sampleRate, a4: take.a4, onNote: (note) => notes.push(note) }).process(samples, 0)

  const labels = take.labels.map((label) => {
    const note = notes.find((n) => n.type === 'on' && n.detectedAt >= label.from && n.detectedAt < label.to)
    return {
      ...label,
      detected: note?.midi ?? null,
      latencyMs: note ? (note.detectedAt - note.time) * 1000 : null,
      cents: note?.cents ?? null,
    }
  })
  const misses = labels
    .filter((label) => label.detected !== label.midi)
    .map((label) => `${fullName(label.midi)} -> ${label.detected === null ? 'nada' : fullName(label.detected)}`)
  const result = summarize(labels)
  expect(result.accuracy, misses.join(', ')).toBeGreaterThanOrEqual(GOAL.accuracy)
  expect(result.latencyMs).toBeLessThan(GOAL.latencyMs)
})
