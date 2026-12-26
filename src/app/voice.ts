/** Lector en español usando speechSynthesis del navegador. Nunca habla sin permiso directo del usuario. */

const listeners = new Set<() => void>()
let listeningAttached = false
let speaking = false
let blockedByMic = false

function synth(): SpeechSynthesis | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    return null
  }
  return window.speechSynthesis
}

function pickSpanishVoice(): SpeechSynthesisVoice | null {
  const api = synth()
  if (!api) return null
  const voices = api.getVoices()
  if (!voices.length) return null
  return (
    voices.find((v) => /^es(-|$)/i.test(v.lang) && v.localService) ??
    voices.find((v) => /^es(-|$)/i.test(v.lang)) ??
    null
  )
}

function ensureVoicesListener() {
  const api = synth()
  if (!api || listeningAttached) return
  listeningAttached = true
  api.addEventListener?.('voiceschanged', () => {
    for (const cb of listeners) cb()
  })
}

export function onVoicesChange(cb: () => void): () => void {
  ensureVoicesListener()
  listeners.add(cb)
  return () => listeners.delete(cb)
}

/** Solo devuelve true cuando el navegador ofrece al menos una voz en español. */
export function hasSpanishVoice(): boolean {
  ensureVoicesListener()
  return pickSpanishVoice() !== null
}

export function isSpeaking(): boolean {
  return speaking
}

export function setMicActiveForVoice(active: boolean) {
  blockedByMic = active
  if (active) stopSpeech()
}

export function stopSpeech() {
  const api = synth()
  speaking = false
  if (api) {
    try {
      api.cancel()
    } catch {
      // Ignora errores de cancelación en navegadores con soporte parcial.
    }
  }
  for (const cb of listeners) cb()
}

export function speakSpanish(text: string): boolean {
  if (blockedByMic) return false
  const api = synth()
  const voice = pickSpanishVoice()
  if (!api || !voice) return false
  stopSpeech()
  const clean = text.replace(/\s+/g, ' ').trim()
  if (!clean) return false
  const utterance = new SpeechSynthesisUtterance(clean)
  utterance.voice = voice
  utterance.lang = voice.lang || 'es-ES'
  utterance.rate = 0.94
  utterance.pitch = 1.06
  speaking = true
  utterance.onend = () => {
    speaking = false
    for (const cb of listeners) cb()
  }
  utterance.onerror = () => {
    speaking = false
    for (const cb of listeners) cb()
  }
  try {
    api.speak(utterance)
    for (const cb of listeners) cb()
    return true
  } catch {
    speaking = false
    return false
  }
}
