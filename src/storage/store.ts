import type { Source } from '../input/input'
import type { Naming } from '../input/notes'
import { cleanPianoSize, DEFAULT_PIANO_SIZE, type PianoSize } from '../render/keys'

export type KeyboardView = 'touch' | 'guide' | 'hidden'
export type Settings = {
  ready: boolean
  source: Source
  a4: number
  naming: Naming
  keyboard: KeyboardView
  metronome: boolean
  /** Retraso del dispositivo en modo ritmo, en segundos. */
  latency: number
  speed: number
  /** Modo Duolingo: desbloquea las unidades en orden al completar la anterior. */
  guidedMode: boolean
  /** Revisión de avance (4 puntos) por nivel. */
  reviews: Record<string, boolean[]>
  /** Cantidad de teclas del piano del usuario (49, 61, 76 u 88). */
  pianoSize: PianoSize
  /** Modo niño (6 a 10 años): apagado por defecto. */
  kidMode: boolean
}
export type Score = { accuracy: number; at: number }
export type Progress = { scores: Record<string, Score>; days: string[]; resetAt: number }

const DEFAULTS: Settings = {
  ready: false,
  source: 'screen',
  a4: 440,
  naming: 'do',
  keyboard: 'touch',
  metronome: true,
  latency: 0,
  speed: 1,
  guidedMode: true,
  reviews: {},
  pianoSize: DEFAULT_PIANO_SIZE,
  kidMode: false,
}
const SETTINGS_KEY = 'piano-ajustes'
export const PROGRESS_KEY = 'piano-progreso'
export const SESSION_KEY = 'piano-sesion'

export const progressKeyForUser = (usuario: string) =>
  `piano-progreso-cuenta:${encodeURIComponent(usuario.trim().toLowerCase())}`

export const hasProgressData = (p: Progress) =>
  Object.keys(p.scores).length > 0 || p.days.length > 0 || p.resetAt > 0

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Sin almacenamiento la app funciona, pero no recuerda.
  }
}

/** Acepta solo datos con la forma esperada: pueden venir de un texto pegado. */
export function cleanProgress(value: unknown): Progress {
  const input = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>
  const resetAt = Number(input.resetAt) || 0
  const scores: Progress['scores'] = {}
  for (const [id, raw] of Object.entries((input.scores as object) ?? {})) {
    const accuracy = Number(raw?.accuracy)
    const at = Number(raw?.at)
    if (/^[a-z0-9-]{1,40}$/.test(id) && accuracy >= 0 && accuracy <= 100 && at > resetAt) {
      scores[id] = { accuracy: Math.round(accuracy), at }
    }
  }
  const days = Array.isArray(input.days) ? input.days.filter((d) => /^\d{4}-\d\d-\d\d$/.test(d)) : []
  return { scores, days: [...new Set<string>(days)].sort().slice(-400), resetAt }
}

/** Une dos copias quedándose con la mejor marca. Un borrado más reciente gana. */
export function mergeProgress(a: Progress, b: Progress): Progress {
  const resetAt = Math.max(a.resetAt, b.resetAt)
  const scores: Progress['scores'] = {}
  for (const [id, score] of [...Object.entries(a.scores), ...Object.entries(b.scores)]) {
    if (score.at > resetAt && !(scores[id]?.accuracy >= score.accuracy)) scores[id] = score
  }
  const days = [a, b].filter((p) => p.resetAt === resetAt).flatMap((p) => p.days)
  return cleanProgress({ scores, days, resetAt })
}

export const dayKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

/** Días seguidos practicando; hoy aún puede faltar sin romper la racha. */
export function streak(days: string[], today = new Date()) {
  const set = new Set(days)
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  if (!set.has(dayKey(day))) day.setDate(day.getDate() - 1)
  let length = 0
  while (set.has(dayKey(day))) {
    length++
    day.setDate(day.getDate() - 1)
  }
  return length
}

export function migrateSettings(raw: unknown): Settings {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<Settings>
  return {
    ...DEFAULTS,
    ...input,
    pianoSize: cleanPianoSize(input.pianoSize),
    kidMode: input.kidMode === true,
  }
}

const loadedSettings = read(SETTINGS_KEY)
export const settings: Settings = migrateSettings(loadedSettings)
function readActiveSessionUser(): string | null {
  const raw = read(SESSION_KEY) as { token?: unknown; expira?: unknown; usuario?: unknown } | null
  if (!raw || typeof raw.token !== 'string' || !raw.token || typeof raw.usuario !== 'string' || !raw.usuario.trim()) {
    return null
  }
  const expMs = typeof raw.expira === 'number' ? (raw.expira < 1e12 ? raw.expira * 1000 : raw.expira) : Date.parse(String(raw.expira ?? ''))
  if (Number.isFinite(expMs) && expMs <= Date.now()) return null
  return raw.usuario.trim()
}

