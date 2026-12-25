import workletCode from './capture-worklet.js?raw'

export type Microphone = {
  context: AudioContext
  settings: MediaTrackSettings
  stop: () => Promise<void>
}

/** Debe llamarse desde un toque del usuario: iOS no arranca el audio sin él. */
export async function openMicrophone(
  onSamples: (samples: Float32Array, frame: number) => void,
  onEnded: () => void,
): Promise<Microphone> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Este navegador no da acceso al micrófono. Abre la página con https://')
  }
  const context = new AudioContext({ latencyHint: 'interactive' })
  let stream: MediaStream | undefined
  try {
    const resumed = context.resume()
    // Estos filtros están pensados para voz y deforman el piano.
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    })
    await resumed

    const source = context.createMediaStreamSource(stream)
    const capture = await createCapture(context, onSamples)
    // La salida es silencio; conectarla hace que el navegador procese el nodo.
    source.connect(capture).connect(context.destination)
  } catch (error) {
    stream?.getTracks().forEach((track) => track.stop())
    await context.close()
    throw error
  }

  const [track] = stream.getAudioTracks()
  track.addEventListener('ended', onEnded)
  return {
    context,
    settings: track.getSettings(),
    stop: async () => {
      track.removeEventListener('ended', onEnded)
      track.stop()
      await context.close()
    },
  }
}

/** Prefiere AudioWorklet; donde la página no puede cargarlo usa el nodo antiguo. */
async function createCapture(
  context: AudioContext,
  onSamples: (samples: Float32Array, frame: number) => void,
): Promise<AudioNode> {
  const url = URL.createObjectURL(new Blob([workletCode], { type: 'text/javascript' }))
  try {
    await context.audioWorklet.addModule(url)
    const node = new AudioWorkletNode(context, 'capture', { channelCount: 1, channelCountMode: 'explicit' })
    node.port.onmessage = ({ data }) => onSamples(data.samples, data.frame)
    return node
  } catch {
    const node = context.createScriptProcessor(512, 1, 1)
    let frame: number | null = null
    node.onaudioprocess = ({ inputBuffer }) => {
      const samples = inputBuffer.getChannelData(0).slice()
      frame ??= Math.round(context.currentTime * context.sampleRate) - samples.length
      onSamples(samples, frame)
      frame += samples.length
    }
    return node
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function describeMicrophoneError(error: unknown) {
  if (error instanceof DOMException) {
    if (error.name === 'NotAllowedError') {
      return 'No hay permiso para usar el micrófono. Si acabas de darlo, inténtalo otra vez. Si no, actívalo en los ajustes del navegador para esta página.'
    }
    if (error.name === 'NotFoundError') return 'No se encontró ningún micrófono en este dispositivo.'
    if (error.name === 'NotReadableError') return 'Otra app está usando el micrófono. Ciérrala y vuelve a intentarlo.'
  }
  return `No se pudo encender el micrófono. ${error instanceof Error ? error.message : ''}`
}
