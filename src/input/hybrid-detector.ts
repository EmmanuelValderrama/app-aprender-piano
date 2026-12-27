import { PitchListener } from '@pianomg/mic-input'
import { type DetectedNote, type Frame, NoteDetector } from './note-detector'

/**
 * Valores seleccionados tras probar confirm y onsetThreshold sobre acordes
 * con inarmonicidad, ataque escalonado, golpes y ruido ambiente:
 * `confirm: true` (0.1 s) eliminó falsas por armónicos y golpes sin perder
 * notas; `onsetThreshold: 1.4` añade margen frente a ruido sin omitir acordes suaves.
 */
export const HYBRID_POLY_OPTIONS = {
  confirm: true,
  onsetThreshold: 1.4,
  maxNotes: 4,
} as const

export type HybridMode = 'single' | 'poly'

type Options = {
  sampleRate: number
  a4?: number
  onNote: (note: DetectedNote) => void
  onFrame?: (frame: Frame) => void
}

export type ExpectOptions = {
  /** Total de notas simultáneas en el paso actual (evita cambiar a pitchy a mitad de un acorde). */
  stepSize?: number
  /** True al iniciar o avanzar a un paso nuevo; limpia repeticiones del paso anterior. */
  resetStep?: boolean
}

const SWITCH_COOLDOWN_SECONDS = 0.25
const WRONG_NOTE_HOLD_SECONDS = 0.1

/**
 * Detector híbrido para micrófono:
 * - Paso de 1 nota: usa `NoteDetector` (pitchy), 100 % exacto en notas sueltas sin falsas.
 * - Paso de 2+ notas simultáneas: usa `PitchListener` (`@pianomg/mic-input`).
 *
 * Ambos reciben siempre las mismas muestras y comparten el reloj de audio real.
 */
export class HybridDetector {
  private readonly sampleRate: number
  private readonly a4Scale: number
  private readonly onNote: Options['onNote']
  private readonly single: NoteDetector
  private readonly poly: PitchListener

  private mode: HybridMode = 'single'
  private lastAudioTime = 0
  private lastSwitchTime = -Infinity
  private recentEmit = new Map<number, number>()
  private emittedInPolyStep = new Set<number>()
  private acceptedInStep = new Set<number>()
  private expectedSet = new Set<number>()
  private pendingWrong: { note: DetectedNote; flushAt: number } | null = null

  constructor({ sampleRate, a4 = 440, onNote, onFrame }: Options) {
    this.sampleRate = sampleRate
    this.a4Scale = a4 / 440
    this.onNote = onNote

    this.single = new NoteDetector({
      sampleRate,
      a4,
      onFrame,
      onNote: (note) => this.handleSingle(note),
    })

    // @pianomg/mic-input asume La = 440 Hz; escalar la frecuencia de muestreo
    // adapta todas las frecuencias detectadas a la afinación calibrada `a4`.
    this.poly = new PitchListener({
      sampleRate: sampleRate / this.a4Scale,
      confirm: HYBRID_POLY_OPTIONS.confirm,
      onsetThreshold: HYBRID_POLY_OPTIONS.onsetThreshold,
      maxNotes: HYBRID_POLY_OPTIONS.maxNotes,
    })
  }

  get activeMode(): HybridMode {
    return this.mode
  }

  /** Actualiza las notas esperadas del paso actual y elige el detector adecuado. */
  setExpected(midis: Iterable<number>, options: ExpectOptions = {}) {
    const list = [...new Set(midis)]
    const stepSize = options.stepSize ?? list.length
    const nextMode: HybridMode = stepSize >= 2 ? 'poly' : 'single'

    if (options.resetStep) {
      this.emittedInPolyStep.clear()
      this.acceptedInStep.clear()
      this.pendingWrong = null
    }

    this.expectedSet = new Set(list)
    this.poly.expect(list)

    if (nextMode !== this.mode) {
      this.mode = nextMode
      this.lastSwitchTime = this.lastAudioTime
      this.pendingWrong = null
    }
  }

  /** Marca una nota como ya acertada en el paso actual para ignorar ecos posteriores. */
  markAccepted(midi: number) {
    this.acceptedInStep.add(midi)
  }

  /** Alimenta ambos detectores con el mismo bloque de muestras y posición en el reloj de audio. */
  process(samples: Float32Array, frame: number) {
    const blockStartTime = frame / this.sampleRate
    this.lastAudioTime = (frame + samples.length) / this.sampleRate

    // 1. Alimentar siempre el detector monofónico (mantiene ruido base y volumen).
    this.single.process(samples, frame)

    // 2. Alimentar siempre el detector polifónico (mantiene el espectro previo de resonancia).
    const scaledTime = blockStartTime * this.a4Scale
    const found = this.poly.push(samples, scaledTime)

    if (this.mode === 'poly') {
      for (const note of found) {
        const time = note.time / this.a4Scale
        if (this.shouldSuppress(note.midi, time)) continue
        if (this.emittedInPolyStep.has(note.midi) || this.acceptedInStep.has(note.midi)) continue
        this.emittedInPolyStep.add(note.midi)
        this.recentEmit.set(note.midi, this.lastAudioTime)
        this.onNote({
          type: 'on',
          midi: note.midi,
          time,
          detectedAt: this.lastAudioTime,
          velocity: note.velocity,
          confidence: note.confidence,
          cents: 0,
          source: 'mic',
        })
      }
      return
    }

    // En modo single con notas solapadas o pedal, pitchy puede oír un subarmónico
    // fantasma (p. ej. Do2 al sonar Do4+Mi4). Si PitchListener confirma la nota
    // esperada restando la resonancia previa, la usamos y descartamos el fallo.
    if (this.expectedSet.size > 0 && found.length > 0) {
      for (const note of found) {
        if (!this.expectedSet.has(note.midi)) continue
        const time = note.time / this.a4Scale
        if (this.shouldSuppress(note.midi, time)) continue
        this.pendingWrong = null
        this.recentEmit.set(note.midi, this.lastAudioTime)
        this.onNote({
          type: 'on',
          midi: note.midi,
          time,
          detectedAt: this.lastAudioTime,
          velocity: note.velocity,
          confidence: note.confidence,
          cents: 0,
          source: 'mic',
        })
      }
    }

    if (this.pendingWrong && this.lastAudioTime >= this.pendingWrong.flushAt) {
      const pending = this.pendingWrong.note
      this.pendingWrong = null
      this.recentEmit.set(pending.midi, this.lastAudioTime)
      this.onNote(pending)
    }
  }

  private handleSingle(note: DetectedNote) {
    if (this.mode !== 'single') return
    if (note.type === 'on') {
      if (this.shouldSuppress(note.midi, note.time)) return
      if (this.expectedSet.size > 0 && !this.expectedSet.has(note.midi)) {
        this.pendingWrong = { note, flushAt: this.lastAudioTime + WRONG_NOTE_HOLD_SECONDS }
        return
      }
      this.pendingWrong = null
      this.recentEmit.set(note.midi, this.lastAudioTime)
    }
    this.onNote(note)
  }

  private shouldSuppress(midi: number, attackTime: number): boolean {
    // Una nota cuyo ataque ocurrió antes del cambio de detector pertenece al paso previo.
    if (attackTime < this.lastSwitchTime - 0.02) return true
    const last = this.recentEmit.get(midi)
    if (last !== undefined && this.lastAudioTime - last < SWITCH_COOLDOWN_SECONDS) return true
    return false
  }
}
