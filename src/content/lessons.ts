import { melody, type Mode, type Song } from '../engine/song'
import { KID_LESSONS, type KidLessonText, KID_LEVELS, type KidLevelText } from './kids'

export type QuizQuestion = {
  question: string
  options: string[]
  answer: number
  explain: string
}

export type StaffPreview = {
  clef: 'treble' | 'bass'
  midis: number[]
}

export type Lesson = {
  id: string
  level: number
  code: string
  kind: 'unit' | 'test'
  /** Nombre corto, para el nodo del camino. */
  short: string
  title: string
  summary: string
  tips: string[]
  staff?: StaffPreview
  quiz?: QuizQuestion[]
  exercises: Song[]
  /** Textos breves y cálidos para el Modo niño (6 a 10 años). */
  kid?: KidLessonText
}

export type Level = {
  number: number
  id: string
  title: string
  goal: string
  testDescription: string
  repertoireIds: string[]
  units: Lesson[]
  /** Textos breves y cálidos para el Modo niño (6 a 10 años). */
  kid?: KidLevelText
}

export const PRACTICE_ROUTINE: { minutes: number; activity: string }[] = [
  { minutes: 3, activity: 'Calentamiento con dedos o escala' },
  { minutes: 5, activity: 'Repasar algo ya aprendido' },
  { minutes: 8, activity: 'Lo nuevo: despacio y por fragmentos' },
  { minutes: 4, activity: 'Lectura o tocar algo por gusto' },
]

export const REVIEW_CHECKLIST: string[] = [
  '¿Las notas son correctas?',
  '¿El pulso es estable?',
  '¿Las manos y los hombros están relajados?',
  '¿Suena como música y no solo como notas seguidas?',
]

type Extra = { bpm?: number; mode?: Mode; strictOctave?: boolean; timeSignature?: [number, number] }
const exercise = (
  id: string,
  title: string,
  text: string,
  { bpm = 72, timeSignature = [4, 4], ...extra }: Extra = {},
): Song => ({
  id,
  title,
  bpm,
  timeSignature,
  notes: melody(text),
  ...extra,
})

