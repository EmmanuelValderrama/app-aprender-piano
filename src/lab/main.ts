import { type Microphone, openMicrophone } from '../input/microphone'
import { type DetectedNote, type Frame, NoteDetector } from '../input/note-detector'
import { fullName, noteName, octave } from '../input/notes'
import { createKeyboard } from './keyboard'
import { GOAL, type Label, summarize, type Take } from './take'
import { encodeWav } from './wav'

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T

const PAUSE_MS = 900 // deja apagarse la nota anterior antes de pedir otra
// El reloj de la página va algo por detrás del audio. Sin este margen, al volver
// a analizar la grabación la nota quedaría fuera de su intervalo.
const LABEL_MARGIN = 0.3 // segundos; menor que PAUSE_MS

type Test = {
  queue: number[]
  labels: Label[]
  /** Nota pedida ahora mismo; null durante la pausa entre notas. */
  current: { midi: number; from: number } | null
  /** Detecciones durante las pausas: resonancias o notas fantasma. */
  extras: number
  recording: Float32Array[] | null
  recordingStart: number | null
  timer: number
}

let microphone: Microphone | null = null
let detector: NoteDetector | null = null
let test: Test | null = null
let wakeLock: WakeLockSentinel | null = null
let lastFrame: Frame | null = null
let downloads: string[] = []

const mark = createKeyboard($('keyboard'), GOAL.lowest, GOAL.highest)

function showError(message: string | null) {
  $('error').textContent = message
  $('error').hidden = !message
}

function describeError(error: unknown) {
  if (error instanceof DOMException) {
    if (error.name === 'NotAllowedError') {
      return 'No hay permiso para usar el micrófono. Actívalo en los ajustes del navegador para esta página y vuelve a intentarlo.'
    }
    if (error.name === 'NotFoundError') return 'No se encontró ningún micrófono en este dispositivo.'
    if (error.name === 'NotReadableError') return 'Otra app está usando el micrófono. Ciérrala y vuelve a intentarlo.'
  }
  return `No se pudo encender el micrófono. ${error instanceof Error ? error.message : ''}`
}

function createDetector() {
  if (!microphone) return
  detector = new NoteDetector({
    sampleRate: microphone.context.sampleRate,
    a4: $<HTMLInputElement>('a4').valueAsNumber,
    onNote: handleNote,
    onFrame: (frame) => (lastFrame = frame),
  })
}

async function start() {
  const button = $<HTMLButtonElement>('start')
  button.disabled = true
  showError(null)
  try {
    microphone = await openMicrophone(handleSamples, () => stop('El micrófono se desconectó.'))
  } catch (error) {
    showError(describeError(error))
    return
  } finally {
    button.disabled = false
  }
  const { context, settings } = microphone
  createDetector()
  context.addEventListener('statechange', handleStateChange)
  $('device').textContent = [
    `Navegador: ${navigator.userAgent}`,
    `Micrófono: ${context.sampleRate} Hz`,
    `Cancelación de eco: ${describeFilter(settings.echoCancellation)}`,
    `Reducción de ruido: ${describeFilter(settings.noiseSuppression)}`,
    `Volumen automático: ${describeFilter(settings.autoGainControl)}`,
  ].join('\n')
  $('intro').hidden = true
  $('results').hidden = true
  $('listening').hidden = false
  $('stop').hidden = false
  resetStage()
  void keepAwake()
  requestAnimationFrame(drawLevel)
}

const describeFilter = (value: unknown) =>
  value === undefined ? 'el navegador no informa' : value ? 'ACTIVA (puede deformar el piano)' : 'desactivada'

function stop(message: string | null = null) {
  if (!microphone) return
  if (test) finishTest()
  microphone.context.removeEventListener('statechange', handleStateChange)
  void microphone.stop()
  microphone = null
  detector = null
  void wakeLock?.release()
  wakeLock = null
  $('listening').hidden = true
  $('stop').hidden = true
  $('intro').hidden = false
  mark({})
  showError(message)
}

function handleStateChange() {
  if (microphone && microphone.context.state !== 'running') {
    stop('El audio se interrumpió. Enciende el micrófono para continuar.')
  }
}

async function keepAwake() {
  try {
    wakeLock = (await navigator.wakeLock?.request('screen')) ?? null
  } catch {
    // Sin Wake Lock la prueba funciona igual; solo puede apagarse la pantalla.
  }
}

