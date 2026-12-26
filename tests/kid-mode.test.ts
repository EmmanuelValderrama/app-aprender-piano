import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { mascotSvg, stickerSvg } from '../src/app/mascot'
import { keyboardSvg, pianoMiniMapSvg } from '../src/app/ui'
import { hasSpanishVoice, speakSpanish, stopSpeech } from '../src/app/voice'
import { earnedStickerIds, KID_LESSONS, KID_ROUTINE } from '../src/content/kids'
import { LESSONS, LEVELS } from '../src/content/lessons'
import { melody } from '../src/engine/song'
import { migrateSettings } from '../src/storage/store'

describe('kidMode setting and migration', () => {
  it('defaults kidMode to false for new users', () => {
    const s = migrateSettings(null)
    expect(s.kidMode).toBe(false)
    expect(s.pianoSize).toBe(61)
  })

  it('migrates legacy saved settings without losing existing fields', () => {
    const legacy = {
      ready: true,
      source: 'midi',
      a4: 442.5,
      naming: 'c',
      keyboard: 'guide',
      guidedMode: false,
      pianoSize: 88,
      reviews: { 'nivel-1-prueba': [true, true, false, true] },
    }
    const migrated = migrateSettings(legacy)
    expect(migrated.kidMode).toBe(false)
    expect(migrated.ready).toBe(true)
    expect(migrated.source).toBe('midi')
    expect(migrated.a4).toBe(442.5)
    expect(migrated.naming).toBe('c')
    expect(migrated.keyboard).toBe('guide')
    expect(migrated.guidedMode).toBe(false)
    expect(migrated.pianoSize).toBe(88)
    expect(migrated.reviews).toEqual({ 'nivel-1-prueba': [true, true, false, true] })
  })

  it('preserves kidMode when explicitly saved as true and rejects non-boolean values', () => {
    expect(migrateSettings({ kidMode: true }).kidMode).toBe(true)
    expect(migrateSettings({ kidMode: 'yes' }).kidMode).toBe(false)
    expect(migrateSettings({ kidMode: 1 }).kidMode).toBe(false)
  })
})

describe('kid-mode texts across all levels, units, and tests', () => {
  it('gives every level kid-mode title, goal, and mascot greeting', () => {
    expect(LEVELS.length).toBe(6)
    for (const level of LEVELS) {
      expect(level.kid?.title.trim()).toBeTruthy()
      expect(level.kid?.goal.trim()).toBeTruthy()
      expect(level.kid?.mascot.trim()).toBeTruthy()
    }
  })

  it('gives every unit and test kid-mode copy and preserves original texts', () => {
    expect(LESSONS.length).toBe(37)
    for (const lesson of LESSONS) {
      expect(lesson.title.trim()).toBeTruthy()
      expect(lesson.summary.trim()).toBeTruthy()
      expect(lesson.kid, `Missing kid text for ${lesson.id}`).toBeDefined()
      const kid = lesson.kid!
      expect(kid.short.trim()).toBeTruthy()
      expect(kid.title.trim()).toBeTruthy()
      expect(kid.summary.trim()).toBeTruthy()
      expect(kid.mascot.trim()).toBeTruthy()
      expect(kid.tips.length).toBeGreaterThan(0)
      expect(kid.sticker.id.trim()).toBeTruthy()
      expect(kid.sticker.name.trim()).toBeTruthy()
      if (lesson.quiz?.length) {
        expect(kid.quiz?.length).toBe(lesson.quiz.length)
        lesson.quiz.forEach((origQ, qi) => {
          expect(kid.quiz![qi].options.length).toBe(origQ.options.length)
          expect(kid.quiz![qi].question.trim()).toBeTruthy()
          expect(kid.quiz![qi].explain.trim()).toBeTruthy()
        })
      }
    }
  })

  it('keeps the pain/tension safety warning in lesson 1.1', () => {
    const tips = KID_LESSONS['u1-1'].tips.join(' ').toLowerCase()
    expect(tips).toContain('dolor')
    expect(tips).toContain('tensión')
  })

  it('uses a short 5 to 10 minute routine with 2 or 3 steps', () => {
    expect(KID_ROUTINE.length).toBeGreaterThanOrEqual(2)
    expect(KID_ROUTINE.length).toBeLessThanOrEqual(3)
    const totalMinutes = KID_ROUTINE.reduce((sum, step) => sum + step.minutes, 0)
    expect(totalMinutes).toBeGreaterThanOrEqual(5)
    expect(totalMinutes).toBeLessThanOrEqual(10)
  })
})