export const LEVELS: Level[] = [
  // =========================================================================
  // NIVEL 1: Conocer el piano
  // =========================================================================
  {
    number: 1,
    id: 'nivel-1',
    title: 'Conocer el piano',
    goal: 'Ubicarte en el teclado, cuidar la postura, nombrar las notas, numerar los dedos y sentir el pulso.',
    testDescription: 'Encuentra cualquier nota blanca sin contar desde el Do y mantiene un pulso estable.',
    repertoireIds: [],
    units: [
      {
        id: 'u1-1',
        level: 1,
        code: '1.1',
        kind: 'unit',
        short: 'Postura',
        title: 'Postura y mano redondeada',
        summary: 'Cómo sentarse, altura, brazos sueltos, mano redondeada.',
        tips: [
          'Siéntate en la mitad delantera del banco, con la espalda recta y los pies firmes en el suelo.',
          'Ajusta la altura para que los antebrazos queden horizontales y los codos a la altura de las teclas.',
          'Deja caer los hombros sueltos y curva los dedos como si sostuvieras una pelota pequeña.',
          'Si en algún momento sientes dolor o tensión, para y revisa tu postura antes de continuar.',
        ],
        quiz: [
          {
            question: '¿Cómo deben estar los hombros y los brazos al tocar?',
            options: ['Tensos y levantados', 'Sueltos y relajados', 'Pegados al cuerpo'],
            answer: 1,
            explain: 'La fuerza viene del peso natural del brazo relajado, nunca de apretar los hombros.',
          },
          {
            question: '¿Qué forma tiene la mano sobre el teclado?',
            options: ['Plana, con los dedos estirados', 'Redondeada, como sosteniendo una pelota', 'Cerrada en puño'],
            answer: 1,
            explain: 'Con la mano redondeada cada dedo tiene control y cae con precisión sobre la tecla.',
          },
        ],
        exercises: [
          exercise('u1-1a', 'Respirar y tocar el Do central', 'C4:2 C4:2 | C4:2 C4:2', { bpm: 60 }),
        ],
      },
      {
        id: 'u1-2',
        level: 1,
        code: '1.2',
        kind: 'unit',
        short: 'El teclado',
        title: 'Grupos de negras y todos los Do',
        summary: 'Grupos de 2 y 3 teclas negras, encontrar todos los Do.',
        tips: [
          'Las teclas negras se agrupan en parejas (2) y tríos (3) a lo largo de todo el teclado.',
          'El Do es siempre la tecla blanca inmediatamente a la izquierda de cada grupo de dos negras.',
          'El Do central (Do4) es el más cercano al centro del teclado.',
        ],
        quiz: [
          {
            question: '¿Dónde está siempre la nota Do?',
            options: ['A la izquierda de 2 teclas negras', 'A la derecha de 3 teclas negras', 'Entre 2 teclas negras'],
            answer: 0,
            explain: 'Cada pareja de negras señala el Do justo a su izquierda.',
          },
        ],
        exercises: [
          exercise('u1-2a', 'Todos los Do del centro', 'C4:2 C5:2 | C4:2 L C3:2 | R C4:2 C5:2 | C4:4', { strictOctave: true, bpm: 65 }),
        ],
      },
      {
        id: 'u1-3',
        level: 1,
        code: '1.3',
        kind: 'unit',
        short: 'Las notas',
        title: 'Do a Si y su cifrado C a B',
        summary: 'Do, Re, Mi, Fa, Sol, La, Si y su equivalente C a B.',
        tips: [
          'Las siete notas blancas se repiten por todo el teclado: Do–Re–Mi–Fa–Sol–La–Si.',
          'En cifrado americano (muy usado en acordes y apps): C=Do, D=Re, E=Mi, F=Fa, G=Sol, A=La, B=Si.',
          'El Fa está justo a la izquierda de cada grupo de tres negras.',
        ],
        quiz: [
          {
            question: '¿Qué nota equivale a la letra G en cifrado americano?',
            options: ['Fa', 'Sol', 'La'],
            answer: 1,
            explain: 'A=La, B=Si, C=Do, D=Re, E=Mi, F=Fa y G=Sol.',
          },
          {
            question: '¿Qué nota está a la izquierda del grupo de 3 teclas negras?',
            options: ['Do', 'Mi', 'Fa'],
            answer: 2,
            explain: 'El Fa marca el inicio de cada grupo de tres negras.',
          },
        ],
        exercises: [
          exercise('u1-3a', 'Las siete notas subiendo', 'C4 D4 E4 F4 | G4 A4 B4 C5 | B4 A4 G4 F4 | E4 D4 C4:2', { bpm: 68 }),
          exercise('u1-3b', 'Saltando a referencias (Do, Fa, Sol)', 'C4:2 F4:2 | G4:2 C4:2 | F4:2 A4:2 | G4:2 C4:2', { bpm: 68 }),
        ],
      },
      {
        id: 'u1-4',
        level: 1,
        code: '1.4',
        kind: 'unit',
        short: 'Los dedos',
        title: 'Numeración de los dedos (1 al 5)',
        summary: 'Numeración del 1 (pulgar) al 5 (meñique) en ambas manos.',
        tips: [
          'En ambas manos, 1 es el pulgar, 2 índice, 3 corazón, 4 anular y 5 meñique.',
          'En la derecha el pulgar (1) va en Do4; en la izquierda el meñique (5) va en Do3.',
          'Fíjate en los números que aparecen debajo de cada nota al practicar.',
        ],
        quiz: [
          {
            question: 'En ambas manos, ¿qué número corresponde al pulgar?',
            options: ['1', '3', '5'],
            answer: 0,
            explain: 'Siempre es espejo: 1 = pulgar, 5 = meñique en la derecha y en la izquierda.',
          },
        ],
        exercises: [
          exercise('u1-4a', 'Dedos 1-2-3 con la derecha', 'C4 D4 E4:2 | E4 D4 C4:2 | C4 E4 D4 E4 | C4:4'),
          exercise('u1-4b', 'Dedos 5-4-3 con la izquierda', 'L C3 D3 E3:2 | E3 D3 C3:2 | C3 E3 D3 E3 | C3:4'),
        ],
      },
      {
        id: 'u1-5',
        level: 1,
        code: '1.5',
        kind: 'unit',
        short: 'El pulso',
        title: 'Negra, blanca y redonda',
        summary: 'Contar en voz alta; negra, blanca y redonda.',
        tips: [
          'El pulso es el latido constante de la música. Cuenta en voz alta: uno, dos, tres, cuatro.',
          'Negra = 1 pulso. Blanca = 2 pulsos. Redonda = 4 pulsos.',
          'En el modo ritmo la barra avanza sola: golpea la tecla justo cuando cruza la línea.',
        ],
        exercises: [
          exercise('u1-5a', 'Negras constantes (1 pulso)', 'C4 C4 C4 C4 | C4 C4 C4 C4', { bpm: 62, mode: 'ritmo' }),
          exercise('u1-5b', 'Negras, blancas y redonda', 'C4 C4 C4:2 | D4 D4 D4:2 | E4:2 D4:2 | C4:4', { bpm: 62, mode: 'ritmo' }),
        ],
      },
      {
        id: 'nivel-1-prueba',
        level: 1,
        code: 'Prueba del nivel 1',
        kind: 'test',
        short: 'Prueba del nivel 1',
        title: 'Prueba del Nivel 1',
        summary: 'Encuentra cualquier nota blanca sin contar desde el Do y mantiene un pulso estable.',
        tips: [
          'Encuentra cada nota blanca usando los grupos de 2 y 3 teclas negras como mapa, sin contar desde Do.',
          'Mantén un pulso estable contando en voz alta.',
          'Al terminar, marca los 4 puntos de la revisión de avance antes de pasar al Nivel 2.',
        ],
        exercises: [
          exercise('n1-test-a', 'Notas blancas al azar', 'F4:2 B4:2 | D4:2 A4:2 | E4:2 G4:2 | C4:4', { bpm: 70 }),
          exercise('n1-test-b', 'Pulso estable en 4/4', 'C4 E4 G4:2 | F4 D4 C4:2 | E4:2 D4:2 | C4:4', { bpm: 66, mode: 'ritmo' }),
        ],
      },
    ],
  },

  // =========================================================================
  // NIVEL 2: Cinco dedos
  // =========================================================================
  {
    number: 2,
    id: 'nivel-2',
    title: 'Cinco dedos',
    goal: 'Dominar la posición de cinco dedos en ambas manos, 4/4 y 3/4, alternancia y expresión básica.',
    testDescription: 'Toca una melodía completa sin parar y sin mirar los dedos todo el tiempo.',
    repertoireIds: ['corderito', 'jingle-bells', 'himno-alegria'],
    units: [
      {
        id: 'u2-1',
        level: 2,
        code: '2.1',
        kind: 'unit',
        short: 'Mano der.',
        title: 'Mano derecha: Do a Sol',
        summary: 'Do a Sol, un dedo por tecla.',
        tips: [
          'Coloca los dedos 1-2-3-4-5 en Do-Re-Mi-Fa-Sol y déjalos descansando sobre las teclas.',
          'Los dedos 4 (Fa) y 5 (Sol) suelen ser más débiles: toca despacio sin levantar la muñeca.',
        ],
        exercises: [
          exercise('u2-1a', 'Subir y bajar cinco dedos', 'C4 D4 E4 F4 | G4:2 G4:2 | G4 F4 E4 D4 | C4:4'),
          exercise('u2-1b', 'Saltos de cinco dedos', 'C4 G4 C4 G4 | E4 G4 F4:2 | D4 F4 E4 G4 | C4:4'),
        ],
      },
      {
        id: 'u2-2',
        level: 2,
        code: '2.2',
        kind: 'unit',
        short: 'Mano izq.',
        title: 'Mano izquierda: Do a Sol',
        summary: 'La misma posición una octava más abajo.',
        tips: [
          'Busca el Do una octava abajo del Do central (Do3).',
          'Aquí el meñique (5) va en Do y el pulgar (1) va en Sol: es el espejo de la derecha.',
        ],
        exercises: [
          exercise('u2-2a', 'Cinco dedos izquierda', 'L C3 D3 E3 F3 | G3:2 G3:2 | G3 F3 E3 D3 | C3:4'),
          exercise('u2-2b', 'Frase del Himno con la izquierda', 'L E3 E3 F3 G3 | G3 F3 E3 D3 | C3 C3 D3 E3 | E3:1.5 D3:.5 D3:2'),
        ],
      },
      {
        id: 'u2-3',
        level: 2,
        code: '2.3',
        kind: 'unit',
        short: 'Ritmo 3/4',
        title: '4/4, 3/4, silencios y puntillo',
        summary: 'Compás de 4/4 y 3/4, silencios, blanca con puntillo.',
        tips: [
          'En 3/4 hay 3 pulsos por compás (como un vals: UN-dos-tres).',
          'Un silencio vale tiempo en silencio: levanta la tecla y sigue contando.',
          'La blanca con puntillo dura 3 pulsos (2 + la mitad de 2).',
        ],
        quiz: [
          {
            question: '¿Cuántos pulsos dura una blanca con puntillo?',
            options: ['2 pulsos', '3 pulsos', '4 pulsos'],
            answer: 1,
            explain: 'El puntillo añade la mitad del valor de la nota: 2 + 1 = 3 pulsos.',
          },
        ],
        exercises: [
          exercise('u2-3a', 'Silencios en 4/4', 'C4 - E4 - | G4 - E4:2 | F4 D4 - G4 | C4:4', { bpm: 68, mode: 'ritmo' }),
          exercise('u2-3b', 'Vals en 3/4 con blanca con puntillo', 'C4 D4 E4 | G4:2 F4 | E4 D4 E4 | C4:3', { bpm: 76, timeSignature: [3, 4], mode: 'ritmo' }),
        ],
      },
      {
        id: 'u2-4',
        level: 2,
        code: '2.4',
        kind: 'unit',
        short: 'Alternar',
        title: 'Alternar frases entre manos',
        summary: 'Frases que pasan de una mano a la otra.',
        tips: [
          'Las notas en lila (rectas) son de la mano derecha; las grises (redondeadas) de la izquierda.',
          'Mientras una mano toca, la otra espera apoyada con suavidad sobre sus teclas.',
        ],
        exercises: [
          exercise('u2-4a', 'Pregunta y respuesta', 'R C4 D4 E4:2 | L C3 D3 E3:2 | R E4 D4 C4:2 | L E3 D3 C3:2'),
          exercise('u2-4b', 'Relevo más rápido', 'L C3 E3 R C4 E4 | L G3 E3 R G4 E4 | L C3 G3 R F4 D4 | L G3:2 R C4:2'),
        ],
      },
      {
        id: 'u2-5',
        level: 2,
        code: '2.5',
        kind: 'unit',
        short: 'Expresión',
        title: 'Fuerte/suave, legato y staccato',
        summary: 'Fuerte y suave; notas unidas (legato) y separadas (staccato).',
        tips: [
          'Fuerte (f) y suave (p) se controlan con el peso del brazo, no golpeando las teclas.',
          'Legato: une una nota con la siguiente como si caminaras sin levantar ambos pies a la vez.',
          'Staccato: notas cortas y ligeras, como si la tecla estuviera caliente.',
        ],
        quiz: [
          {
            question: '¿Qué significa tocar legato?',
            options: ['Notas muy cortas y picadas', 'Notas ligadas y continuas sin cortes', 'Tocar lo más rápido posible'],
            answer: 1,
            explain: 'En legato cada nota se suelta justo cuando empieza la siguiente.',
          },
        ],
        exercises: [
          exercise('u2-5a', 'Caminar legato (prueba suave y luego fuerte)', 'C4 D4 E4 F4 | G4 F4 E4 D4 | C4 E4 G4 E4 | C4:4', { bpm: 74 }),
          exercise('u2-5b', 'Rebotes staccato (separa cada nota)', 'C4:0.5 -:0.5 E4:0.5 -:0.5 G4:0.5 -:0.5 E4:0.5 -:0.5 | F4:0.5 -:0.5 D4:0.5 -:0.5 C4:2', { bpm: 76 }),
        ],
      },
      {
        id: 'nivel-2-prueba',
        level: 2,
        code: 'Prueba del nivel 2',
        kind: 'test',
        short: 'Prueba del nivel 2',
        title: 'Prueba del Nivel 2',
        summary: 'Toca una melodía completa sin parar y sin mirar los dedos todo el tiempo.',
        tips: [
          'Es «Mary tenía un corderito» completa: intenta sentir las distancias sin mirar el teclado.',
          'Después practica también «Jingle Bells» e «Himno de la alegría» en el repertorio del Nivel 2.',
        ],
        exercises: [
          exercise(
            'n2-test-a',
            'Mary tenía un corderito completa',
            'E4 D4 C4 D4 | E4 E4 E4:2 | D4 D4 D4:2 | E4 G4 G4:2 | E4 D4 C4 D4 | E4 E4 E4 E4 | D4 D4 E4 D4 | C4:4',
            { bpm: 84, mode: 'ritmo' },
          ),
        ],
      },
    ],
  },

  // =========================================================================
  // NIVEL 3: Leer y juntar las manos
  // =========================================================================
  {
    number: 3,
    id: 'nivel-3',
    title: 'Leer y juntar las manos',
    goal: 'Leer clave de sol y clave de fa, reconocer intervalos, extender la mano y coordinar ambas manos.',
    testDescription: 'Lee una melodía corta que no conoce y toca una pieza con las dos manos.',
    repertoireIds: ['estrellita', 'martinillo', 'santos-marchan'],
    units: [
      {
        id: 'u3-1',
        level: 3,
        code: '3.1',
        kind: 'unit',
        short: 'Clave sol',
        title: 'Lectura en clave de sol',
        summary: 'Notas desde el Do central hacia arriba.',
        tips: [
          'La clave de sol se enrosca alrededor de la segunda línea: esa línea es Sol4.',
          'El Do central (Do4) va en su propia línea adicional justo debajo del pentagrama.',
          'Aprende las 5 líneas de abajo arriba: Mi–Sol–Si–Re–Fa; y los espacios: Fa–La–Do–Mi.',
        ],
        staff: { clef: 'treble', midis: [60, 62, 64, 65, 67, 69, 71, 72] },
        quiz: [
          {
            question: 'En clave de sol, ¿qué nota va en la segunda línea (donde se enrosca la clave)?',
            options: ['Mi', 'Sol', 'Si'],
            answer: 1,
            explain: 'Por eso se llama clave de sol: señala dónde está el Sol.',
          },
        ],
        exercises: [
          exercise('u3-1a', 'Del Do central al Sol', 'C4 D4 E4 F4 | G4 F4 E4 D4 | C4 E4 G4 E4 | C4:4'),
          exercise('u3-1b', 'Del Sol al Do agudo', 'G4 A4 B4 C5 | C5 B4 A4 G4 | G4 B4 A4 C5 | G4:4'),
        ],
      },
      {
        id: 'u3-2',
        level: 3,
        code: '3.2',
        kind: 'unit',
        short: 'Clave fa',
        title: 'Lectura en clave de fa',
        summary: 'Notas desde el Do central hacia abajo.',
        tips: [
          'Los dos puntos de la clave de fa rodean la cuarta línea: esa línea es Fa3.',
          'El Do central (Do4) aparece en la línea adicional por encima del pentagrama.',
        ],
        staff: { clef: 'bass', midis: [48, 50, 52, 53, 55, 57, 59, 60] },
        quiz: [
          {
            question: 'En clave de fa, ¿qué nota rodean los dos puntos de la clave?',
            options: ['Do', 'Fa', 'La'],
            answer: 1,
            explain: 'La clave de fa marca la cuarta línea como Fa3.',
          },
        ],
        exercises: [
          exercise('u3-2a', 'Bajando desde el Do central', 'L C4 B3 A3 G3 | F3 G3 A3 B3 | C4 G3 F3 G3 | C3:4'),
          exercise('u3-2b', 'Paseo en clave de fa', 'L C3 E3 G3 F3 | E3 G3 A3 G3 | F3 D3 E3 G3 | C3:4'),
        ],
      },
      {
        id: 'u3-3',
        level: 3,
        code: '3.3',
        kind: 'unit',
        short: 'Intervalos',
        title: 'Segundas, terceras y quintas',
        summary: 'Reconocer segundas, terceras y quintas al ver y al oír.',
        tips: [
          '2.ª = teclas vecinas (Do–Re). En el pentagrama: de línea a espacio.',
          '3.ª = saltas una tecla blanca (Do–Mi). De línea a línea o espacio a espacio.',
          '5.ª = un salto amplio (Do–Sol). Como el inicio de «Estrellita».',
        ],
        quiz: [
          {
            question: '¿Qué intervalo hay entre Do y Sol?',
            options: ['Segunda', 'Tercera', 'Quinta'],
            answer: 2,
            explain: 'Contando Do(1)-Re(2)-Mi(3)-Fa(4)-Sol(5), es una quinta.',
          },
          {
            question: '¿Cómo se ve una tercera en el pentagrama?',
            options: ['De línea a espacio pegado', 'De línea a la siguiente línea', 'Muy separadas'],
            answer: 1,
            explain: 'Una tercera siempre va de línea a línea o de espacio a espacio vecinos.',
          },
        ],
        exercises: [
          exercise('u3-3a', 'Segundas y terceras', 'C4 D4 C4 D4 | C4 E4 C4 E4 | D4 F4 E4 G4 | E4 C4 C4:2'),
          exercise('u3-3b', 'Quintas (inicio de Estrellita)', 'C4 G4 C4 G4 | D4 A4 G4:2 | C4 G4 E4 C4 | G4 D4 C4:2'),
        ],
      },
      {
        id: 'u3-4',
        level: 3,
        code: '3.4',
        kind: 'unit',
        short: 'Extender',
        title: 'Extender la mano hasta el La',
        summary: 'Salir de los cinco dedos para llegar al La.',
        tips: [
          'Para llegar del Sol al La sin mover toda la mano, abre con suavidad el dedo 5 hacia la derecha.',
          'Al volver al Do, deja que la mano recupere su forma natural sin tensiones.',
        ],
        exercises: [
          exercise('u3-4a', 'Llegando al La (como en Estrellita)', 'C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2'),
          exercise('u3-4b', 'Martinillo completo', 'C4 D4 E4 C4 | E4 F4 G4:2 | G4:.5 A4:.5 G4:.5 F4:.5 E4 C4 | C4 G3 C4:2'),
        ],
      },
      {
        id: 'u3-5',
        level: 3,
        code: '3.5',
        kind: 'unit',
        short: 'Juntas',
        title: 'Manos juntas: melodía y bajo',
        summary: 'Melodía con una nota larga de acompañamiento.',
        tips: [
          'Primero toca solo la mano izquierda (el bajo), luego solo la derecha (la melodía).',
          'Ahora únelas: deja la nota grave de la izquierda resonando mientras la derecha canta la melodía.',
        ],
        exercises: [
          exercise('u3-5a', 'Bajo en Do y Sol con melodía', 'L C3 R E4 F4 G4 | L G3 R F4 E4 D4 | L C3 R E4 G4 E4 | L G3 R D4 C4:2'),
          exercise('u3-5b', 'Alternando bajo y frase', 'L C3 R E4 D4 C4 | L G3 R D4 E4 F4 | L C3 R G4 F4 E4 | L G3 R D4 C4:2'),
        ],
      },
      {
        id: 'nivel-3-prueba',
        level: 3,
        code: 'Prueba del nivel 3',
        kind: 'test',
        short: 'Prueba del nivel 3',
        title: 'Prueba del Nivel 3',
        summary: 'Lee una melodía corta que no conoce y toca una pieza con las dos manos.',
        tips: [
          'Primera parte: lee a primera vista una melodía corta usando las pistas de intervalos.',
          'Segunda parte: el «Himno de la alegría» repartido entre ambas manos.',
        ],
        exercises: [
          exercise('n3-test-a', 'Lectura nueva', 'E4 G4 F4 D4 | C4 E4 A4:2 | G4 F4 E4 D4 | C4 G3 C4:2', { bpm: 72 }),
          exercise(
            'n3-test-b',
            'Himno de la alegría a dos manos',
            `R E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4:1.5 D4:.5 D4:2
            | L E3 E3 F3 G3 | G3 F3 E3 D3 | C3 C3 D3 E3 | D3:1.5 C3:.5 C3:2
            | R D4 D4 E4 C4 | L D3 E3:.5 F3:.5 E3 C3 | R D4 E4:.5 F4:.5 E4 D4 | C4 D4 L G3:2
            | R E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:.5 C4:2`,
            { bpm: 80 },
          ),
        ],
      },
    ],
  },

  // =========================================================================
  // NIVEL 4: Escalas y acordes
  // =========================================================================
  {
    number: 4,
    id: 'nivel-4',
    title: 'Escalas y acordes',
    goal: 'Tocar teclas negras, cuatro escalas, tríadas mayores/menores, inversiones y corcheas con puntillo.',
    testDescription: 'Toca las cuatro escalas y acompaña una canción con tres acordes.',
    repertoireIds: ['cumpleanos-feliz', 'amazing-grace', 'aura-lee'],
    units: [
      {
        id: 'u4-1',
        level: 4,
        code: '4.1',
        kind: 'unit',
        short: 'Negras',
        title: 'Sostenidos, bemoles y semitonos',
        summary: 'Teclas negras: sostenidos, bemoles, tono y semitono.',
        tips: [
          'Un semitono es la distancia más corta entre dos teclas (incluidas las negras). Dos semitonos forman un tono.',
          'Sostenido (♯) sube medio tono a la derecha; bemol (♭) baja medio tono a la izquierda.',
        ],
        quiz: [
          {
            question: '¿Cuántos semitonos hay en un tono entero?',
            options: ['1', '2', '3'],
            answer: 1,
            explain: 'Un tono siempre equivale a dos semitonos.',
          },
        ],
        exercises: [
          exercise('u4-1a', 'Fa y Fa sostenido', 'E4 F4 F#4 G4 | G4 F#4 F4 E4 | F4 F#4 F4 F#4 | G4:4'),
          exercise('u4-1b', 'Si bemol en Fa mayor', 'F4 G4 A4 Bb4 | A4 G4 F4:2 | A4 Bb4 A4 G4 | F4:4'),
        ],
      },
      {
        id: 'u4-2',
        level: 4,
        code: '4.2',
        kind: 'unit',
        short: 'Pulgar',
        title: 'Paso del pulgar: Do mayor',
        summary: 'Escala de Do mayor, una octava.',
        tips: [
          'Subiendo con la derecha: 1-2-3 (Do-Re-Mi), luego pasa el pulgar POR DEBAJO hacia Fa (1) y sigue 2-3-4-5.',
          'Bajando: 5-4-3-2-1 y cruza el dedo 3 (Mi) por encima hacia el pulgar.',
          'Mantén la muñeca flexible y el sonido parejo.',
        ],
        exercises: [
          exercise('u4-2a', 'Do mayor derecha (1 octava)', 'C4:.5 D4:.5 E4:.5 F4:.5 G4:.5 A4:.5 B4:.5 C5:.5 | C5:.5 B4:.5 A4:.5 G4:.5 F4:.5 E4:.5 D4:.5 C4:.5', { bpm: 64 }),
          exercise('u4-2b', 'Do mayor izquierda (1 octava)', 'L C3:.5 D3:.5 E3:.5 F3:.5 G3:.5 A3:.5 B3:.5 C4:.5 | C4:.5 B3:.5 A3:.5 G3:.5 F3:.5 E3:.5 D3:.5 C3:.5', { bpm: 64 }),
        ],
      },
      {
        id: 'u4-3',
        level: 4,
        code: '4.3',
        kind: 'unit',
        short: 'Escalas',
        title: 'Sol mayor, Fa mayor y La menor',
        summary: 'Más tonalidades: Sol mayor, Fa mayor y La menor.',
        tips: [
          'Sol mayor tiene un sostenido: Fa♯.',
          'Fa mayor tiene un bemol: Si♭ (con la derecha se toca 1-2-3-4 y luego pasa el pulgar).',
          'La menor natural usa solo teclas blancas, empezando y terminando en La.',
        ],
        exercises: [
          exercise('u4-3a', 'Escala de Sol mayor (Fa♯)', 'G4:.5 A4:.5 B4:.5 C5:.5 D5:.5 E5:.5 F#5:.5 G5:.5 | G5:.5 F#5:.5 E5:.5 D5:.5 C5:.5 B4:.5 A4:.5 G4:.5', { bpm: 64 }),
          exercise('u4-3b', 'Escala de Fa mayor (Si♭)', 'F4:.5 G4:.5 A4:.5 Bb4:.5 C5:.5 D5:.5 E5:.5 F5:.5 | F5:.5 E5:.5 D5:.5 C5:.5 Bb4:.5 A4:.5 G4:.5 F4:.5', { bpm: 64 }),
          exercise('u4-3c', 'Escala de La menor natural', 'A4:.5 B4:.5 C5:.5 D5:.5 E5:.5 F5:.5 G5:.5 A5:.5 | A5:.5 G5:.5 F5:.5 E5:.5 D5:.5 C5:.5 B4:.5 A4:.5', { bpm: 64 }),
        ],
      },
      {
        id: 'u4-4',
        level: 4,
        code: '4.4',
        kind: 'unit',
        short: 'Acordes',
        title: 'Tríadas mayores y menores',
        summary: 'Acordes: tríadas mayores y menores.',
        tips: [
          'Una tríada tiene 3 notas: fundamental, tercera y quinta (por ejemplo Do–Mi–Sol).',
          'Mayor = sonido alegre (4 semitonos + 3). Menor = sonido melancólico (3 semitonos + 4).',
          'Aquí las tocamos arpegiadas (nota por nota) para escuchar cada voz claramente y que el micrófono las detecte.',
        ],
        quiz: [
          {
            question: '¿Qué nota cambia para pasar de Do mayor (Do-Mi-Sol) a Do menor?',
            options: ['Do pasa a Do♯', 'Mi baja a Mi♭', 'Sol sube a Sol♯'],
            answer: 1,
            explain: 'La tercera es la que define si el acorde suena mayor o menor.',
          },
        ],
        exercises: [
          exercise('u4-4a', 'Mayores: Do, Fa y Sol', 'C4 E4 G4 E4 | F4 A4 C5 A4 | G4 B4 D5 B4 | C4:4'),
          exercise('u4-4b', 'Menores: La, Re y Mi', 'A4 C5 E5 C5 | D4 F4 A4 F4 | E4 G4 B4 G4 | A4:4'),
        ],
      },
      {
        id: 'u4-5',
        level: 4,
        code: '4.5',
        kind: 'unit',
        short: 'Inversión',
        title: 'Do, Fa y Sol7 con inversiones',
        summary: 'Acompañamiento: Do, Fa y Sol7 usando inversiones para mover poco la mano.',
        tips: [
          'En vez de saltar de Do a Fa y a Sol, reordena las notas del acorde para que la mano casi no se mueva:',
          'Do = Do–Mi–Sol | Fa (2.ª inv.) = Do–Fa–La | Sol7 (inv.) = Si–Fa–Sol.',
        ],
        exercises: [
          exercise('u4-5a', 'C – F – G7 – C en inversiones', 'L C3 E3 G3 E3 | C3 F3 A3 F3 | B3 F3 G3 F3 | C3 E3 G3:2', { bpm: 72 }),
        ],
      },
      {
        id: 'u4-6',
        level: 4,
        code: '4.6',
        kind: 'unit',
        short: 'Corcheas',
        title: 'Corcheas y negra con puntillo',
        summary: 'Ritmo: corcheas y negra con puntillo.',
        tips: [
          'Dos corcheas caben en un solo pulso: cuéntalas como «1-y, 2-y, 3-y, 4-y».',
          'La negra con puntillo dura 1 pulso y medio (suele ir seguida de una corchea).',
        ],
        exercises: [
          exercise('u4-6a', 'Corcheas fluidas', 'C4:.5 D4:.5 E4:.5 F4:.5 G4:2 | G4:.5 F4:.5 E4:.5 D4:.5 C4:2', { bpm: 68, mode: 'ritmo' }),
          exercise('u4-6b', 'Negra con puntillo + corchea', 'E4:1.5 D4:.5 C4:2 | G4:1.5 F4:.5 E4:2 | D4:1.5 E4:.5 F4:2 | C4:4', { bpm: 72, mode: 'ritmo' }),
        ],
      },
      {
        id: 'nivel-4-prueba',
        level: 4,
        code: 'Prueba del nivel 4',
        kind: 'test',
        short: 'Prueba del nivel 4',
        title: 'Prueba del Nivel 4',
        summary: 'Toca las cuatro escalas y acompaña una canción con tres acordes.',
        tips: [
          'Completa las 4 escalas (Do, Sol, Fa y La menor) con pulso uniforme.',
          'Luego acompaña «Cumpleaños feliz» o «Aura Lee» con los acordes Do, Fa y Sol7.',
        ],
        exercises: [
          exercise('n4-test-a', 'Do mayor y Sol mayor', 'C4:.5 D4:.5 E4:.5 F4:.5 G4:.5 A4:.5 B4:.5 C5:.5 | G4:.5 A4:.5 B4:.5 C5:.5 D5:.5 E5:.5 F#5:.5 G5:.5', { bpm: 68 }),
          exercise('n4-test-b', 'Fa mayor y La menor', 'F4:.5 G4:.5 A4:.5 Bb4:.5 C5:.5 D5:.5 E5:.5 F5:.5 | A4:.5 B4:.5 C5:.5 D5:.5 E5:.5 F5:.5 G5:.5 A5:.5', { bpm: 68 }),
          exercise('n4-test-c', 'Acompañamiento I–IV–V7–I', 'L C3 E3 G3 E3 | C3 F3 A3 F3 | B3 F3 G3 F3 | C3 E3 G3 C3', { bpm: 76 }),
        ],
      },
    ],
  },

  // =========================================================================
  // NIVEL 5: Tocar con expresión
  // =========================================================================
  {
    number: 5,
    id: 'nivel-5',
    title: 'Tocar con expresión',
    goal: 'Usar el pedal, patrones de izquierda, dinámica, ritmos avanzados y progresiones I–V–vi–IV.',
    testDescription: 'Interpreta una pieza completa con pedal y cambios de volumen.',
    repertoireIds: ['minueto-sol', 'para-elisa', 'gymnopedie-1'],
    units: [
      {
        id: 'u5-1',
        level: 5,
        code: '5.1',
        kind: 'unit',
        short: 'Pedal',
        title: 'Pedal de resonancia',
        summary: 'Pedal de resonancia y cómo cambiarlo sin emborronar.',
        tips: [
          'Apoya el talón en el suelo y usa la punta del pie derecho en el pedal derecho (resonancia).',
          'Regla de oro del pedal sincopado: primero toca la nueva armonía, e inmediatamente levanta y vuelve a pisar el pedal.',
          'Si las notas se mezclan demasiado, cambia el pedal cada compás o cada acorde.',
        ],
        quiz: [
          {
            question: '¿Cuándo se levanta y vuelve a pisar el pedal para no emborronar?',
            options: ['Antes de tocar el acorde', 'Justo después de tocar el nuevo acorde', 'Solo al final de la canción'],
            answer: 1,
            explain: 'Subir y bajar justo después del ataque limpia el acorde anterior sin dejar silencio.',
          },
        ],
        exercises: [
          exercise('u5-1a', 'Cambia el pedal en cada compás', 'L C3 G3 C4 G3 | A3 E3 A4 E3 | F3 C3 F4 C3 | G3 D3 G4:2', { bpm: 64 }),
        ],
      },
      {
        id: 'u5-2',
        level: 5,
        code: '5.2',
        kind: 'unit',
        short: 'Patrones',
        title: 'Acordes partidos y bajo Alberti',
        summary: 'Acordes partidos, bajo Alberti, bajo y acorde.',
        tips: [
          'Bajo Alberti: orden bajo – agudo – medio – agudo (por ejemplo Do–Sol–Mi–Sol).',
          'Acordes partidos: toca las notas del acorde en flujo suave para acompañar baladas.',
        ],
        exercises: [
          exercise('u5-2a', 'Bajo Alberti en Do y Sol', 'L C3:.5 G3:.5 E3:.5 G3:.5 C3:.5 G3:.5 E3:.5 G3:.5 | B2:.5 G3:.5 D3:.5 G3:.5 B2:.5 G3:.5 D3:.5 G3:.5'.replace(/B2/g, 'B3'), { bpm: 72 }),
          exercise('u5-2b', 'Patrón balada (C – Am – F – G)', 'L C3:.5 G3:.5 C4:.5 G3:.5 C3:.5 G3:.5 C4:.5 G3:.5 | A3:.5 E4:.5 A4:.5 E4:.5 A3:.5 E4:.5 A4:.5 E4:.5', { bpm: 70 }),
        ],
      },
      {
        id: 'u5-3',
        level: 5,
        code: '5.3',
        kind: 'unit',
        short: 'Dinámica',
        title: 'Destacar la melodía',
        summary: 'Destacar la melodía sobre el acompañamiento.',
        tips: [
          'Imagina que la mano derecha es un cantante y la izquierda es una guitarra suave.',
          'Toca más profundo con la derecha (mf) y deja más ligera la izquierda (p).',
        ],
        exercises: [
          exercise('u5-3a', 'Canta la melodía (D suave, I ligera)', 'L C3:2 R E4 G4 | L G3:2 R F4 E4 | L A3:2 R E4 C4 | L G3:2 R D4:2', { bpm: 72 }),
        ],
      },
      {
        id: 'u5-4',
        level: 5,
        code: '5.4',
        kind: 'unit',
        short: 'Síncopa',
        title: 'Semicorcheas, ligaduras y síncopa',
        summary: 'Semicorcheas, ligaduras y síncopa sencilla.',
        tips: [
          'Cuatro semicorcheas entran en un pulso («1-e-y-a»).',
          'La síncopa acentúa un pulso débil o una parte débil del tiempo, dando energía moderna.',
        ],
        exercises: [
          exercise('u5-4a', 'Motivo con semicorcheas', 'C4:.25 D4:.25 E4:.25 F4:.25 G4:3 | G4:.25 F4:.25 E4:.25 D4:.25 C4:3', { bpm: 64, mode: 'ritmo' }),
          exercise('u5-4b', 'Síncopa sencilla', 'C4:.5 E4:1 G4:.5 E4:2 | D4:.5 F4:1 A4:.5 G4:2', { bpm: 72, mode: 'ritmo' }),
        ],
      },
      {
        id: 'u5-5',
        level: 5,
        code: '5.5',
        kind: 'unit',
        short: 'I–V–vi–IV',
        title: 'Progresiones I, V, vi, IV',
        summary: 'Progresiones I, V, vi, IV en Do y Sol.',
        tips: [
          'Esta progresión impulsa cientos de canciones modernas.',
          'En Do mayor: Do (I) – Sol (V) – La menor (vi) – Fa (IV).',
          'En Sol mayor: Sol (I) – Re (V) – Mi menor (vi) – Do (IV).',
        ],
        quiz: [
          {
            question: 'En la tonalidad de Do mayor, ¿qué acordes son I, V, vi y IV?',
            options: ['C, G, Am, F', 'C, F, Dm, G', 'G, D, Em, C'],
            answer: 0,
            explain: 'Do (I), Sol (V), La menor (vi) y Fa (IV).',
          },
        ],
        exercises: [
          exercise('u5-5a', 'I–V–vi–IV en Do (C–G–Am–F)', 'L C3 E3 G3 E3 | G3 B3 D4 B3 | A3 C4 E4 C4 | F3 A3 C4 A3', { bpm: 76 }),
          exercise('u5-5b', 'I–V–vi–IV en Sol (G–D–Em–C)', 'L G3 B3 D4 B3 | D3 F#3 A3 F#3 | E3 G3 B3 G3 | C3 E3 G3 E3', { bpm: 76 }),
        ],
      },
      {
        id: 'nivel-5-prueba',
        level: 5,
        code: 'Prueba del nivel 5',
        kind: 'test',
        short: 'Prueba del nivel 5',
        title: 'Prueba del Nivel 5',
        summary: 'Interpreta una pieza completa con pedal y cambios de volumen.',
        tips: [
          'Interpreta el tema de «Para Elisa» cuidando la ligadura suave, el pedal y los cambios de volumen.',
          'Después prueba «Minueto en Sol» y «Gymnopédie n.º 1» en el repertorio.',
        ],
        exercises: [
          exercise(
            'n5-test-a',
            'Para Elisa (tema expresivo)',
            `- E5 D#5 | E5 D#5 E5 | B4 D5 C5 | A4:2 -
            | C4 E4 A4 | B4:2 - | E4 G#4 B4 | C5:2 -
            | E4 E5 D#5 | E5 D#5 E5 | B4 D5 C5 | A4:2 -
            | C4 E4 A4 | B4:2 - | E4 C5 B4 | A4:3`,
            { bpm: 118, timeSignature: [3, 4] },
          ),
        ],
      },
    ],
  },

  // =========================================================================
  // NIVEL 6: Autonomía
  // =========================================================================
  {
    number: 6,
    id: 'nivel-6',
    title: 'Autonomía',
    goal: 'Leer a primera vista, tocar de oído, acompañar con cifrado, improvisar y estudiar por tu cuenta.',
    testDescription: 'Prepara por su cuenta una pieza nueva, la toca de principio a fin y acompaña una canción a partir de su cifrado.',
    repertoireIds: [],
    units: [
      {
        id: 'u6-1',
        level: 6,
        code: '6.1',
        kind: 'unit',
        short: '1.ª vista',
        title: 'Lectura a primera vista',
        summary: 'Leer piezas nuevas sin detenerse.',
        tips: [
          'Antes de tocar, mira la tonalidad, el compás y la nota más aguda y más grave.',
          'Si cometes un fallo, sigue adelante manteniendo el pulso: no retrocedas.',
        ],
        exercises: [
          exercise('u6-1a', 'Lectura continua 1', 'G4 E4 F4 D4 | E4 C4 D4 G3 | C4 E4 G4 F4 | E4 D4 C4:2', { bpm: 78, mode: 'ritmo' }),
          exercise('u6-1b', 'Lectura continua 2 (en 3/4)', 'C4 E4 G4 | A4 F4 D4 | G4 E4 C4 | D4:2 G3 | C4:3', { bpm: 78, timeSignature: [3, 4], mode: 'ritmo' }),
        ],
      },
      {
        id: 'u6-2',
        level: 6,
        code: '6.2',
        kind: 'unit',
        short: 'Oído',
        title: 'Sacar melodías de oído',
        summary: 'Sacar melodías sencillas sin partitura.',
        tips: [
          'Canta la melodía antes de buscarla en las teclas.',
          'Identifica si la siguiente nota sube, baja o se repite, y si da un paso pequeño o un salto.',
        ],
        exercises: [
          exercise('u6-2a', 'Frase pentatónica intuitiva', 'C4 D4 E4 G4 | E4 D4 C4:2 | G4 A4 G4 E4 | D4:2 C4:2', { bpm: 74 }),
        ],
      },
      {
        id: 'u6-3',
        level: 6,
        code: '6.3',
        kind: 'unit',
        short: 'Cifrado',
        title: 'Acompañar leyendo C, Am, F, G7',
        summary: 'Acompañar leyendo acordes como C, Am, F, G7.',
        tips: [
          'C = Do–Mi–Sol | Am = La–Do–Mi | F = Fa–La–Do | G7 = Sol–Si–Re–Fa.',
          'En una hoja de cifrado solo necesitas elegir un patrón de acompañamiento cómodo y mantener el pulso.',
        ],
        quiz: [
          {
            question: '¿Qué notas forman el acorde Am?',
            options: ['La – Do♯ – Mi', 'La – Do – Mi', 'Sol – Si – Re'],
            answer: 1,
            explain: 'La m (A menor) usa solo teclas blancas: La, Do y Mi.',
          },
        ],
        exercises: [
          exercise('u6-3a', 'Progresión C – Am – F – G7', 'L C3 E3 G3 E3 | A3 C4 E4 C4 | F3 A3 C4 A3 | G3 B3 F4 B3', { bpm: 76 }),
        ],
      },
      {
        id: 'u6-4',
        level: 6,
        code: '6.4',
        kind: 'unit',
        short: 'Improvisar',
        title: 'Crear melodías sobre una progresión',
        summary: 'Crear melodías sobre una progresión.',
        tips: [
          'Usa la escala pentatónica de Do (Do, Re, Mi, Sol, La) sobre C–Am–F–G: ¡casi todo suena bien!',
          'Deja silencios entre frases: la música también respira.',
        ],
        exercises: [
          exercise('u6-4a', 'Base con melodía de ejemplo', 'L C3 R E4 G4 A4 | L A3 R G4 E4 C4 | L F3 R A4 G4 E4 | L G3 R D4 C4:2', { bpm: 74 }),
        ],
      },
      {
        id: 'u6-5',
        level: 6,
        code: '6.5',
        kind: 'unit',
        short: 'Estudiar',
        title: 'Cómo estudiar una pieza solo',
        summary: 'Dividir una pieza difícil y planear la práctica.',
        tips: [
          'Divide cada obra en frases de 2 a 4 compases.',
          'Empieza despacio y manos separadas. Repite solo el compás que falla usando «Repetir compases».',
          'Mantén tu rutina de 20 minutos: 3 calentamiento · 5 repaso · 8 lo nuevo · 4 gusto.',
        ],
        quiz: [
          {
            question: 'Si fallas siempre el compás 7 de una canción, ¿qué es más efectivo?',
            options: ['Empezar desde el compás 1 cada vez', 'Aislar y repetir lento los compases 6–8', 'Tocarlo más rápido para pasarlo pronto'],
            answer: 1,
            explain: 'Repasar solo el fragmento difícil ahorra tiempo y fija el movimiento correcto.',
          },
        ],
        exercises: [
          exercise('u6-5a', 'Estudio por frases (Do–Sol–Am–Fa)', 'R C4 E4 G4 C5 | B4 G4 D4 G4 | A4 E4 C4 E4 | F4 A4 G4:2', { bpm: 76 }),
        ],
      },
      {
        id: 'nivel-6-prueba',
        level: 6,
        code: 'Prueba final',
        kind: 'test',
        short: 'Prueba final',
        title: 'Prueba final: Autonomía',
        summary: 'Prepara por su cuenta una pieza nueva, la toca de principio a fin y acompaña una canción a partir de su cifrado.',
        tips: [
          '¡Llegaste al final del plan de estudio!',
          'Primero toca el acompañamiento con cifrado C–Am–F–G7 y luego la pieza integradora completa.',
          'Grábate tocando y comprueba los 4 puntos de la revisión de avance.',
        ],
        exercises: [
          exercise('n6-test-a', 'Acompañamiento C – Am – F – G7', 'L C3 E3 G3 E3 | A3 C4 E4 C4 | F3 A3 C4 A3 | G3 B3 D4 F4', { bpm: 78 }),
          exercise(
            'n6-test-b',
            'Pieza final a dos manos',
            `L C3:2 R E4 G4 | L A3:2 R C5 B4 | L F3:2 R A4 G4 | L G3:2 R F4 E4
            | L C3:2 R E4 D4 | L A3:2 R C4 E4 | L F3:2 R A4 F4 | L G3:2 R G4:2
            | L C3 E3 G3 E3 | L A3 C4 E4 C4 | L F3 A3 C4 A3 | L G3:2 R C4:2`,
            { bpm: 76 },
          ),
        ],
      },
    ],
  },
]

for (const level of LEVELS) {
  level.kid = KID_LEVELS[level.number]
  for (const unit of level.units) {
    unit.kid = KID_LESSONS[unit.id]
  }
}

export const LESSONS: Lesson[] = LEVELS.flatMap((level) => level.units)
