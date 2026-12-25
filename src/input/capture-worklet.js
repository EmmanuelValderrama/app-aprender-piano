// Agrupa el audio del micrófono y lo envía a la página. Es JavaScript simple
// porque los AudioWorklet se cargan aparte del resto de la app.
const CHUNK = 512

class CaptureProcessor extends AudioWorkletProcessor {
  buffer = new Float32Array(CHUNK)
  length = 0

  process(inputs) {
    const channel = inputs[0][0]
    if (!channel) return true
    for (let i = 0; i < channel.length; i++) {
      this.buffer[this.length++] = channel[i]
      if (this.length === CHUNK) {
        const frame = currentFrame + i + 1 - CHUNK
        this.port.postMessage({ samples: this.buffer, frame }, [this.buffer.buffer])
        this.buffer = new Float32Array(CHUNK)
        this.length = 0
      }
    }
    return true
  }
}

registerProcessor('capture', CaptureProcessor)
