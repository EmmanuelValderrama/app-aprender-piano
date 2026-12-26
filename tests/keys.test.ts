import { describe, expect, it } from 'vitest'
import { pianoMiniMapSvg, outOfRangeNotice } from '../src/app/ui'
import {
  cleanPianoSize,
  DEFAULT_PIANO_SIZE,
  middleCGroupIndex,
  middleCHint,
  outOfRangeNotes,
  PIANO_RANGES,
  visibleZoneInPiano,
} from '../src/render/keys'

describe('piano ranges and defaults', () => {
  it('defines exact MIDI ranges for 49, 61, 76, and 88 keys', () => {
    expect(PIANO_RANGES[49]).toEqual([36, 84])
    expect(PIANO_RANGES[61]).toEqual([36, 96])
    expect(PIANO_RANGES[76]).toEqual([28, 103])
    expect(PIANO_RANGES[88]).toEqual([21, 108])
    expect(DEFAULT_PIANO_SIZE).toBe(61)
  })

  it('validates saved piano size and falls back to 61', () => {
    expect(cleanPianoSize(49)).toBe(49)
    expect(cleanPianoSize(61)).toBe(61)
    expect(cleanPianoSize(76)).toBe(76)
    expect(cleanPianoSize(88)).toBe(88)
    expect(cleanPianoSize(undefined)).toBe(61)
    expect(cleanPianoSize(72)).toBe(61)
    expect(cleanPianoSize('88')).toBe(61)
  })
})

describe('Middle C position from range', () => {
  it('counts complete groups of two black keys from the left for all four sizes', () => {
    expect(middleCGroupIndex(PIANO_RANGES[49])).toBe(3)
    expect(middleCGroupIndex(PIANO_RANGES[61])).toBe(3)
    expect(middleCGroupIndex(PIANO_RANGES[76])).toBe(3)
    expect(middleCGroupIndex(PIANO_RANGES[88])).toBe(4)
  })

  it('generates Spanish explanation text matching the calculated group', () => {
    expect(middleCHint(49)).toContain('49 teclas')
    expect(middleCHint(49)).toContain('tercer grupo de dos teclas negras')
    expect(middleCHint(61)).toContain('61 teclas')
    expect(middleCHint(61)).toContain('tercer grupo de dos teclas negras')
    expect(middleCHint(76)).toContain('76 teclas')
    expect(middleCHint(76)).toContain('tercer grupo de dos teclas negras')
    expect(middleCHint(88)).toContain('88 teclas')
    expect(middleCHint(88)).toContain('cuarto grupo de dos teclas negras')
  })
})

describe('visible zone highlight', () => {
  it('returns the zone unchanged when contained in the piano', () => {
    expect(visibleZoneInPiano([53, 72], PIANO_RANGES[61])).toEqual([53, 72])
  })

  it('clamps only the drawn highlight to the piano bounds', () => {
    expect(visibleZoneInPiano([30, 64], PIANO_RANGES[61])).toEqual([36, 64])
    expect(visibleZoneInPiano([72, 100], PIANO_RANGES[49])).toEqual([72, 84])
  })

  it('returns null when the shown range lies completely outside the piano', () => {
    expect(visibleZoneInPiano([12, 24], PIANO_RANGES[49])).toBeNull()
    expect(visibleZoneInPiano([97, 108], PIANO_RANGES[61])).toBeNull()
  })
})

describe('out-of-range notes', () => {
  it('returns empty array when all notes fit inside the piano', () => {
    expect(outOfRangeNotes([36, 60, 96], PIANO_RANGES[61])).toEqual([])
    expect(outOfRangeNotes([21, 60, 108], PIANO_RANGES[88])).toEqual([])
  })

  it('detects, deduplicates, and sorts notes outside the piano bounds', () => {
    expect(outOfRangeNotes([90, 35, 35, 60, 85], PIANO_RANGES[49])).toEqual([35, 85, 90])
    expect(outOfRangeNotes([24, 60, 108], PIANO_RANGES[76])).toEqual([24, 108])
  })

  it('renders a clear warning message when notes exceed the chosen piano', () => {
    expect(outOfRangeNotice([48, 60, 72], 61, 'do')).toBe('')
    const warning = outOfRangeNotice([33, 60, 98], 61, 'do')
    expect(warning).toContain('61 teclas')
    expect(warning).toContain('No se han recortado')
  })
})

describe('pianoMiniMapSvg accessibility and markers', () => {
  it('includes role=img, descriptive aria-label, shape marker, and text label for Middle C', () => {
    const svg = pianoMiniMapSvg([48, 72], 61, 'do', false)
    expect(svg).toContain('role="img"')
    expect(svg).toContain('aria-label="Mapa de tu piano completo de 61 teclas')
    expect(svg).toContain('3.º grupo de dos teclas negras')
    expect(svg).toContain('minimap-c-shape')
    expect(svg).toContain('Do central')
    expect(svg).toContain('minimap-zone-frame')
  })

  it('uses C4 label in English naming mode', () => {
    const svg = pianoMiniMapSvg([48, 72], 88, 'c', true)
    expect(svg).toContain('C4')
    expect(svg).toContain('4.º grupo de dos teclas negras')
  })
})