function handleSamples(samples: Float32Array, frame: number) {
  if (test?.recording && microphone) {
    test.recordingStart ??= frame / microphone.context.sampleRate
    test.recording.push(samples)
  }
  detector?.process(samples, frame)
}

function drawLevel() {
  if (!microphone) return
  if (lastFrame) {
    const scale = (rms: number) => Math.max(0, Math.min(1, 1 + Math.log10(Math.max(rms, 1e-6)) / 4))
    $('level').style.transform = `scaleX(${scale(lastFrame.rms)})`
    $('gate').style.left = `${scale(lastFrame.gate) * 100}%`
  }
  requestAnimationFrame(drawLevel)
}

function showNote(midi: number | null) {
  $('note').textContent = midi === null ? '–' : noteName(midi)
  if (midi !== null) {
    const small = document.createElement('small')
    small.textContent = String(octave(midi))
    $('note').append(small)
  }
}

function setVerdict(text: string, kind = '') {
  $('verdict').textContent = text
  $('verdict').className = `verdict ${kind}`
}

function resetStage() {
  $('free').hidden = false
  $('testing').hidden = true
  $('prompt').textContent = 'Toca una nota'
  showNote(null)
  setVerdict('')
  mark({})
}

function handleNote(note: DetectedNote) {
  if (note.type === 'off') {
    if (!test) mark({})
    return
  }
  // Desde el ataque hasta que la página puede reaccionar. No incluye lo que
  // tarda el propio micrófono, que el navegador no permite medir.
  const latencyMs = Math.round((microphone!.context.currentTime - note.time) * 1000)
  $('confidence').textContent = `${Math.round(note.confidence * 100)} %`
  $('cents').textContent = `${note.cents > 0 ? '+' : ''}${note.cents} cents`
  $('latency').textContent = `${latencyMs} ms`

  if (!test) {
    showNote(note.midi)
    mark({ sounding: note.midi })
  } else if (test.current) {
    answer(note.midi, latencyMs, note.cents)
  } else {
    test.extras++
  }
}

// --- Prueba guiada ---

function shuffle(values: number[]) {
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[values[i], values[j]] = [values[j], values[i]]
  }
  return values
}

function startTest() {
  const notes = Array.from({ length: GOAL.highest - GOAL.lowest + 1 }, (_, i) => GOAL.lowest + i)
  test = {
    queue: shuffle(notes),
    labels: [],
    current: null,
    extras: 0,
    recording: $<HTMLInputElement>('record').checked ? [] : null,
    recordingStart: null,
    timer: 0,
  }
  $('results').hidden = true
  $('free').hidden = true
  $('testing').hidden = false
  $('prompt').textContent = 'Prepárate'
  showNote(null)
  setVerdict('')
  mark({})
  updateTestControls()
  scheduleNext()
}

function scheduleNext() {
  test!.timer = window.setTimeout(askNext, PAUSE_MS)
}

function askNext() {
  if (!test || !microphone) return
  const midi = test.queue.shift()
  if (midi === undefined) return finishTest()
  test.current = { midi, from: microphone.context.currentTime }
  $('prompt').textContent = 'Toca y suelta'
  showNote(midi)
  setVerdict('')
  mark({ target: midi })
  updateTestControls()
}

function answer(detected: number | null, latencyMs: number | null, cents: number | null) {
  const { midi, from } = test!.current!
  test!.current = null
  test!.labels.push({ midi, from, to: microphone!.context.currentTime + LABEL_MARGIN, detected, latencyMs, cents })
  if (detected === midi) {
    setVerdict('✓ Correcta', 'good')
    mark({ sounding: midi })
  } else {
    setVerdict(detected === null ? '✕ No detectada' : `✕ Se oyó ${fullName(detected)}`, 'bad')
    mark({ target: midi, wrong: detected })
  }
  updateTestControls()
  scheduleNext()
}

/** El fallo fue de quien toca, no del detector: se repite la nota. */
function undo() {
  if (!test) return
  const label = test.labels.pop()
  if (!label) return
  clearTimeout(test.timer)
  if (test.current) test.queue.unshift(test.current.midi)
  test.current = null
  test.queue.unshift(label.midi)
  $('prompt').textContent = 'La repetimos'
  setVerdict('')
  mark({})
  updateTestControls()
  scheduleNext()
}

