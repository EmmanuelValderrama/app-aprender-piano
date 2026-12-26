import { melody, type Song } from '../engine/song'

// Melodías tradicionales o de dominio público en arreglos propios de una sola voz.
export type SongEntry = Song & { origin: string; level: string; levelNum: number }

const ODE = 'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4'

export const SONGS: SongEntry[] = [
  // ---- Nivel 2 ----
  {
    id: 'corderito',
    title: 'Mary tenía un corderito',
    origin: 'Tradicional de Estados Unidos, siglo XIX',
    level: 'Nivel 2',
    levelNum: 2,
    bpm: 90,
    timeSignature: [4, 4],
    notes: melody('E4 D4 C4 D4 | E4 E4 E4:2 | D4 D4 D4:2 | E4 G4 G4:2 | E4 D4 C4 D4 | E4 E4 E4 E4 | D4 D4 E4 D4 | C4:4'),
  },
  {
    id: 'jingle-bells',
    title: 'Jingle Bells (estribillo)',
    origin: 'James Lord Pierpont, 1857',
    level: 'Nivel 2',
    levelNum: 2,
    bpm: 100,
    timeSignature: [4, 4],
    notes: melody(`E4 E4 E4:2 | E4 E4 E4:2 | E4 G4 C4:1.5 D4:.5 | E4:4
      | F4 F4 F4:1.5 F4:.5 | F4 E4 E4 E4:.5 E4:.5 | E4 D4 D4 E4 | D4:2 G4:2
      | E4 E4 E4:2 | E4 E4 E4:2 | E4 G4 C4:1.5 D4:.5 | E4:4
      | F4 F4 F4:1.5 F4:.5 | F4 E4 E4 E4:.5 E4:.5 | G4 G4 F4 D4 | C4:4`),
  },
  {
    id: 'himno-alegria',
    title: 'Himno de la alegría',
    origin: 'Ludwig van Beethoven, 1824',
    level: 'Nivel 2',
    levelNum: 2,
    bpm: 80,
    timeSignature: [4, 4],
    notes: melody(`${ODE} | E4:1.5 D4:.5 D4:2 | ${ODE} | D4:1.5 C4:.5 C4:2
      | D4 D4 E4 C4 | D4 E4:.5 F4:.5 E4 C4 | D4 E4:.5 F4:.5 E4 D4 | C4 D4 G3:2
      | ${ODE} | D4:1.5 C4:.5 C4:2`),
  },

  // ---- Nivel 3 ----
  {
    id: 'estrellita',
    title: 'Estrellita',
    origin: 'Tradicional de Francia, siglo XVIII',
    level: 'Nivel 3',
    levelNum: 3,
    bpm: 90,
    timeSignature: [4, 4],
    notes: melody(`C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2
      | G4 G4 F4 F4 | E4 E4 D4:2 | G4 G4 F4 F4 | E4 E4 D4:2
      | C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2`),
  },
  {
    id: 'martinillo',
    title: 'Martinillo',
    origin: 'Tradicional de Francia, siglo XVIII',
    level: 'Nivel 3',
    levelNum: 3,
    bpm: 90,
    timeSignature: [4, 4],
    notes: melody(`C4 D4 E4 C4 | C4 D4 E4 C4 | E4 F4 G4:2 | E4 F4 G4:2
      | G4:.5 A4:.5 G4:.5 F4:.5 E4 C4 | G4:.5 A4:.5 G4:.5 F4:.5 E4 C4 | C4 G3 C4:2 | C4 G3 C4:2`),
  },
  {
    id: 'santos-marchan',
    title: 'Cuando los santos marchan',
    origin: 'Tradicional espiritual, siglo XIX',
    level: 'Nivel 3',
    levelNum: 3,
    bpm: 95,
    timeSignature: [4, 4],
    notes: melody(`- C4 E4 F4 | G4:4 | - C4 E4 F4 | G4:4
      | - C4 E4 F4 | G4:2 E4:2 | C4:2 E4:2 | D4:4
      | - E4 E4 D4 | C4:3 C4 | E4:2 G4:2 | G4 F4:3
      | - F4 E4 F4 | G4:2 E4:2 | C4:2 D4:2 | C4:4`),
  },

  // ---- Nivel 4 ----
  {
    id: 'cumpleanos-feliz',
    title: 'Cumpleaños feliz',
    origin: 'Patty y Mildred Hill, 1893 (en 3/4)',
    level: 'Nivel 4',
    levelNum: 4,
    bpm: 90,
    timeSignature: [3, 4],
    notes: melody(`-:2 G3:.5 G3:.5 | A3 G3 C4 | B3:2 G3:.5 G3:.5 | A3 G3 D4
      | C4:2 G3:.5 G3:.5 | G4 E4 C4 | B3 A3 F4:.5 F4:.5 | E4 C4 D4 | C4:3`),
  },
  {
    id: 'amazing-grace',
    title: 'Amazing Grace',
    origin: 'John Newton / tradicional, siglo XVIII (en 3/4)',
    level: 'Nivel 4',
    levelNum: 4,
    bpm: 78,
    timeSignature: [3, 4],
    notes: melody(`-:2 D4 | G4:2 B4:.5 G4:.5 | B4:2 A4 | G4:2 E4
      | D4:2 D4 | G4:2 B4:.5 G4:.5 | B4:2 A4 | D5:3
      | D5:2 B4 | D5:2 B4:.5 G4:.5 | B4:2 A4 | G4:2 E4
      | D4:2 D4 | G4:2 B4:.5 G4:.5 | B4:2 A4 | G4:3`),
  },
  {
    id: 'aura-lee',
    title: 'Aura Lee',
    origin: 'George R. Poulton, 1861 (en Fa mayor)',
    level: 'Nivel 4',
    levelNum: 4,
    bpm: 84,
    timeSignature: [4, 4],
    notes: melody(`C4 F4 E4 F4 | G4 D4 G4:2 | F4 E4 D4 E4 | F4:4
      | C4 F4 E4 F4 | G4 D4 G4:2 | F4 E4 D4 E4 | F4:4
      | A4:2 A4:2 | A4:2 A4:2 | A4 G4 F4 G4 | A4:4
      | A4:2 A4:2 | Bb4:2 A4:2 | G4 F4 E4 F4 | G4:4`),
  },

  // ---- Nivel 5 ----
  {
    id: 'minueto-sol',
    title: 'Minueto en Sol',
    origin: 'Christian Petzold, BWV Anh. 114 (en 3/4)',
    level: 'Nivel 5',
    levelNum: 5,
    bpm: 92,
    timeSignature: [3, 4],
    notes: melody(`D5 G4:.5 A4:.5 B4:.5 C5:.5 | D5 G4 G4 | E5 C5:.5 D5:.5 E5:.5 F#5:.5 | G5 G4 G4
      | C5 D5:.5 C5:.5 B4:.5 A4:.5 | B4 C5:.5 B4:.5 A4:.5 G4:.5 | F#4 G4:.5 A4:.5 B4:.5 G4:.5 | B4 A4:2
      | D5 G4:.5 A4:.5 B4:.5 C5:.5 | D5 G4 G4 | E5 C5:.5 D5:.5 E5:.5 F#5:.5 | G5 G4 G4
      | C5 D5:.5 C5:.5 B4:.5 A4:.5 | B4 C5:.5 B4:.5 A4:.5 G4:.5 | A4 B4:.5 A4:.5 G4:.5 F#4:.5 | G4:3`),
  },
  {
    id: 'para-elisa',
    title: 'Para Elisa (tema)',
    origin: 'Ludwig van Beethoven, 1810',
    level: 'Nivel 5',
    levelNum: 5,
    bpm: 126,
    timeSignature: [3, 4],
    notes: melody(`- E5 D#5 | E5 D#5 E5 | B4 D5 C5 | A4:2 -
      | C4 E4 A4 | B4:2 - | E4 G#4 B4 | C5:2 -
      | E4 E5 D#5 | E5 D#5 E5 | B4 D5 C5 | A4:2 -
      | C4 E4 A4 | B4:2 - | E4 C5 B4 | A4:3`),
  },
  {
    id: 'gymnopedie-1',
    title: 'Gymnopédie n.º 1 (simplificada)',
    origin: 'Erik Satie, 1888 (en 3/4)',
    level: 'Nivel 5',
    levelNum: 5,
    bpm: 68,
    timeSignature: [3, 4],
    notes: melody(`L G3:2 B3 | D4:3 | L D3:2 A3 | D4:3
      | R - F#5 A5 | G5 F#5 C#5 | B4 C#5 D5 | A4:3
      | L G3:2 R F#5 | A5 G5 F#5 | C#5 B4 C#5 | D5:3
      | L D3:2 R A4 | B4 C#5 D5 | E5 F#5 G5 | F#5:3`),
  },
]
