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
    await context.audioWorklet.addModule(`${import.meta.env.BASE_URL}capture-worklet.js`)

    const source = context.createMediaStreamSource(stream)
    const capture = new AudioWorkletNode(context, 'capture', { channelCount: 1, channelCountMode: 'explicit' })
    capture.port.onmessage = ({ data }) => onSamples(data.samples, data.frame)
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