let activeUser: string | null = readActiveSessionUser()
const activeProgressKey = () => (activeUser ? progressKeyForUser(activeUser) : PROGRESS_KEY)

export let progress: Progress = cleanProgress(read(activeProgressKey()))

let onLocalProgressChange: ((next: Progress) => void) | null = null
let customAccountGuard: () => boolean = () => activeUser !== null

export function setLocalProgressListener(cb: ((next: Progress) => void) | null) {
  onLocalProgressChange = cb
}

export function setCustomAccountGuard(fn: () => boolean) {
  customAccountGuard = fn
}

export function getActiveUser(): string | null {
  return activeUser
}

export function readAnonymousProgress(): Progress {
  return cleanProgress(read(PROGRESS_KEY))
}

export function readAccountProgress(usuario: string): Progress {
  return cleanProgress(read(progressKeyForUser(usuario)))
}

/** Cambia el ámbito local de progreso (cuenta o sin cuenta) sin mezclar copias. */
export function switchProgressScope(usuario: string | null, next?: Progress) {
  activeUser = usuario ? usuario.trim() : null
  const value = next ? cleanProgress(next) : cleanProgress(read(activeProgressKey()))
  progress = value
  write(activeProgressKey(), progress)
}

/** Actualiza el progreso activo desde la sincronización sin disparar re-subida en bucle. */
export function replaceActiveProgress(next: Progress) {
  progress = cleanProgress(next)
  write(activeProgressKey(), progress)
}

export function saveSettings(change: Partial<Settings>) {
  Object.assign(settings, change)
  write(SETTINGS_KEY, settings)
}

export function setReviewCheck(levelId: string, index: number, checked: boolean) {
  const next = [...(settings.reviews[levelId] ?? [false, false, false, false])]
  next[index] = checked
  saveSettings({ reviews: { ...settings.reviews, [levelId]: next } })
}

export function getReviewChecks(levelId: string): boolean[] {
  const saved = settings.reviews[levelId]
  return [0, 1, 2, 3].map((i) => Boolean(saved?.[i]))
}

export function recordScore(id: string, accuracy: number) {
  const fresh: Progress = { scores: { [id]: { accuracy, at: Date.now() } }, days: [dayKey()], resetAt: progress.resetAt }
  setProgress(mergeProgress(progress, fresh))
}
export const restoreProgress = (value: unknown) => setProgress(mergeProgress(progress, cleanProgress(value)))
export const clearProgress = () => setProgress({ scores: {}, days: [], resetAt: Date.now() })

function setProgress(next: Progress) {
  progress = next
  write(activeProgressKey(), progress)
  onLocalProgressChange?.(progress)
  void push()
}

// Publicada como artefacto de Claude, el progreso también se guarda en la
// cuenta de quien la usa. En cualquier otro sitio se queda en el dispositivo.
type Doc = {
  get: () => Promise<{ exists: boolean; data: () => unknown }>
  set: (value: unknown) => Promise<void>
}
type Claude = { use: (name: string) => Promise<any> }
declare global {
  interface Window {
    claude?: Claude
  }
}
let cloud: Doc | null = null
let pushing = false
let dirty = false

export async function connectCloud(onChange: () => void) {
  try {
    // Si hay una cuenta propia activa, evitamos que ambas sincronizaciones se pisen.
    if (customAccountGuard()) return
    const [db, user] = await Promise.all([window.claude?.use('db'), window.claude?.use('user')])
    const id = await user?.id()
    if (!db || !id || customAccountGuard()) return
    const doc: Doc = db.doc(`data/users/${id}/progreso`)
    const snapshot = await doc.get()
    if (customAccountGuard()) return
    const stored = cleanProgress(snapshot.exists ? snapshot.data() : null)
    const merged = mergeProgress(progress, stored)
    cloud = doc
    const changed = JSON.stringify(merged) !== JSON.stringify(progress)
    progress = merged
    write(activeProgressKey(), progress)
    if (JSON.stringify(merged) !== JSON.stringify(stored)) void push()
    if (changed) onChange()
  } catch (error) {
    console.warn('El progreso solo se guarda en este dispositivo.', error)
  }
}

async function push() {
  if (!cloud || customAccountGuard()) return
  dirty = true
  if (pushing) return
  pushing = true
  try {
    while (dirty && !customAccountGuard()) {
      dirty = false
      await cloud.set(JSON.parse(JSON.stringify(progress)))
    }
  } catch (error) {
    console.warn('No se pudo guardar el progreso en la cuenta.', error)
  } finally {
    pushing = false
  }
}
