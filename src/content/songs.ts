import { melody, type Song } from '../engine/song'

// Melodías tradicionales o de autores fallecidos hace más de cien años, en
// arreglos propios de una sola voz.
export type SongEntry = Song & { origin: string; level: string }

const ODE = 'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4'

export const SONGS: SongEntry[] = [
  {
    id: 'corderito',
    title: 'Mary tenía un corderito',
    origin: 'Tradicional de Estados Unidos, siglo XIX',
    level: 'Fácil',
    bpm: 90,
    timeSignature: [4, 4],
    notes: melody('E4 D4 C4 D4 | E4 E4 E4:2 | D4 D4 D4:2 | E4 G4 G4:2 | E4 D4 C4 D4 | E4 E4 E4 E4 | D4 D4 E4 D4 | C4:4'),
  },
  {
    id: 'estrellita',
    title: 'Estrellita',
    origin: 'Tradicional de Francia, siglo XVIII',
    level: 'Fácil',
    bpm: 90,
    timeSignature: [4, 4],
    notes: melody(`C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2
      | G4 G4 F4 F4 | E4 E4 D4:2 | G4 G4 F4 F4 | E4 E4 D4:2
      | C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2`),
  },
  {
    id: 'himno-alegria',
    title: 'Himno de la alegría',
    origin: 'Ludwig van Beethoven, 1824',
    level: 'Media',
    bpm: 80,
    timeSignature: [4, 4],
    notes: melody(`${ODE} | E4:1.5 D4:.5 D4:2 | ${ODE} | D4:1.5 C4:.5 C4:2
      | D4 D4 E4 C4 | D4 E4:.5 F4:.5 E4 C4 | D4 E4:.5 F4:.5 E4 D4 | C4 D4 G3:2
      | ${ODE} | D4:1.5 C4:.5 C4:2`),
  },
  {
    id: 'martinillo',
    title: 'Martinillo',
    origin: 'Tradicional de Francia, siglo XVIII',
    level: 'Media',
    bpm: 90,
    timeSignature: [4, 4],
    notes: melody(`C4 D4 E4 C4 | C4 D4 E4 C4 | E4 F4 G4:2 | E4 F4 G4:2
      | G4:.5 A4:.5 G4:.5 F4:.5 E4 C4 | G4:.5 A4:.5 G4:.5 F4:.5 E4 C4 | C4 G3 C4:2 | C4 G3 C4:2`),
  },
  {
    id: 'jingle-bells',
    title: 'Jingle Bells',
    origin: 'James Lord Pierpont, 1857',
    level: 'Media',
    bpm: 100,
    timeSignature: [4, 4],
    notes: melody(`E4 E4 E4:2 | E4 E4 E4:2 | E4 G4 C4:1.5 D4:.5 | E4:4
      | F4 F4 F4:1.5 F4:.5 | F4 E4 E4 E4:.5 E4:.5 | E4 D4 D4 E4 | D4:2 G4:2
      | E4 E4 E4:2 | E4 E4 E4:2 | E4 G4 C4:1.5 D4:.5 | E4:4
      | F4 F4 F4:1.5 F4:.5 | F4 E4 E4 E4:.5 E4:.5 | G4 G4 F4 D4 | C4:4`),
  },
]
