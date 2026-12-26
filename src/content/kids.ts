import type { StickerMotif } from '../app/mascot'

export type KidQuizText = {
  question: string
  options: string[]
  explain: string
}

export type KidSticker = {
  id: string
  name: string
  motif: StickerMotif
  color: string
}

export type KidLessonText = {
  short: string
  title: string
  summary: string
  mascot: string
  tips: string[]
  quiz?: KidQuizText[]
  sticker: KidSticker
}

export type KidLevelText = {
  title: string
  goal: string
  mascot: string
}

/** Rutina corta de 8 minutos (5 a 10 min) para Modo niño. */
export const KID_ROUTINE: { minutes: number; activity: string }[] = [
  { minutes: 2, activity: 'Mueve los dedos y busca el Do' },
  { minutes: 4, activity: 'Toca despacito la lección de hoy' },
  { minutes: 2, activity: '¡Toca una canción que te guste!' },
]

export const KID_REVIEW_CHECKLIST: string[] = [
  '¿Toqué las notas correctas?',
  '¿Seguí el ritmo parejo?',
  '¿Mis manos y hombros están relajados?',
  '¿Me gustó cómo sonó la música?',
]

export const KID_LEVELS: Record<number, KidLevelText> = {
  1: {
    title: '¡Conoce el piano!',
    goal: 'Descubre las teclas, cuida tus manos y siente el ritmo.',
    mascot: '¡Hola! Soy Coki. Vamos a conocer las teclas jugando.',
  },
  2: {
    title: '¡Usa tus cinco dedos!',
    goal: 'Toca canciones lindas con las dos manos y juega con el ritmo.',
    mascot: '¡Tus cinco dedos van a hacer magia en el piano!',
  },
  3: {
    title: 'Lee y junta tus manos',
    goal: 'Lee notas en el pentagrama y toca con las dos manos a la vez.',
    mascot: '¡Ahora vamos a leer música como un explorador!',
  },
  4: {
    title: 'Escalas y acordes',
    goal: 'Explora las teclas negras, escalas alegres y acordes.',
    mascot: '¡Subimos a nuevas teclas y acordes llenos de color!',
  },
  5: {
    title: 'Toca con emoción',
    goal: 'Haz que tu piano cante fuerte, suave y con pedal.',
    mascot: '¡Ponle emoción a cada canción que tocas!',
  },
  6: {
    title: '¡Pequeño pianista!',
    goal: 'Lee música nueva, saca melodías de oído e inventa las tuyas.',
    mascot: '¡Ya eres todo un explorador del piano! Vamos a crear.',
  },
}

