export type NoteEvent = {
  type: 'on' | 'off'
  midi: number // 60 = Do central
  time: number // segundos; el detector usa el reloj de audio e input.ts lo pasa al de la página
  velocity?: number // 0..1
  confidence: number // 0..1; MIDI y pantalla siempre 1
  source: 'mic' | 'midi' | 'screen'
}