describe('two-color real-piano kid mode design', () => {
  const OLD_SEVEN_COLORS = ['#e69f00', '#56b4e9', '#009e73', '#f0e442', '#0072b2', '#cc79a7']

  it('keeps inactive keys white/black with large dark labels and colors only target keys in #9792e3 (R) and #61e786 (L)', () => {
    const notes = melody('R C4 L E3')
    const views = [
      keyboardSvg(notes, 'do', { kidMode: true }),
      keyboardSvg(notes, 'do', { kidMode: true, fullRange: [36, 96] }),
    ]
    for (const svg of views) {
      const lower = svg.toLowerCase()
      for (const old of OLD_SEVEN_COLORS) {
        expect(lower).not.toContain(old)
      }
      // Teclas inactivas siguen siendo blancas y negras como un piano real.
      expect(svg).toContain('fill="var(--white)"')
      expect(svg).toContain('fill="var(--black)"')
      // Solo las teclas activas se colorean con lila (D) y verde (I) y texto oscuro.
      expect(lower).toContain('fill="#9792e3"')
      expect(lower).toContain('fill="#61e786"')
      expect(svg).toContain('rx="5" fill="#9792e3"')
      expect(svg).toMatch(/rx="(?!5")[^"]+" fill="#61e786"/)
      expect(svg).toContain('fill="#000807" font-weight="800"')
    }
    // También en teclas negras objetivo se usa solo el par de colores por mano.
    const sharpKb = keyboardSvg(melody('R C#4 L F#3'), 'do', { kidMode: true })
    expect(sharpKb.toLowerCase()).toContain('fill="#9792e3"')
    expect(sharpKb.toLowerCase()).toContain('fill="#61e786"')
    for (const old of OLD_SEVEN_COLORS) {
      expect(sharpKb.toLowerCase()).not.toContain(old)
    }
  })

  it('restores mini-map to normal look and marks kid-mode played notes with ✓ in Stage without changing normal mode', () => {
    const normalMap = pianoMiniMapSvg([48, 72], 61, 'do', false, false)
    const kidMap = pianoMiniMapSvg([48, 72], 61, 'do', false, true)
    expect(kidMap).toBe(normalMap)
    expect(kidMap).not.toContain('is-kid')
    expect(kidMap).toContain('Do central')

    const stageSrc = readFileSync(new URL('../src/render/stage.ts', import.meta.url), 'utf8')
    expect(stageSrc).not.toContain('note-colors')
    expect(stageSrc).not.toContain('noteColorStyle')
    expect(stageSrc).toContain('const handFill = isLeft ? c.ok : c.right')
    expect(stageSrc).toContain("state === 'played' && kid")
    expect(stageSrc).toContain("ctx.fillText('✓'")
    expect(stageSrc).toContain('ctx.fillStyle = isLeft ? c.left : c.right')
  })
})

describe('stickers from existing saved progress', () => {
  it('assigns a unique sticker ID to every lesson and test', () => {
    const ids = LESSONS.map((l) => l.kid!.sticker.id)
    expect(new Set(ids).size).toBe(LESSONS.length)
  })

  it('derives earned stickers strictly from progress.scores', () => {
    expect(earnedStickerIds({}).size).toBe(0)
    const earned = earnedStickerIds({
      'u1-1': { accuracy: 90, at: 1 },
      'u1-2': { accuracy: 100, at: 2 },
      'nivel-1-prueba': { accuracy: 85, at: 3 },
      'cancion-inexistente': { accuracy: 100, at: 4 },
    })
    expect(earned.size).toBe(3)
    expect(earned.has(KID_LESSONS['u1-1'].sticker.id)).toBe(true)
    expect(earned.has(KID_LESSONS['u1-2'].sticker.id)).toBe(true)
    expect(earned.has(KID_LESSONS['nivel-1-prueba'].sticker.id)).toBe(true)
  })
})

