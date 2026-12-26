import type { SongNote } from '../engine/song'
import { label, type Naming } from '../input/notes'
import { type KeyRect, keyRange, keyRects } from './keys'

export type NoteState = 'played' | 'missed' | undefined
export type Scene = {
  notes: readonly SongNote[]
  /** Pulso que está ahora en la línea de tocar. */
  beat: number
  beatsPerBar: number
  target: ReadonlySet<number>
  pressed: ReadonlyMap<number, 'ok' | 'wrong' | 'plain'>
  stateOf: (note: SongNote) => NoteState
  naming: Naming
  showKeyboard: boolean
  hints: ReadonlyMap<number, string>
  pulse: number
  /** Modo niño: piano real blanco/negro, dos colores por mano (lila D / verde I) y ✓ en aciertos. */
  kidMode?: boolean
}

const COLORS = ['stage', 'lane', 'line', 'ink', 'soft', 'right', 'right-ink', 'left', 'left-ink', 'ok', 'ok-ink', 'wrong', 'white', 'black', 'edge'] as const
type Palette = Record<(typeof COLORS)[number], string>

/** Dibuja las notas que caen y el teclado, y convierte toques en teclas. */
export class Stage {
  private readonly ctx: CanvasRenderingContext2D
  private readonly resize = new ResizeObserver(() => this.measure())
  private readonly theme = new MutationObserver(() => this.readPalette())
  private readonly scheme = matchMedia('(prefers-color-scheme: dark)')
  private readonly onScheme = () => this.readPalette()
  private palette!: Palette
  private low = 60
  private high = 72
  private midis: number[] = [60]
  private width = 0
  private height = 0
  private keysTop = 0
  private rects: KeyRect[] = []

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly onRangeChange?: (range: [number, number]) => void,
  ) {
    this.ctx = canvas.getContext('2d')!
    this.resize.observe(canvas)
    this.theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    this.scheme.addEventListener('change', this.onScheme)
    this.readPalette()
    this.measure()
  }

  get range(): [number, number] {
    return [this.low, this.high]
  }

  destroy() {
    this.resize.disconnect()
    this.theme.disconnect()
    this.scheme.removeEventListener('change', this.onScheme)
  }

  setNotes(notes: readonly SongNote[]) {
    this.midis = notes.map((n) => n.midi)
    this.measure()
  }

  private readPalette() {
    // El canvas necesita colores ya resueltos, no variables ni light-dark().
    const probe = document.createElement('i')
    document.body.append(probe)
    this.palette = Object.fromEntries(
      COLORS.map((name) => {
        probe.style.color = `var(--${name})`
        return [name, getComputedStyle(probe).color]
      }),
    ) as Palette
    probe.remove()
  }

  private measure() {
    const { clientWidth, clientHeight } = this.canvas
    const ratio = Math.min(devicePixelRatio || 1, 2)
    this.width = clientWidth
    this.height = clientHeight
    this.canvas.width = Math.round(clientWidth * ratio)
    this.canvas.height = Math.round(clientHeight * ratio)
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    // En pantallas anchas se añaden teclas para que no queden desproporcionadas.
    ;[this.low, this.high] = keyRange(this.midis, Math.max(8, Math.min(22, Math.round(clientWidth / 82))))
    this.rects = keyRects(this.low, this.high, clientWidth)
    this.onRangeChange?.([this.low, this.high])
  }

  /** Tecla bajo un punto del canvas, o null si está en la zona de notas. */
  keyAt(x: number, y: number): number | null {
    if (y < this.keysTop) return null
    const inside = (k: KeyRect) => x >= k.x && x < k.x + k.width
    const black = y < this.keysTop + (this.height - this.keysTop) * 0.62
    return (black && this.rects.find((k) => k.black && inside(k)))
      ? this.rects.find((k) => k.black && inside(k))!.midi
      : (this.rects.find((k) => !k.black && inside(k))?.midi ?? null)
  }

  draw(scene: Scene) {
    const { ctx, width: W, height: H, palette: c } = this
    if (!W || !H) return
    const keysHeight = scene.showKeyboard ? Math.max(96, Math.min(H * 0.36, 230)) : 0
    const top = (this.keysTop = H - keysHeight)
    const hit = scene.showKeyboard ? top - 8 : H - 40
    const perBeat = Math.max(44, Math.min(hit / 4.5, 110))

    ctx.fillStyle = c.stage
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = c.lane
    for (const key of this.rects) if (key.black) ctx.fillRect(key.x, 0, key.width, hit)

    ctx.strokeStyle = c.line
    ctx.fillStyle = c.line
    for (let b = Math.ceil(scene.beat); scene.beat + hit / perBeat > b; b++) {
      if (b < 0) continue
      const y = hit - (b - scene.beat) * perBeat
      ctx.lineWidth = b % scene.beatsPerBar === 0 ? 2 : 0.75
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(W, y)
      ctx.stroke()
    }

    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 0, W, hit + (scene.showKeyboard ? 4 : 40))
    ctx.clip()
    for (const note of scene.notes) this.drawNote(note, scene, hit, perBeat)
    ctx.restore()

    ctx.fillStyle = c.ink
    ctx.fillRect(0, hit, W, 3 + scene.pulse * 5)
    if (scene.showKeyboard) this.drawKeys(scene, top, keysHeight)
  }

  private drawNote(note: SongNote, scene: Scene, hit: number, perBeat: number) {
    const { ctx, palette: c } = this
    const key = this.rects[note.midi - this.low]
    if (!key) return
    const bottom = hit - (note.beat - scene.beat) * perBeat
    const height = note.duration * perBeat - 4
    if (bottom < 0 || bottom - height > this.height) return
    const state = scene.stateOf(note)
    const kid = Boolean(scene.kidMode)
    const width = Math.min(key.width - 4, 76)
    const wide = key.black ? Math.max(width, 30) : width
    const x = key.x + key.width / 2 - wide / 2
    const y = bottom - height
    const isLeft = note.hand === 'L'
    const handFill = isLeft ? c.ok : c.right
    ctx.globalAlpha = state ? 0.35 : 1
    ctx.beginPath()
    // La mano se distingue por forma (rectángulo = D, redondeada = I) y en Modo niño también por letra.
    ctx.roundRect(x, y, wide, height, note.hand === 'R' ? 5 : Math.min(wide, height) / 2)
    ctx.fillStyle = state === 'played' ? c.ok : kid ? handFill : note.hand === 'R' ? c.right : c.left
    ctx.fill()
    if (!state && scene.target.has(note.midi) && note.beat - scene.beat < 0.6) {
      ctx.lineWidth = 3.5
      ctx.strokeStyle = c.ink
      ctx.stroke()
    } else if (kid && !state) {
      ctx.lineWidth = 2
      ctx.strokeStyle = c.black
      ctx.stroke()
    }
    ctx.fillStyle = state === 'played' ? c['ok-ink'] : kid ? c.black : note.hand === 'R' ? c['right-ink'] : c['left-ink']
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const middle = x + wide / 2
    const size = Math.max(13, Math.min(wide * 0.42, 24))
    const name =
      state === 'missed'
        ? kid
          ? '·'
          : '✕'
        : state === 'played' && kid
          ? '✓'
          : label(note.midi, scene.naming, note.flat)
    ctx.font = `800 ${size}px Lexend, sans-serif`
    if (state === 'played' && kid && height > size * 2.2) {
      ctx.fillText(label(note.midi, scene.naming, note.flat), middle, bottom - 6 - size * 1.4)
      ctx.font = `800 ${Math.max(12, size * 0.72)}px Lexend, sans-serif`
      ctx.fillText('✓', middle, bottom - 6 - size * 0.45)
    } else if (note.finger && height > size * 2.6) {
      ctx.fillText(name, middle, bottom - 6 - size * 1.75)
      ctx.font = `600 ${Math.max(12, size * 0.68)}px Lexend, sans-serif`
      ctx.fillText(kid ? `${note.finger}·${isLeft ? 'I' : 'D'}` : String(note.finger), middle, bottom - 6 - size * 0.6)
    } else if (kid && height > size * 2.2) {
      ctx.fillText(name, middle, bottom - 6 - size * 1.4)
      ctx.font = `800 ${Math.max(11, size * 0.56)}px Lexend, sans-serif`
      ctx.fillText(isLeft ? 'I' : 'D', middle, bottom - 6 - size * 0.45)
    } else {
      ctx.fillText(name, middle, bottom - Math.min(height / 2, size) - 2)
    }
    ctx.globalAlpha = 1
  }

  private drawKeys(scene: Scene, top: number, height: number) {
    const { ctx, palette: c } = this
    const kid = Boolean(scene.kidMode)
    ctx.fillStyle = c.black
    ctx.fillRect(0, top, this.width, height)
    for (const layer of [false, true]) {
      for (const key of this.rects) {
        if (key.black !== layer) continue
        const h = key.black ? height * 0.62 : height - 2
        const pressed = scene.pressed.get(key.midi)
        const target = scene.target.has(key.midi)
        const activeNote = scene.notes.find((n) => n.midi === key.midi && !scene.stateOf(n))
        const isLeft = activeNote?.hand === 'L'
        const targetFill = isLeft ? c.ok : c.right
        ctx.beginPath()
        ctx.roundRect(key.x + (key.black ? 0 : 1), top, key.width - (key.black ? 0 : 2), h, [0, 0, 6, 6])
        const wrongFill = kid ? c.left : c.wrong
        ctx.fillStyle =
          pressed === 'ok'
            ? c.ok
            : pressed === 'wrong'
              ? wrongFill
              : pressed
                ? c.edge
                : kid && target
                  ? targetFill
                  : key.black
                    ? c.black
                    : c.white
        ctx.fill()
        if (key.black && !pressed && !(kid && target)) {
          ctx.fillStyle = 'rgba(251,249,255,.16)'
          ctx.fillRect(key.x + 3, top, 2, h - 9)
        } else if (!key.black && !pressed && !(kid && target)) {
          ctx.fillStyle = c.edge
          ctx.fillRect(key.x + 1, top + h - 7, key.width - 2, 4)
        }
        const middle = key.x + key.width / 2
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        if (pressed === 'ok' || pressed === 'wrong') {
          ctx.fillStyle = pressed === 'ok' ? c['ok-ink'] : c.white
          ctx.font = `800 ${Math.min(26, key.width * 0.55)}px Lexend, sans-serif`
          ctx.fillText(pressed === 'ok' ? '✓' : kid ? '↺' : '✕', middle, top + h * 0.45)
        } else if (target) {
          const radius = Math.min(key.width * 0.34, h * 0.12, 16)
          const cy = top + (key.black ? h * 0.66 : Math.min(h * 0.68, h - 34 - radius))
          ctx.beginPath()
          if (kid) {
            ctx.roundRect(middle - radius, cy - radius, radius * 2, radius * 2, isLeft ? radius : 5)
            ctx.fillStyle = targetFill
            ctx.fill()
            ctx.lineWidth = 2.4
            ctx.strokeStyle = c.black
            ctx.stroke()
            ctx.fillStyle = c.black
            ctx.font = `800 ${Math.max(10, radius * 0.9)}px Lexend, sans-serif`
            ctx.fillText(isLeft ? 'I' : 'D', middle, cy + 0.5)
          } else {
            ctx.arc(middle, cy, radius, 0, 7)
            ctx.fillStyle = isLeft ? c.left : c.right
            ctx.fill()
          }
        }
        if (key.black) continue
        const text = pressed === 'ok' ? c['ok-ink'] : pressed === 'wrong' ? c.white : c.black
        ctx.fillStyle = text
        ctx.font = `${kid ? 800 : 400} ${kid ? Math.max(12, Math.min(18, key.width * 0.4)) : Math.max(11, Math.min(16, key.width * 0.34))}px Lexend, sans-serif`
        ctx.fillText(label(key.midi, scene.naming), middle, top + h - 20)
      }
    }
    // Teclas del ordenador equivalentes, solo donde hay teclado físico.
    ctx.font = '400 12px Lexend, sans-serif'
    for (const key of this.rects) {
      const hint = scene.hints.get(key.midi)
      if (!hint || key.width < 14 || scene.pressed.has(key.midi)) continue
      ctx.fillStyle = key.black ? c.white : c.soft
      ctx.fillText(hint, key.x + key.width / 2, top + (key.black ? 14 : height * 0.62 + 2))
    }
  }
}
