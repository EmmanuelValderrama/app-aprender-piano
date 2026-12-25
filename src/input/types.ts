export type NoteEvent = {
  type: 'on' | 'off'
  midi: number // 60 = Do central
  time: number // segundos, en el reloj de AudioContext
  velocity?: number // 0..1
  confidence: number // 0..1; MIDI y pantalla siempre 1
  source: 'mic' | 'midi' | 'screen'
}
