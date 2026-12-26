import { describe, expect, it } from 'vitest'
import { LESSONS, LEVELS } from '../src/content/lessons'
import { SONGS } from '../src/content/songs'
import { RhythmSession, WaitSession } from '../src/engine/session'
import { barCount, melody, notesInBars, type Song } from '../src/engine/song'
import { cleanProgress, mergeProgress, streak } from '../src/storage/store'

const screen = (midi: number, time = 0) => ({ midi, time, source: 'screen' as const })
const mic = (midi: number, time = 0) => ({ midi, time, source: 'mic' as const })

describe('melody', () => {
  it('lee duraciones, silencios, manos y alteraciones', () => {
    expect(melody('C4 -:2 | F#4:.5 L Bb2')).toEqual([
      { midi: 60, beat: 0, duration: 1, hand: 'R', finger: 1 },
      { midi: 66, beat: 3, duration: 0.5, hand: 'R' },
      { midi: 46, beat: 3.5, duration: 1, hand: 'L', flat: true },
    ])
  })
  it('rechaza notas mal escritas', () => expect(() => melody('H4')).toThrow())
})

describe('contenido', () => {
  const all: Song[] = [...SONGS, ...LESSONS.flatMap((l) => l.exercises)]
  it('hay 6 niveles, 37 unidades/pruebas y 12 canciones, sin ids repetidos', () => {
    expect([LEVELS.length, LESSONS.length, SONGS.length]).toEqual([6, 37, 12])
    expect(new Set(all.map((s) => s.id)).size).toBe(all.length)
  })
  it.each(all.map((s) => [s.id, s] as const))('%s: compases completos, una nota a la vez y en rango del micrófono', (_, song) => {
    const size = song.timeSignature[0]
    const last = song.notes.at(-1)!
    expect((last.beat + last.duration) % size).toBe(0)
    song.notes.forEach((note, i) => {
      expect(note.midi).toBeGreaterThanOrEqual(48)
      expect(note.midi).toBeLessThanOrEqual(84)
      // Ninguna nota cruza la barra de compás.
      expect(Math.floor(note.beat / size)).toBe(Math.floor((note.beat + note.duration - 0.01) / size))
      const next = song.notes[i + 1]
      if (next) expect(next.beat).toBeGreaterThanOrEqual(note.beat + note.duration)
    })
  })
  it('separa compases', () => {
    const song = SONGS[0]
    expect(barCount(song)).toBe(8)
    expect(notesInBars(song, 8, 8).map((n) => n.midi)).toEqual([60])
  })
})

describe('modo espera', () => {
  it('avanza solo con la nota correcta y cuenta los aciertos limpios', () => {
    const session = new WaitSession(melody('C4 D4'))
    expect(session.play(screen(62)).kind).toBe('wrong')
    expect(session.expected[0].midi).toBe(60)
    expect(session.play(screen(60)).kind).toBe('ok')
    expect(session.play(screen(62)).kind).toBe('ok')
    expect(session.done).toBe(true)
    expect(session.result().accuracy).toBe(50)
    expect([...session.result().hard]).toEqual([[60, 1]])
  })
  it('perdona la octava solo al micrófono y si el ejercicio lo permite', () => {
    expect(new WaitSession(melody('C4')).play(mic(72)).kind).toBe('ok')
    expect(new WaitSession(melody('C4')).play(screen(72)).kind).toBe('wrong')
    expect(new WaitSession(melody('C4'), true).play(mic(72)).kind).toBe('wrong')
  })
  it('no castiga la resonancia de la nota anterior', () => {
    const session = new WaitSession(melody('C4 D4'))
    session.play(mic(60, 1))
    expect(session.play(mic(60, 1.1)).kind).toBe('ignored')
    expect(session.play(mic(60, 2)).kind).toBe('wrong')
  })
  it('«Sí la toqué» retira el fallo', () => {
    const session = new WaitSession(melody('C4'))
    session.play(mic(65))
    session.forgive()
    expect(session.done).toBe(true)
    expect(session.result()).toMatchObject({ accuracy: 100 })
    expect(session.result().hard.size).toBe(0)
  })
  it('pide todas las notas de un acorde', () => {
    const [c, e] = melody('C4 E4')
    const session = new WaitSession([c, { ...e, beat: 0 }])
    session.play(screen(64))
    expect(session.done).toBe(false)
    session.play(screen(60))
    expect(session.done).toBe(true)
  })
})

describe('modo ritmo', () => {
  it('distingue a tiempo, pronto, tarde, perdida y equivocada', () => {
    const session = new RhythmSession(melody('C4 C4 C4 C4'))
    expect(session.play(screen(60), 0.05, 1).kind).toBe('ok')
    expect(session.play(screen(60), 0.7, 1).kind).toBe('early')
    expect(session.play(screen(60), 2.3, 1).kind).toBe('late')
    expect(session.play(screen(64), 3, 1).kind).toBe('wrong')
    expect(session.advance(3.5, 1)).toHaveLength(1)
    expect(session.done).toBe(true)
    expect(session.result().accuracy).toBe(50)
  })
  it('mide el retraso habitual', () => {
    const session = new RhythmSession(melody('C4 C4 C4 C4'))
    for (let i = 0; i < 4; i++) session.play(screen(60), i + 0.2, 2)
    expect(session.result().offset).toBeCloseTo(0.1)
  })
})

describe('progreso', () => {
  it('cuenta la racha aunque hoy falte', () => {
    const today = new Date(2026, 2, 1)
    expect(streak(['2026-02-27', '2026-02-28'], today)).toBe(2)
    expect(streak(['2026-02-27', '2026-02-28', '2026-03-01'], today)).toBe(3)
    expect(streak(['2026-02-26'], today)).toBe(0)
  })
  it('al unir copias gana la mejor marca, y un borrado posterior la elimina', () => {
    const a = cleanProgress({ scores: { x: { accuracy: 70, at: 5 } }, days: ['2026-01-01'] })
    const b = cleanProgress({ scores: { x: { accuracy: 90, at: 3 } }, days: ['2026-01-02'] })
    expect(mergeProgress(a, b)).toMatchObject({ scores: { x: { accuracy: 90 } }, days: ['2026-01-01', '2026-01-02'] })
    expect(mergeProgress(a, { scores: {}, days: [], resetAt: 9 })).toEqual({ scores: {}, days: [], resetAt: 9 })
  })
  it('descarta datos con forma inesperada', () => {
    const bad = { scores: { '<img>': { accuracy: 1, at: 1 }, ok: { accuracy: 900, at: 1 }, n: null }, days: ['<b>', 3] }
    expect(cleanProgress(bad)).toEqual({ scores: {}, days: [], resetAt: 0 })
    expect(cleanProgress('hola')).toEqual({ scores: {}, days: [], resetAt: 0 })
  })
})
