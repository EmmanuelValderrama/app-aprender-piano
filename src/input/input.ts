import { type ExpectOptions, HybridDetector } from './hybrid-detector'
import { describeMicrophoneError, type Microphone, openMicrophone } from './microphone'
import type { DetectedNote } from './note-detector'
import type { NoteEvent } from './types'

export type Source = NoteEvent['source']
export type LiveInput = {
  source: Source
  /** Volumen actual del micrófono, 0..1. */
  level: () => number
  /** Actualiza las notas esperadas (solo relevante para el micrófono híbrido). */
  expect?: (midis: Iterable<number>, options?: ExpectOptions) => void
  /** Marca una nota como acertada en el paso actual para evitar repeticiones. */
  markAccepted?: (midi: number) => void
  /** Filtros de voz que el navegador dejó activos en el micrófono. */
  micWarnings?: string[]
  close: () => void
}

function activeMicFilters(s: MediaTrackSettings): string[] {
  const active: string[] = []
  if (s.echoCancellation) active.push('cancelación de eco')
  if (s.noiseSuppression) active.push('reducción de ruido')
  if (s.autoGainControl) active.push('volumen automático')
  return active
}

/** Segundos en el reloj de la página, común a todas las fuentes. */
export const now = () => performance.now() / 1000

/** Abre una fuente. Si falla lanza un Error con un mensaje para mostrar. */
export async function openInput(
  source: Source,
  a4: number,
  onNote: (note: NoteEvent & { cents?: number }) => void,
  onLost: (message: string) => void,
): Promise<LiveInput> {
  if (source === 'mic') return openMic(a4, onNote, onLost)
  if (source === 'midi') return openMidi(onNote, onLost)
  return { source, level: () => 0, close: () => {} }
}

async function openMic(
  a4: number,
  onNote: (note: DetectedNote) => void,
  onLost: (message: string) => void,
): Promise<LiveInput> {
  let detector: HybridDetector | null = null
  let level = 0
  let microphone: Microphone
  try {
    microphone = await openMicrophone(
      (samples, frame) => detector?.process(samples, frame),
      () => onLost('El micrófono se desconectó.'),
    )
  } catch (error) {
    throw new Error(describeMicrophoneError(error))
  }
  const { context } = microphone
  detector = new HybridDetector({
    sampleRate: context.sampleRate,
    a4,
    onNote: (note) => onNote({ ...note, time: now() - Math.max(0, context.currentTime - note.time) }),
    onFrame: ({ rms }) => (level = Math.max(0, Math.min(1, 1 + Math.log10(Math.max(rms, 1e-6)) / 4))),
  })
  const watch = () => {
    if (context.state !== 'running') onLost('El audio se interrumpió.')
  }
  context.addEventListener('statechange', watch)
  return {
    source: 'mic',
    level: () => level,
    expect: (midis, options) => detector?.setExpected(midis, options),
    markAccepted: (midi) => detector?.markAccepted(midi),
    micWarnings: activeMicFilters(microphone.settings),
    close: () => {
      context.removeEventListener('statechange', watch)
      void microphone.stop()
    },
  }
}

export const midiSupported = () => 'requestMIDIAccess' in navigator

async function openMidi(onNote: (note: NoteEvent) => void, onLost: (message: string) => void): Promise<LiveInput> {
  if (!midiSupported()) {
    throw new Error('Este navegador no admite teclados MIDI. Prueba con Chrome o Edge, o usa el micrófono.')
  }
  let access: MIDIAccess
  try {
    access = await navigator.requestMIDIAccess()
  } catch {
    throw new Error('No hay permiso para usar teclados MIDI en esta página. Puedes usar el micrófono.')
  }
  const connected = () => [...access.inputs.values()].filter((port) => port.state === 'connected')
  if (!connected().length) {
    throw new Error('No se encontró ningún teclado MIDI. Conéctalo, enciéndelo y vuelve a intentarlo.')
  }
  const listen = () => {
    for (const port of connected()) {
      port.onmidimessage = ({ data }) => {
        if (!data || data.length < 3) return
        const command = data[0] & 0xf0
        if (command !== 0x90 && command !== 0x80) return
        const on = command === 0x90 && data[2] > 0
        onNote({
          type: on ? 'on' : 'off',
          midi: data[1],
          time: now(),
          velocity: data[2] / 127,
          confidence: 1,
          source: 'midi',
        })
      }
    }
  }
  listen()
  access.onstatechange = () => {
    if (connected().length) listen()
    else onLost('El teclado MIDI se desconectó.')
  }
  return {
    source: 'midi',
    level: () => 0,
    close: () => {
      access.onstatechange = null
      for (const port of access.inputs.values()) port.onmidimessage = null
    },
  }
}