function updateTestControls() {
  const { labels, queue, current } = test!
  const total = labels.length + queue.length + (current ? 1 : 0)
  $('progress').textContent = `${labels.length} de ${total}`
  $<HTMLButtonElement>('undo').disabled = labels.length === 0
  $<HTMLButtonElement>('missed').disabled = current === null
}

function finishTest() {
  const finished = test!
  clearTimeout(finished.timer)
  test = null
  resetStage()
  if (finished.labels.length > 0) showResults(finished)
}

function showResults({ labels, extras, recording, recordingStart }: Test) {
  const result = summarize(labels)
  const complete = labels.length === GOAL.highest - GOAL.lowest + 1
  const percent = Math.floor(result.accuracy * 100)
  const lines = [
    `Acertó ${result.hits} de ${result.total} notas (${percent} %). La meta es ${GOAL.accuracy * 100} %.`,
    result.latencyMs === null
      ? 'No hay datos de latencia.'
      : `Latencia típica: ${Math.round(result.latencyMs)} ms. La meta es menos de ${GOAL.latencyMs} ms.`,
  ]
  if (result.cents !== null && Math.abs(result.cents) >= 15) {
    const a4 = $<HTMLInputElement>('a4').valueAsNumber * 2 ** (result.cents / 1200)
    lines.push(`El piano está desafinado ${Math.round(result.cents)} cents. Prueba con La = ${Math.round(a4)} Hz.`)
  }
  if (extras > 0) lines.push(`Detecciones de más entre notas: ${extras}.`)
  const misses = labels.filter((label) => label.detected !== label.midi)
  if (misses.length > 0) {
    const list = misses.map(
      ({ midi, detected }) => `${fullName(midi)} (${detected === null ? 'no detectada' : `se oyó ${fullName(detected)}`})`,
    )
    lines.push(`Fallos: ${list.join(', ')}.`)
  }

  const section = $('results')
  const title = document.createElement('h2')
  title.textContent = !complete ? 'Prueba incompleta' : result.passed ? '✓ Cumple la meta' : 'Todavía no cumple la meta'
  section.replaceChildren(
    title,
    ...lines.map((line) => Object.assign(document.createElement('p'), { textContent: line })),
  )
  if (recording && recordingStart !== null) section.append(createDownloads(recording, recordingStart, labels))
  section.hidden = false
  section.scrollIntoView({ block: 'nearest' })
}

function createDownloads(recording: Float32Array[], startTime: number, labels: Label[]) {
  downloads.forEach((url) => URL.revokeObjectURL(url))
  const sampleRate = microphone!.context.sampleRate
  const take: Take = {
    device: navigator.userAgent,
    sampleRate,
    a4: $<HTMLInputElement>('a4').valueAsNumber,
    labels: labels.map((label) => ({ ...label, from: label.from - startTime, to: label.to - startTime })),
  }
  const name = `piano-${new Date().toISOString().slice(0, 19).replaceAll(':', '-')}`
  const files: [string, string, Blob][] = [
    ['Descargar audio', `${name}.wav`, new Blob([encodeWav(recording, sampleRate)], { type: 'audio/wav' })],
    ['Descargar notas', `${name}.json`, new Blob([JSON.stringify(take, null, 2)], { type: 'application/json' })],
  ]
  const container = document.createElement('div')
  container.className = 'controls'
  downloads = files.map(([label, filename, blob]) => {
    const url = URL.createObjectURL(blob)
    container.append(
      Object.assign(document.createElement('a'), { className: 'button', href: url, download: filename, textContent: label }),
    )
    return url
  })
  return container
}

$('start').addEventListener('click', start)
$('stop').addEventListener('click', () => stop())
$('begin').addEventListener('click', startTest)
$('undo').addEventListener('click', undo)
$('missed').addEventListener('click', () => test?.current && answer(null, null, null))
$('finish').addEventListener('click', finishTest)
$('a4').addEventListener('change', () => {
  const input = $<HTMLInputElement>('a4')
  if (!input.checkValidity() || Number.isNaN(input.valueAsNumber)) input.value = '440'
  createDetector()
})
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && microphone) void keepAwake()
})
