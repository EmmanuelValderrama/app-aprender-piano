import { melody, type Mode, type Song } from '../engine/song'

export type Lesson = {
  id: string
  /** Nombre corto, para la tecla del camino. */
  short: string
  title: string
  tips: string[]
  exercises: Song[]
}

type Extra = { bpm?: number; mode?: Mode; strictOctave?: boolean }
const exercise = (id: string, title: string, text: string, { bpm = 70, ...extra }: Extra = {}): Song => ({
  id,
  title,
  bpm,
  timeSignature: [4, 4],
  notes: melody(text),
  ...extra,
})

export const LESSONS: Lesson[] = [
  {
    id: 'leccion-1',
    short: 'Do central',
    title: 'Encuentra el Do central',
    tips: [
      'Siéntate con la espalda recta y los codos a la altura de las teclas. Curva los dedos como si sostuvieras una pelota.',
      'Las teclas negras van en grupos de dos y de tres. El Do es la blanca justo a la izquierda de cada grupo de dos.',
      'El Do central es el que queda más cerca del medio del piano. Tócalo con el pulgar derecho.',
    ],
    exercises: [
      exercise('l1a', 'Solo el Do central', 'C4:2 C4:2 | C4:2 C4:2'),
      exercise('l1b', 'El mismo Do, más arriba y más abajo', 'C4:2 C5:2 | C4:2 L C3:2 | R C4:2 C5:2 | C4:4', { strictOctave: true }),
    ],
  },
  {
    id: 'leccion-2',
    short: 'Do Re Mi',
    title: 'Do, Re y Mi con la mano derecha',
    tips: [
      'Los dedos se numeran del 1 (pulgar) al 5 (meñique). Verás el número en cada nota.',
      'Do con el 1, Re con el 2 y Mi con el 3. Deja los dedos apoyados sobre sus teclas.',
      'No mires la mano todo el tiempo: intenta notar la distancia entre teclas.',
    ],
    exercises: [
      exercise('l2a', 'Subir y bajar', 'C4 D4 E4:2 | E4 D4 C4:2 | C4 D4 E4 D4 | C4:4'),
      exercise('l2b', 'Con notas repetidas', 'C4 C4 D4 D4 | E4 E4 D4:2 | E4 E4 D4 D4 | C4:4'),
      exercise('l2c', 'Con saltos', 'C4 E4 C4 E4 | D4 E4 D4:2 | E4 C4 D4 E4 | C4:4'),
    ],
  },
  {
    id: 'leccion-3',
    short: 'Fa y Sol',
    title: 'Fa y Sol: cinco dedos',
    tips: [
      'Fa se toca con el dedo 4 y Sol con el 5. Ahora cada dedo tiene su tecla.',
      'El 4 y el 5 son los más débiles. Toca despacio y sin levantar la muñeca.',
    ],
    exercises: [
      exercise('l3a', 'Los cinco dedos', 'C4 D4 E4 F4 | G4:2 G4:2 | G4 F4 E4 D4 | C4:4'),
      exercise('l3b', 'Vecinas', 'E4 F4 G4:2 | F4 E4 D4:2 | E4 F4 G4 F4 | E4 D4 C4:2'),
      exercise('l3c', 'Saltos de cinco dedos', 'C4 G4 C4 G4 | E4 G4 F4:2 | D4 F4 E4 G4 | C4:4'),
    ],
  },
  {
    id: 'leccion-4',
    short: 'Pulso',
    title: 'Pulso: negras y blancas',
    tips: [
      'El pulso es el latido constante de la música. Una negra dura un pulso y una blanca dura dos.',
      'En pantalla, cuanto más larga es la barra, más tiempo mantienes la tecla.',
      'Aquí la canción avanza sola. Cuenta en voz alta: uno, dos, tres, cuatro.',
    ],
    exercises: [
      exercise('l4a', 'Un Do en cada pulso', 'C4 C4 C4 C4 | C4 C4 C4 C4', { bpm: 60, mode: 'ritmo' }),
      exercise('l4b', 'Negras y blancas', 'C4 C4 C4:2 | D4 D4 D4:2 | E4 E4 D4 D4 | C4:4', { bpm: 60, mode: 'ritmo' }),
    ],
  },
  {
    id: 'leccion-5',
    short: 'Melodía',
    title: 'Tu primera melodía completa',
    tips: [
      'Es «Mary tenía un corderito». Usa solo cuatro notas: Do, Re, Mi y Sol.',
      'Primero practica cada mitad y después tócala entera.',
    ],
    exercises: [
      exercise('l5a', 'Primera mitad', 'E4 D4 C4 D4 | E4 E4 E4:2 | D4 D4 D4:2 | E4 G4 G4:2', { bpm: 80 }),
      exercise('l5b', 'Segunda mitad', 'E4 D4 C4 D4 | E4 E4 E4 E4 | D4 D4 E4 D4 | C4:4', { bpm: 80 }),
      exercise(
        'l5c',
        'La melodía entera',
        'E4 D4 C4 D4 | E4 E4 E4:2 | D4 D4 D4:2 | E4 G4 G4:2 | E4 D4 C4 D4 | E4 E4 E4 E4 | D4 D4 E4 D4 | C4:4',
        { bpm: 80 },
      ),
    ],
  },
  {
    id: 'leccion-6',
    short: 'Mano izq.',
    title: 'La mano izquierda: cinco dedos',
    tips: [
      'Busca el Do que está una octava por debajo del Do central.',
      'Ahora el meñique (5) va en el Do y el pulgar (1) en el Sol: es el espejo de la derecha.',
    ],
    exercises: [
      exercise('l6a', 'Do, Re y Mi', 'L C3 D3 E3:2 | E3 D3 C3:2 | C3 E3 D3:2 | C3:4'),
      exercise('l6b', 'Los cinco dedos', 'L C3 D3 E3 F3 | G3:2 G3:2 | G3 F3 E3 D3 | C3:4'),
      exercise('l6c', 'Con saltos', 'L C3 G3 E3 G3 | F3 D3 E3:2 | G3 E3 F3 D3 | C3:4'),
    ],
  },
  {
    id: 'leccion-7',
    short: 'Melodía izq.',
    title: 'Una melodía con la izquierda',
    tips: [
      'Es el comienzo del «Himno de la alegría», de Beethoven, con la mano izquierda.',
      'Casi todas las notas son vecinas. Solo tienes que decidir si subes, bajas o repites.',
    ],
    exercises: [
      exercise('l7a', 'Primera frase', 'L E3 E3 F3 G3 | G3 F3 E3 D3 | C3 C3 D3 E3 | E3:1.5 D3:.5 D3:2'),
      exercise('l7b', 'Las dos frases', 'L E3 E3 F3 G3 | G3 F3 E3 D3 | C3 C3 D3 E3 | E3:1.5 D3:.5 D3:2 | E3 E3 F3 G3 | G3 F3 E3 D3 | C3 C3 D3 E3 | D3:1.5 C3:.5 C3:2'),
    ],
  },
  {
    id: 'leccion-8',
    short: 'Dos manos',
    title: 'Alternar las manos',
    tips: [
      'Coloca las dos manos antes de empezar: pulgar derecho en el Do central, meñique izquierdo en el Do de abajo.',
      'Las notas de la mano derecha son azules y rectas. Las de la izquierda son rosas y redondeadas.',
      'Mientras una mano toca, la otra espera sin separarse de las teclas.',
    ],
    exercises: [
      exercise('l8a', 'Pregunta y respuesta', 'R C4 D4 E4:2 | L C3 D3 E3:2 | R E4 D4 C4:2 | L E3 D3 C3:2'),
      exercise('l8b', 'Cambios más rápidos', 'L C3 E3 R C4 E4 | L G3 E3 R G4 E4 | L C3 G3 R F4 D4 | L G3:2 R C4:2'),
    ],
  },
  {
    id: 'leccion-9',
    short: 'Negras',
    title: 'Teclas negras: sostenidos y bemoles',
    tips: [
      'Un sostenido (♯) es la tecla inmediatamente a la derecha. Un bemol (♭) es la inmediatamente a la izquierda.',
      'La misma tecla negra puede llamarse Fa♯ o Sol♭, según la canción.',
      'Acerca la mano hacia el fondo del teclado para llegar a las negras sin estirar los dedos.',
    ],
    exercises: [
      exercise('l9a', 'Fa y Fa sostenido', 'E4 F4 F#4 G4 | G4 F#4 F4 E4 | F4 F#4 F4 F#4 | G4:4'),
      exercise('l9b', 'La posición de Re', 'D4 E4 F#4 G4 | A4:2 A4:2 | A4 G4 F#4 E4 | D4:4'),
      exercise('l9c', 'Si bemol', 'F4 G4 A4 Bb4 | A4 G4 F4:2 | A4 Bb4 A4 G4 | F4:4'),
    ],
  },
  {
    id: 'leccion-10',
    short: 'Final',
    title: 'Repaso y canción final',
    tips: [
      'Un repaso de todo: las dos manos, los saltos y una tecla negra.',
      'Después, el «Himno de la alegría» repartido entre las dos manos. Si un compás se te resiste, usa «Repetir compases».',
    ],
    exercises: [
      exercise('l10a', 'Repaso', 'R C4 E4 G4 E4 | L C3 E3 G3 E3 | R F4 F#4 G4:2 | L G3 F3 E3 D3 | C3:2 R C4:2'),
      exercise(
        'l10b',
        'Himno de la alegría a dos manos',
        `R E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4:1.5 D4:.5 D4:2
        | L E3 E3 F3 G3 | G3 F3 E3 D3 | C3 C3 D3 E3 | D3:1.5 C3:.5 C3:2
        | R D4 D4 E4 C4 | L D3 E3:.5 F3:.5 E3 C3 | R D4 E4:.5 F4:.5 E4 D4 | C4 D4 L G3:2
        | R E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:.5 C4:2`,
        { bpm: 80 },
      ),
    ],
  },
]