export const KID_LESSONS: Record<string, KidLessonText> = {
  // ===== NIVEL 1 =====
  'u1-1': {
    short: 'Postura',
    title: 'Siéntate cómodo',
    summary: 'Aprende a sentarte bien y a doblar tus deditos como una casita.',
    mascot: '¡Antes de tocar, revisa tu postura! Dedos redonditos y hombros sueltos.',
    tips: [
      'Siéntate derecho con los pies firmes y los hombros relajados.',
      'Curva los dedos como si sostuvieras una pelota chiquita.',
      'Deja tus brazos suaves, sin apretar ni encoger los hombros.',
      'Si sientes dolor o tensión, para un momento y revisa tu postura.',
    ],
    quiz: [
      {
        question: '¿Cómo deben estar tus hombros al tocar?',
        options: ['Duros y arriba', 'Sueltos y relajados', 'Pegados al cuerpo'],
        explain: 'Con los hombros sueltos tus manos tocan mejor y no se cansan.',
      },
      {
        question: '¿Cómo se ponen los dedos sobre las teclas?',
        options: ['Planos y estirados', 'Redonditos, como con una pelota', 'Cerrados en puño'],
        explain: 'Los dedos redonditos caen suaves y con puntería en cada tecla.',
      },
    ],
    sticker: { id: 'stk-u1-1', name: 'Nube suave', motif: 'cloud', color: '#56B4E9' },
  },
  'u1-2': {
    short: 'Los Do',
    title: '¡Encuentra todos los Do!',
    summary: 'Mira los grupos de dos y tres teclas negras para hallar el Do.',
    mascot: 'Las teclas negras van de 2 en 2 y de 3 en 3. ¡Busca la blanca antes de dos negras!',
    tips: [
      'Busca los grupos de 2 teclas negras y de 3 teclas negras.',
      'Do está siempre pegado a la izquierda de cada grupo de 2 negras.',
      'El Do central es el Do que queda más cerca del medio del piano.',
    ],
    quiz: [
      {
        question: '¿Dónde vive la nota Do?',
        options: ['A la izquierda de 2 negras', 'A la derecha de 3 negras', 'Entre 2 negras'],
        explain: '¡Sí! Cada grupito de 2 negras te señala un Do a su izquierda.',
      },
    ],
    sticker: { id: 'stk-u1-2', name: 'Sol amigo', motif: 'sun', color: '#E69F00' },
  },
  'u1-3': {
    short: 'Las 7 notas',
    title: 'Do, Re, Mi, Fa, Sol, La, Si',
    summary: 'Conoce los siete nombres de las notas y sus letras C a B.',
    mascot: '¡Solo son siete notas que se repiten por todo el piano! Cada una tiene su color.',
    tips: [
      'Di en voz alta: Do, Re, Mi, Fa, Sol, La, Si.',
      'También tienen letras: C=Do, D=Re, E=Mi, F=Fa, G=Sol, A=La, B=Si.',
      'Fa está justo a la izquierda de cada grupo de 3 teclas negras.',
    ],
    quiz: [
      {
        question: '¿Qué nota es la letra G?',
        options: ['Fa', 'Sol', 'La'],
        explain: 'G siempre significa Sol.',
      },
      {
        question: '¿Qué nota está a la izquierda de 3 negras?',
        options: ['Do', 'Mi', 'Fa'],
        explain: 'Cada grupo de 3 negras te muestra dónde está Fa.',
      },
    ],
    sticker: { id: 'stk-u1-3', name: 'Arcoíris', motif: 'rainbow', color: '#CC79A7' },
  },
  'u1-4': {
    short: 'Tus dedos',
    title: 'Números del 1 al 5',
    summary: 'Cada dedo tiene un número para saber cuál toca cada nota.',
    mascot: '¡El pulgar es el número 1 en las dos manos! Mueve tus dedos despacito.',
    tips: [
      '1 es pulgar, 2 índice, 3 corazón, 4 anular y 5 meñique.',
      'Es igual en la mano derecha y en la mano izquierda.',
      'Mira los numeritos de las notas que caen.',
    ],
    quiz: [
      {
        question: '¿Qué número es el dedo pulgar?',
        options: ['1', '3', '5'],
        explain: '¡Muy bien! En las dos manos el pulgar es el 1.',
      },
    ],
    sticker: { id: 'stk-u1-4', name: 'Estrella 1-5', motif: 'star', color: '#F0E442' },
  },
  'u1-5': {
    short: 'El pulso',
    title: '¡Sigue el latido!',
    summary: 'Cuenta 1, 2, 3, 4 y toca notas cortas y largas.',
    mascot: 'La música tiene un corazón que late parejo. ¡Cuenta conmigo: uno, dos, tres, cuatro!',
    tips: [
      'Negra dura 1 tiempo. Blanca dura 2. Redonda dura 4.',
      'Cuenta en voz alta para no ir ni muy rápido ni muy lento.',
      'Toca la tecla justo cuando la barra llega a la línea.',
    ],
    sticker: { id: 'stk-u1-5', name: 'Corazón musical', motif: 'heart', color: '#CC79A7' },
  },
  'nivel-1-prueba': {
    short: 'Reto 1',
    title: '¡Reto del Nivel 1!',
    summary: 'Encuentra las notas blancas y mantén un ritmo parejo.',
    mascot: '¡Qué emoción! Ya sabes muchísimo. ¡Vamos a jugar el Reto 1!',
    tips: [
      'Usa los grupos de 2 y 3 negras para encontrar cada nota.',
      'Cuenta en voz alta para llevar el ritmo parejo.',
      'Al final revisa cómo te sentiste tocando.',
    ],
    sticker: { id: 'stk-n1-test', name: 'Trofeo Nivel 1', motif: 'trophy', color: '#E69F00' },
  },

  // ===== NIVEL 2 =====
  'u2-1': {
    short: 'Mano derecha',
    title: '¡Usa tus cinco dedos!',
    summary: 'Pon tu mano derecha de Do a Sol, un dedo por tecla.',
    mascot: '¡Un dedo para cada tecla de Do a Sol! Toca suave y tranquilo.',
    tips: [
      'Pon los dedos 1-2-3-4-5 en Do, Re, Mi, Fa y Sol.',
      'Los dedos 4 y 5 necesitan paciencia: tócalos despacito.',
    ],
    sticker: { id: 'stk-u2-1', name: 'Hoja verde', motif: 'leaf', color: '#009E73' },
  },
  'u2-2': {
    short: 'Mano izquierda',
    title: 'Tu mano izquierda juega',
    summary: 'Toca de Do a Sol más grave con la mano izquierda.',
    mascot: '¡Ahora le toca a la mano izquierda! El meñique (5) va en el Do más bajo.',
    tips: [
      'Busca el Do que está una octava abajo del Do central.',
      'El meñique (5) va en Do y el pulgar (1) va en Sol.',
    ],
    sticker: { id: 'stk-u2-2', name: 'Ola azul', motif: 'wave', color: '#0072B2' },
  },
  'u2-3': {
    short: 'Ritmo 3/4',
    title: 'Vals de 3 tiempos y silencios',
    summary: 'Cuenta hasta 4 o hasta 3, y haz silencio cuando toca.',
    mascot: '¡Un, dos, tres! Como un baile de vals. En los silencios levanta el dedo.',
    tips: [
      'En 3/4 contamos: UN, dos, tres.',
      'El silencio también es música: levanta la tecla y sigue contando.',
      'La blanca con puntillo dura 3 tiempos.',
    ],
    quiz: [
      {
        question: '¿Cuántos tiempos dura una blanca con puntillo?',
        options: ['2 tiempos', '3 tiempos', '4 tiempos'],
        explain: '¡Bien! 2 tiempos + 1 del puntillo = 3 tiempos.',
      },
    ],
    sticker: { id: 'stk-u2-3', name: 'Globo feliz', motif: 'balloon', color: '#56B4E9' },
  },
  'u2-4': {
    short: 'Por turnos',
    title: 'Mano derecha y mano izquierda',
    summary: 'Toca frases que pasan de una mano a la otra.',
    mascot: '¡Una mano pregunta y la otra responde! Fíjate en la letra D y en la I.',
    tips: [
      'D (rectángulo) es mano derecha; I (redondeada) es mano izquierda.',
      'Cuando una mano toca, la otra descansa tranquila sobre el teclado.',
    ],
    sticker: { id: 'stk-u2-4', name: 'Cometa', motif: 'kite', color: '#9792E3' },
  },
  'u2-5': {
    short: 'Suave y fuerte',
    title: 'Notas ligadas y saltaditas',
    summary: 'Prueba tocar fuerte, suave, pegadito (legato) o saltando (staccato).',
    mascot: '¡Haz que las notas caminen suaves o brinquen alegres como gotitas!',
    tips: [
      'Usa el peso de tu brazo para tocar fuerte, sin golpear.',
      'Legato: notas unidas sin cortar.',
      'Staccato: notas cortas y ligeras, como dar saltitos.',
    ],
    quiz: [
      {
        question: '¿Qué es tocar legato?',
        options: ['Notas cortitas y separadas', 'Notas unidas sin cortes', 'Tocar súper rápido'],
        explain: '¡Correcto! Legato es como caminar uniendo cada paso.',
      },
    ],
    sticker: { id: 'stk-u2-5', name: 'Flor alegre', motif: 'flower', color: '#CC79A7' },
  },
  'nivel-2-prueba': {
    short: 'Reto 2',
    title: '¡Reto del Nivel 2!',
    summary: 'Toca una canción entera de principio a fin.',
    mascot: '¡Llega Mary y su corderito! Toca tranquilo y disfruta cada nota.',
    tips: [
      'Toca la canción completa sin detenerte.',
      'Después puedes probar otras canciones del Nivel 2.',
    ],
    sticker: { id: 'stk-n2-test', name: 'Trofeo Nivel 2', motif: 'trophy', color: '#009E73' },
  },

  // ===== NIVEL 3 =====
  'u3-1': {
    short: 'Clave de Sol',
    title: 'Lee en clave de Sol',
    summary: 'Descubre dónde viven las notas desde Do central hacia arriba.',
    mascot: '¡Esta clave se enrosca en la línea del Sol! Es nuestro mapa musical.',
    tips: [
      'La segunda línea del pentagrama es Sol.',
      'El Do central va abajo, en su rayita propia.',
      'Sube pasito a pasito: Do, Re, Mi, Fa, Sol, La, Si, Do.',
    ],
    quiz: [
      {
        question: 'En clave de Sol, ¿qué nota está en la segunda línea?',
        options: ['Mi', 'Sol', 'Si'],
        explain: '¡Exacto! Por eso se llama clave de Sol.',
      },
    ],
    sticker: { id: 'stk-u3-1', name: 'Luna brillante', motif: 'moon', color: '#F0E442' },
  },
  'u3-2': {
    short: 'Clave de Fa',
    title: 'Lee en clave de Fa',
    summary: 'Lee las notas más graves para tu mano izquierda.',
    mascot: '¡Los dos puntitos de esta clave abrazan la línea del Fa!',
    tips: [
      'Los dos puntitos rodean la cuarta línea: esa nota es Fa.',
      'El Do central va arriba, en su rayita propia.',
    ],
    quiz: [
      {
        question: '¿Qué nota abrazan los dos puntitos de la clave de Fa?',
        options: ['Do', 'Fa', 'La'],
        explain: '¡Así es! Esa línea siempre es Fa.',
      },
    ],
    sticker: { id: 'stk-u3-2', name: 'Caracola', motif: 'shell', color: '#56B4E9' },
  },
  'u3-3': {
    short: 'Saltos',
    title: 'Pasitos y saltos de notas',
    summary: 'Aprende segundas (vecinas), terceras (salta una) y quintas (salto grande).',
    mascot: '¡Hay notas vecinas y notas que saltan! Descubre cuánto salta cada una.',
    tips: [
      'Segunda: dos teclas pegadas (Do y Re).',
      'Tercera: te saltas una tecla blanca (Do y Mi).',
      'Quinta: un salto grande (Do y Sol), como «Estrellita».',
    ],
    quiz: [
      {
        question: '¿Qué salto hay de Do a Sol?',
        options: ['Segunda', 'Tercera', 'Quinta'],
        explain: 'Cuenta: Do(1), Re(2), Mi(3), Fa(4), Sol(5). ¡Es una quinta!',
      },
      {
        question: '¿Cómo se ve una tercera en el pentagrama?',
        options: ['De línea a espacio pegado', 'De línea a la línea vecina', 'Muy lejos'],
        explain: '¡Muy bien! De línea a línea o de espacio a espacio.',
      },
    ],
    sticker: { id: 'stk-u3-3', name: 'Diamante', motif: 'diamond', color: '#9792E3' },
  },
  'u3-4': {
    short: 'Estira al La',
    title: '¡Llega hasta el La!',
    summary: 'Abre un poquito la mano para alcanzar la nota La.',
    mascot: '¡Estira suavemente el dedo 5 para saludar a La y tocar Estrellita!',
    tips: [
      'Abre con suavidad el dedito 5 hacia la derecha para llegar a La.',
      'Luego vuelve a tu posición cómoda, sin tensión.',
    ],
    sticker: { id: 'stk-u3-4', name: 'Estrella alta', motif: 'star', color: '#E69F00' },
  },
  'u3-5': {
    short: 'Dos manos',
    title: '¡Las dos manos juntas!',
    summary: 'Toca una nota larga en la izquierda mientras la derecha canta.',
    mascot: 'Primero prueba cada mano solita. Luego ¡júntalas como un equipo!',
    tips: [
      'Ensaya la mano izquierda sola y después la derecha sola.',
      'Deja sonando la nota de la izquierda mientras la derecha toca.',
    ],
    sticker: { id: 'stk-u3-5', name: 'Corchea doble', motif: 'music', color: '#0072B2' },
  },
  'nivel-3-prueba': {
    short: 'Reto 3',
    title: '¡Reto del Nivel 3!',
    summary: 'Lee una melodía nueva y toca con tus dos manos.',
    mascot: '¡Ya lees música y tocas con las dos manos! ¡Vamos allá!',
    tips: [
      'Mira si la siguiente nota sube, baja o salta.',
      'Mantén tus hombros sueltos mientras tocas.',
    ],
    sticker: { id: 'stk-n3-test', name: 'Trofeo Nivel 3', motif: 'trophy', color: '#9792E3' },
  },

  // ===== NIVEL 4 =====
  'u4-1': {
    short: 'Teclas negras',
    title: '¡Sostenidos y bemoles!',
    summary: 'Conoce las teclas negras: medio paso a la derecha o a la izquierda.',
    mascot: 'Las teclas negras se visten con rayitas del color de su vecina. ¡Descúbrelas!',
    tips: [
      'Sostenido (♯) sube un pasito a la derecha.',
      'Bemol (♭) baja un pasito a la izquierda.',
      'Dos pasitos (semitonos) hacen un tono completo.',
    ],
    quiz: [
      {
        question: '¿Cuántos pasitos (semitonos) tiene un tono?',
        options: ['1', '2', '3'],
        explain: 'Un tono siempre tiene 2 semitonos.',
      },
    ],
    sticker: { id: 'stk-u4-1', name: 'Montaña', motif: 'mountain', color: '#66666e' },
  },
  'u4-2': {
    short: 'Pulgar viajero',
    title: 'Escala de Do mayor',
    summary: 'Pasa el pulgar por debajo para subir de Do a Do.',
    mascot: '¡El pulgar hace un túnel secreto por debajo de tus otros dedos!',
    tips: [
      'Con la derecha sube 1-2-3 y pasa el pulgar (1) hacia Fa.',
      'Para bajar, cruza el dedo 3 por encima hacia Mi.',
    ],
    sticker: { id: 'stk-u4-2', name: 'Cohete Do', motif: 'rocket', color: '#E69F00' },
  },
  'u4-3': {
    short: 'Más escalas',
    title: 'Sol mayor, Fa mayor y La menor',
    summary: 'Tres escalas nuevas para explorar sonidos alegres y suaves.',
    mascot: '¡Cada escala tiene su propio sonido especial! Tócalas despacito.',
    tips: [
      'Sol mayor usa una tecla negra: Fa♯.',
      'Fa mayor usa una tecla negra: Si♭.',
      'La menor natural usa solo teclas blancas.',
    ],
    sticker: { id: 'stk-u4-3', name: 'Brisa', motif: 'leaf', color: '#009E73' },
  },
  'u4-4': {
    short: 'Acordes',
    title: 'Acordes alegres y suaves',
    summary: 'Conoce las tríadas mayores (alegres) y menores (suaves).',
    mascot: 'Un acorde es como un abrazo de tres notas que suenan genial juntas.',
    tips: [
      'Toca las tres notas del acorde una por una para oírlas bien.',
      'Mayor suena alegre; menor suena tranquilo o un poco triste.',
    ],
    quiz: [
      {
        question: '¿Qué nota cambia para pasar de Do mayor a Do menor?',
        options: ['Do sube a Do♯', 'Mi baja a Mi♭', 'Sol sube a Sol♯'],
        explain: '¡Sí! La nota del medio (Mi a Mi♭) cambia el ánimo del acorde.',
      },
    ],
    sticker: { id: 'stk-u4-4', name: 'Corona', motif: 'crown', color: '#F0E442' },
  },
  'u4-5': {
    short: 'Acordes cerca',
    title: 'Cambia de acorde sin saltar',
    summary: 'Usa inversiones de Do, Fa y Sol7 para mover poco la mano.',
    mascot: '¡Qué truco tan listo! Reordena las notas para que tus dedos viajen cerquita.',
    tips: [
      'Do = Do–Mi–Sol. Fa cerca = Do–Fa–La. Sol7 cerca = Si–Fa–Sol.',
      'Así tu mano no tiene que dar saltos grandes.',
    ],
    sticker: { id: 'stk-u4-5', name: 'Nube dorada', motif: 'cloud', color: '#E69F00' },
  },
  'u4-6': {
    short: 'Corcheas',
    title: 'Notas rápidas: corcheas',
    summary: 'Aprende a tocar dos corcheas en un solo tiempo.',
    mascot: '¡Dos corcheas caben juntas en un latido: uno-y, dos-y!',
    tips: [
      'Cuenta «1-y, 2-y, 3-y, 4-y» para que queden parejitas.',
      'La negra con puntillo dura un tiempo y medio.',
    ],
    sticker: { id: 'stk-u4-6', name: 'Cometa veloz', motif: 'kite', color: '#56B4E9' },
  },
  'nivel-4-prueba': {
    short: 'Reto 4',
    title: '¡Reto del Nivel 4!',
    summary: 'Toca tus cuatro escalas y acompaña con tres acordes.',
    mascot: '¡Wow, qué montón de escalas y acordes ya sabes! ¡A brillar!',
    tips: [
      'Toca Do, Sol, Fa y La menor con ritmo parejo.',
      'Acompaña con Do, Fa y Sol7 sin apretar los hombros.',
    ],
    sticker: { id: 'stk-n4-test', name: 'Trofeo Nivel 4', motif: 'trophy', color: '#56B4E9' },
  },

  // ===== NIVEL 5 =====
  'u5-1': {
    short: 'El pedal',
    title: 'El pedal mágico del pie',
    summary: 'Usa el pedal derecho para que las notas queden sonando suaves.',
    mascot: 'Si tu piano tiene pedal, apóyate en el talón y cambia despacio en cada compás.',
    tips: [
      'Apoya el talón en el suelo y usa la puntita del pie derecho.',
      'Levanta y vuelve a pisar el pedal justo después de tocar el nuevo acorde.',
    ],
    quiz: [
      {
        question: '¿Cuándo levantas y vuelves a pisar el pedal?',
        options: ['Antes de tocar el acorde', 'Justo después de tocar el nuevo acorde', 'Solo al terminar'],
        explain: 'Así el sonido anterior se limpia y el nuevo suena clarito.',
      },
    ],
    sticker: { id: 'stk-u5-1', name: 'Onda suave', motif: 'wave', color: '#0072B2' },
  },
  'u5-2': {
    short: 'Patrones',
    title: 'Acordes que caminan',
    summary: 'Toca las notas del acorde en orden para acompañar canciones.',
    mascot: '¡Bajo, arriba, medio, arriba! Así suenan muchos cuentos en piano.',
    tips: [
      'Toca el bajo Alberti despacito y parejo.',
      'Escucha cómo se mece la música.',
    ],
    sticker: { id: 'stk-u5-2', name: 'Música viva', motif: 'music', color: '#9792E3' },
  },
  'u5-3': {
    short: 'Canta arriba',
    title: 'Destaca la melodía',
    summary: 'Deja que la mano derecha cante un poco más fuerte que la izquierda.',
    mascot: '¡La mano derecha es la voz cantante y la izquierda la acompaña bajito!',
    tips: [
      'Toca suave con la izquierda y un poquito más claro con la derecha.',
      'Si notas tensión, relaja los dedos y vuelve a empezar despacio.',
    ],
    sticker: { id: 'stk-u5-3', name: 'Flor de sol', motif: 'flower', color: '#E69F00' },
  },
  'u5-4': {
    short: 'Ritmo nuevo',
    title: 'Semicorcheas y síncopa',
    summary: 'Juega con cuatro notas rapiditas y ritmos con chispa.',
    mascot: '¡Cuatro notitas en un tiempo y un ritmo bailarín! Tócalo lento primero.',
    tips: [
      'Empieza bien despacio para que todas las notas suenen iguales.',
      'La síncopa da un empujoncito alegre entre tiempos.',
    ],
    sticker: { id: 'stk-u5-4', name: 'Globo estrella', motif: 'balloon', color: '#CC79A7' },
  },
  'u5-5': {
    short: '4 acordes',
    title: 'Cuatro acordes famosos',
    summary: 'Toca la rueda de acordes I–V–vi–IV en Do y en Sol.',
    mascot: '¡Con estos cuatro acordes nacen cientos de canciones famosas!',
    tips: [
      'En Do: Do, Sol, La menor y Fa.',
      'En Sol: Sol, Re, Mi menor y Do.',
    ],
    quiz: [
      {
        question: 'En Do mayor, ¿qué cuatro acordes son I, V, vi y IV?',
        options: ['C, G, Am, F', 'C, F, Dm, G', 'G, D, Em, C'],
        explain: '¡Excelente! Do, Sol, La menor y Fa.',
      },
    ],
    sticker: { id: 'stk-u5-5', name: 'Arcoíris 4', motif: 'rainbow', color: '#009E73' },
  },
  'nivel-5-prueba': {
    short: 'Reto 5',
    title: '¡Reto del Nivel 5!',
    summary: 'Toca «Para Elisa» con suavidad y emoción.',
    mascot: '¡Qué pieza tan bonita! Disfruta tocándola con calma.',
    tips: [
      'Mantén las manos relajadas y disfruta cada frase.',
      'Cuando termines, prueba más canciones del Nivel 5.',
    ],
    sticker: { id: 'stk-n5-test', name: 'Trofeo Nivel 5', motif: 'trophy', color: '#CC79A7' },
  },

  // ===== NIVEL 6 =====
  'u6-1': {
    short: 'Primera vista',
    title: 'Lee una canción nueva',
    summary: 'Intenta tocar sin detenerte aunque cambie una nota.',
    mascot: '¡Mira antes de tocar! Si se escapa una nota, sigue adelante con una sonrisa.',
    tips: [
      'Mira la nota más alta y la más baja antes de empezar.',
      'Sigue el ritmo aunque te equivoques en una tecla.',
    ],
    sticker: { id: 'stk-u6-1', name: 'Sol claro', motif: 'sun', color: '#F0E442' },
  },
  'u6-2': {
    short: 'De oído',
    title: 'Toca lo que escuchas',
    summary: 'Canta la melodía primero y búscala en las teclas.',
    mascot: '¡Tu oído es un superpoder! Escucha si la nota sube o baja.',
    tips: [
      'Canta la melodía en voz alta antes de tocar.',
      'Fíjate si las notas suben, bajan o se repiten.',
    ],
    sticker: { id: 'stk-u6-2', name: 'Caracola mágica', motif: 'shell', color: '#9792E3' },
  },
  'u6-3': {
    short: 'Cifrado',
    title: 'Lee letras de acordes',
    summary: 'Acompaña leyendo C, Am, F y G7.',
    mascot: '¡Ya entiendes las letras de acordes que usan los músicos!',
    tips: [
      'C = Do–Mi–Sol. Am = La–Do–Mi. F = Fa–La–Do. G7 = Sol–Si–Re–Fa.',
      'Mantén el ritmo cómodo y relajado.',
    ],
    quiz: [
      {
        question: '¿Qué notas forman el acorde Am?',
        options: ['La – Do♯ – Mi', 'La – Do – Mi', 'Sol – Si – Re'],
        explain: '¡Bien! Am son solo teclas blancas: La, Do y Mi.',
      },
    ],
    sticker: { id: 'stk-u6-3', name: 'Diamante azul', motif: 'diamond', color: '#0072B2' },
  },
  'u6-4': {
    short: 'Inventa',
    title: '¡Inventa tu propia melodía!',
    summary: 'Crea canciones usando las teclas Do, Re, Mi, Sol y La.',
    mascot: '¡Aquí no hay errores! Inventa melodías y deja pausas para que respiren.',
    tips: [
      'Con Do, Re, Mi, Sol y La casi todo suena precioso.',
      'Haz silencios cortitos entre tus ideas musicales.',
    ],
    sticker: { id: 'stk-u6-4', name: 'Cohete creativo', motif: 'rocket', color: '#009E73' },
  },
  'u6-5': {
    short: 'Practicar',
    title: 'Cómo practicar por pedacitos',
    summary: 'Parte las canciones difíciles en trozos chiquitos.',
    mascot: '¡Un ratito de 5 a 10 minutos cada día hace maravillas!',
    tips: [
      'Divide las canciones en trozos cortos de 2 compases.',
      'Empieza despacito y repite solo la parte que cuesta.',
      'Haz sesiones cortas de 5 a 10 minutos: calienta, practica y toca por gusto.',
    ],
    quiz: [
      {
        question: 'Si una parte de la canción cuesta trabajo, ¿qué ayuda más?',
        options: ['Volver siempre al principio', 'Practicar despacito solo ese trozo', 'Tocar más rápido'],
        explain: '¡Claro! Repetir despacito ese trozo lo hace fácil rapidísimo.',
      },
    ],
    sticker: { id: 'stk-u6-5', name: 'Corazón estrella', motif: 'heart', color: '#E69F00' },
  },
  'nivel-6-prueba': {
    short: 'Gran reto',
    title: '¡Gran Reto Final!',
    summary: 'Toca tu acompañamiento y una canción entera con las dos manos.',
    mascot: '¡Llegaste al final del camino! Estoy súper orgulloso de ti.',
    tips: [
      'Disfruta tu pieza final sin prisa y con manos relajadas.',
      '¡Celebra todos los stickers que ganaste en tu álbum!',
    ],
    sticker: { id: 'stk-n6-test', name: 'Corona final', motif: 'crown', color: '#F0E442' },
  },
}

/** Calcula los stickers ganados a partir del progreso ya guardado, sin claves extra. */
export function earnedStickerIds(scores: Record<string, unknown>): Set<string> {
  const earned = new Set<string>()
  for (const [lessonId, text] of Object.entries(KID_LESSONS)) {
    if (scores[lessonId]) earned.add(text.sticker.id)
  }
  return earned
}