describe('off mode unchanged and kid rendering helpers', () => {
  it('keeps default keyboardSvg and pianoMiniMapSvg free of kid classes/note colors when kidMode is false', () => {
    const notes = melody('C4 D4 L E3')
    const normalKb = keyboardSvg(notes, 'do')
    const explicitOffKb = keyboardSvg(notes, 'do', { kidMode: false })
    expect(normalKb).toBe(explicitOffKb)
    expect(normalKb).not.toContain('is-kid')
    expect(normalKb).not.toContain('#E69F00')

    const normalMap = pianoMiniMapSvg([48, 72], 61, 'do', false)
    const explicitOffMap = pianoMiniMapSvg([48, 72], 61, 'do', false, false)
    expect(normalMap).toBe(explicitOffMap)
    expect(normalMap).not.toContain('is-kid')
    expect(normalMap).not.toContain('#E69F00')
  })

  it('applies two-color hand highlights and hand letters (D/I) when kidMode is true while keeping mini-map normal', () => {
    const notes = melody('R C4 L E3')
    const kidKb = keyboardSvg(notes, 'do', { kidMode: true })
    expect(kidKb).toContain('is-kid')
    expect(kidKb).toContain('#9792e3')
    expect(kidKb).toContain('#61e786')
    expect(kidKb).toContain('>D</text>')
    expect(kidKb).toContain('>I</text>')

    const kidMap = pianoMiniMapSvg([48, 72], 61, 'do', false, true)
    expect(kidMap).not.toContain('is-kid')
    expect(kidMap).toContain('Do central')
  })

  it('renders original mascot moods, sticker badges, and degrades voice safely without speechSynthesis', () => {
    for (const mood of ['greet', 'encourage', 'celebrate'] as const) {
      const svg = mascotSvg(mood)
      expect(svg).toContain(`mascot-${mood}`)
      expect(svg).toContain('aria-hidden="true"')
    }
    expect(stickerSvg('sun', '#E69F00', true, 'Sol amigo')).toContain('Sticker ganado: Sol amigo')
    expect(stickerSvg('sun', '#E69F00', false, 'Sol amigo')).toContain('Sticker por ganar: Sol amigo')
    expect(hasSpanishVoice()).toBe(false)
    expect(speakSpanish('Hola')).toBe(false)
    expect(() => stopSpeech()).not.toThrow()
  })

  it('uses high-contrast hand colors (not var(--bg)) for kid-mode white-key markers', () => {
    const luminance = (hex: string) => {
      const clean = hex.replace('#', '')
      const channels = [0, 2, 4].map((i) => {
        const c = parseInt(clean.slice(i, i + 2), 16) / 255
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
      })
      return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
    }
    const contrast = (a: string, b: string) => {
      const l1 = luminance(a)
      const l2 = luminance(b)
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
    }

    const notes = melody('R C4 L E3')
    const views = [
      keyboardSvg(notes, 'do', { kidMode: true }),
      keyboardSvg(notes, 'do', { kidMode: true, fullRange: [36, 96] }),
    ]
    for (const svg of views) {
      expect(svg).not.toContain('var(--bg)')
      const matches = [...svg.matchAll(/<rect[^>]*stroke="#000807"[^>]*stroke-width="2\.2"[^>]*\/>\s*<text[^>]*fill="(#[0-9a-fA-F]{6})"/g)]
      expect(matches.length).toBeGreaterThanOrEqual(2)
      const bgs = new Set<string>()
      for (const match of matches) {
        const fillMatch = match[0].match(/fill="(#[0-9a-fA-F]{6})"/)
        expect(fillMatch).not.toBeNull()
        const bg = fillMatch![1].toLowerCase()
        const fg = match[1].toLowerCase()
        bgs.add(bg)
        expect(fg).toBe('#000807')
        expect(contrast(bg, fg)).toBeGreaterThanOrEqual(4.5)
      }
      expect(bgs.has('#9792e3')).toBe(true)
      expect(bgs.has('#61e786')).toBe(true)
    }

    expect(pianoMiniMapSvg([48, 72], 61, 'do', false, true)).not.toContain('var(--bg)')
  })
})
