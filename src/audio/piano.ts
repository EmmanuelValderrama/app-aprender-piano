import { midiToFrequency } from '../input/notes'

// Sonido de piano sintetizado: sin archivos que descargar ni licencias.
let context: AudioContext | null = null
let output: AudioNode | null = null
const buffers = new Map<number, AudioBuffer>()
const sounding = new Map<number, { source: AudioBufferSourceNode; gain: GainNode }>()

/** Debe llamarse desde un toque del usuario. */
export function unlockAudio() {
  if (!context) {
    context = new AudioContext({ latencyHint: 'interactive' })
    const compressor = context.createDynamicsCompressor()
    compressor.connect(context.destination)
    output = compressor
  }
  if (context.state !== 'running') void context.resume().catch(() => {})
}

function noteBuffer(ctx: AudioContext, midi: number) {
  const cached = buffers.get(midi)
  if (cached) return cached
  const rate = ctx.sampleRate
  const seconds = midi < 60 ? 3 : 2.2
  const buffer = ctx.createBuffer(1, Math.round(rate * seconds), rate)
  const data = buffer.getChannelData(0)
  const f0 = midiToFrequency(midi)
  const brightness = midi < 60 ? 1.1 : 1.5
  for (let n = 1; n <= 12; n++) {
    const frequency = n * f0 * Math.sqrt(1 + 0.0004 * n * n)
    if (frequency > rate / 2.2) break
    // Oscilador recursivo amortiguado: y[i] = a·y[i-1] - b·y[i-2]
    const w = (2 * Math.PI * frequency) / rate
    const r = Math.exp(-(1.1 + 0.55 * n + (midi - 48) * 0.02) / rate)
    const a = 2 * r * Math.cos(w)
    const b = r * r
    const level = 0.3 / n ** brightness
    let y2 = 0
    let y1 = level * Math.sin(w)
    for (let i = 1; i < data.length; i++) {
      data[i] += y1
      const y = a * y1 - b * y2
      y2 = y1
      y1 = y
    }
  }
  const attack = Math.round(rate * 0.004)
  const tail = Math.round(rate * 0.2)
  for (let i = 0; i < attack; i++) data[i] *= i / attack
  for (let i = 0; i < tail; i++) data[data.length - 1 - i] *= i / tail
  buffers.set(midi, buffer)
  return buffer
}

export function prepare(midis: Iterable<number>) {
  if (context) for (const midi of new Set(midis)) noteBuffer(context, midi)
}

export function pianoOn(midi: number, seconds?: number) {
  if (!context || !output) return
  pianoOff(midi)
  const source = context.createBufferSource()
  const gain = context.createGain()
  source.buffer = noteBuffer(context, midi)
  source.connect(gain).connect(output)
  source.start()
  sounding.set(midi, { source, gain })
  if (seconds) release(source, gain, context.currentTime + seconds)
}

export function pianoOff(midi: number) {
  const voice = sounding.get(midi)
  if (!voice || !context) return
  sounding.delete(midi)
  release(voice.source, voice.gain, context.currentTime)
}

export function silence() {
  for (const midi of [...sounding.keys()]) pianoOff(midi)
}

function release(source: AudioBufferSourceNode, gain: GainNode, at: number) {
  gain.gain.setTargetAtTime(0, at, 0.07)
  source.stop(at + 0.5)
}

export function click(accent: boolean) {
  if (!context || !output) return
  const now = context.currentTime
  const oscillator = context.createOscillator()
  const gain = context.createGain()
  oscillator.frequency.value = accent ? 1760 : 1175
  gain.gain.setValueAtTime(0.18, now)
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05)
  oscillator.connect(gain).connect(output)
  oscillator.start(now)
  oscillator.stop(now + 0.06)
}
