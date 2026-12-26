import {
  cleanProgress,
  hasProgressData,
  mergeProgress,
  type Progress,
  progressKeyForUser,
  readAccountProgress,
  readAnonymousProgress,
  replaceActiveProgress,
  SESSION_KEY,
  setCustomAccountGuard,
  setLocalProgressListener,
  switchProgressScope,
  progress as activeProgressRef,
} from './store'
import * as store from './store'

/** Única constante con la dirección base de la API de sincronización. */
export const API_BASE = 'https://rasverypy.tail5b39c3.ts.net/mis-api'

const REQUEST_TIMEOUT_MS = 10_000
const MAX_CONFLICT_RETRIES = 3
const DEBOUNCE_MS = 600
const BACKOFF_MS = [2000, 5000, 15000, 30000, 60000]

export const syncMetaKey = (usuario: string) => `piano-sync:${encodeURIComponent(usuario.trim().toLowerCase())}`
export const ANON_MERGED_KEY = 'piano-progreso-anon-sumado'

export const USERNAME_RE = /^[A-Za-z0-9._-]{3,30}$/
export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 128

export function validateUsername(raw: string): string | null {
  const value = raw.trim()
  if (!value) return 'Escribe un usuario.'
  if (!USERNAME_RE.test(value)) {
    return 'Usa de 3 a 30 caracteres: letras sin tilde, números, punto (.), guion (-) o guion bajo (_).'
  }
  return null
}

export function validateDisplayName(raw: string): string | null {
  if (raw.trim().length > 40) return 'El nombre para mostrar no puede pasar de 40 caracteres.'
  return null
}

export function validateNewPassword(clave: string): string | null {
  if (!clave) return 'Escribe una contraseña.'
  if (clave.length < PASSWORD_MIN || clave.length > PASSWORD_MAX) {
    return `La contraseña debe tener entre ${PASSWORD_MIN} y ${PASSWORD_MAX} caracteres.`
  }
  return null
}

export function validateRegistrationForm(input: {
  usuario: string
  nombre?: string
  clave: string
  confirmar: string
}): { ok: boolean; errors: { usuario?: string; nombre?: string; clave?: string; confirmar?: string } } {
  const errors: { usuario?: string; nombre?: string; clave?: string; confirmar?: string } = {}
  const userErr = validateUsername(input.usuario)
  if (userErr) errors.usuario = userErr
  const nameErr = validateDisplayName(input.nombre ?? '')
  if (nameErr) errors.nombre = nameErr
  const passErr = validateNewPassword(input.clave)
  if (passErr) errors.clave = passErr
  if (!input.confirmar) errors.confirmar = 'Repite tu contraseña.'
  else if (input.clave !== input.confirmar) errors.confirmar = 'Las contraseñas no coinciden.'
  return { ok: Object.keys(errors).length === 0, errors }
}

export function validatePasswordChangeForm(input: {
  actual: string
  nueva: string
  confirmar: string
}): { ok: boolean; errors: { actual?: string; nueva?: string; confirmar?: string } } {
  const errors: { actual?: string; nueva?: string; confirmar?: string } = {}
  if (!input.actual) errors.actual = 'Escribe tu contraseña actual.'
  const newErr = validateNewPassword(input.nueva)
  if (newErr) errors.nueva = newErr
  if (!input.confirmar) errors.confirmar = 'Repite la contraseña nueva.'
  else if (input.nueva !== input.confirmar) errors.confirmar = 'Las contraseñas no coinciden.'
  return { ok: Object.keys(errors).length === 0, errors }
}

export type AuthSession = {
  token: string
  expira: string
  usuario: string
  nombre: string
}

export type SyncStateKind = 'idle' | 'syncing' | 'synced' | 'pending' | 'offline' | 'expired' | 'error'

export type SyncSnapshot = {
  kind: SyncStateKind
  session: AuthSession | null
  lastSyncAt: number | null
  pending: boolean
  message: string
}

type SyncMeta = {
  version: number
  dirty: boolean
  lastSyncAt: number | null
}

type RemoteProgressPayload = {
  datos: unknown
  version: number
  actualizado?: string | null
}

export type StorageLike = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export type SyncDeps = {
  fetchImpl?: typeof fetch
  storage?: StorageLike
  now?: () => number
  online?: () => boolean
  debounceMs?: number
  backoffMs?: number[]
  timeoutMs?: number
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly payload?: unknown,
    readonly retryAfter?: string | null,
  ) {
    super(message)
  }
}

export function parseExpirationMs(expira: unknown): number {
  if (typeof expira === 'number' && Number.isFinite(expira)) {
    return expira < 1e12 ? expira * 1000 : expira
  }
  if (typeof expira === 'string' && expira.trim()) {
    const asNum = Number(expira)
    if (Number.isFinite(asNum)) return asNum < 1e12 ? asNum * 1000 : asNum
    const parsed = Date.parse(expira)
    if (Number.isFinite(parsed)) return parsed
  }
  return NaN
}

export function isSessionExpired(session: AuthSession, nowMs: number): boolean {
  const expMs = parseExpirationMs(session.expira)
  if (!Number.isFinite(expMs)) return false
  return expMs <= nowMs
}

export function formatRetryAfterMessage(retryAfterHeader: string | null): string {
  const seconds = retryAfterHeader ? Number(retryAfterHeader.trim()) : NaN
  if (Number.isFinite(seconds) && seconds > 0) {
    const mins = Math.max(1, Math.ceil(seconds / 60))
    return `Demasiados intentos. Prueba en unos ${mins} ${mins === 1 ? 'minuto' : 'minutos'}.`
  }
  return 'Demasiados intentos. Prueba en unos 15 minutos.'
}

function progressPayloadOnly(p: Progress): Progress {
  const cleaned = cleanProgress(p)
  return { scores: cleaned.scores, days: cleaned.days, resetAt: cleaned.resetAt }
}

function sameProgress(a: Progress, b: Progress): boolean {
  return JSON.stringify(progressPayloadOnly(a)) === JSON.stringify(progressPayloadOnly(b))
}

function hasNewAnonProgress(anon: Progress, mergedSnapshot: Progress | null): boolean {
  if (!hasProgressData(anon)) return false
  if (!mergedSnapshot) return true
  const hasContent = Object.keys(anon.scores).length > 0 || anon.days.length > 0
  if (!hasContent) return false
  for (const [id, score] of Object.entries(anon.scores)) {
    const prev = mergedSnapshot.scores[id]
    if (!prev || score.at > prev.at || score.accuracy > prev.accuracy) return true
  }
  const mergedDays = new Set(mergedSnapshot.days)
  if (anon.days.some((d) => !mergedDays.has(d))) return true
  return false
}

function readJson<T>(storage: StorageLike, key: string): T | null {
  try {
    const raw = storage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function writeJson(storage: StorageLike, key: string, value: unknown) {
  try {
    storage.setItem(key, JSON.stringify(value))
  } catch {
    // Sin almacenamiento la app sigue funcionando en memoria.
  }
}

function removeKey(storage: StorageLike, key: string) {
  try {
    storage.removeItem(key)
  } catch {
    // Ignorar errores de almacenamiento.
  }
}

function defaultStorage(): StorageLike {
  if (typeof localStorage !== 'undefined') return localStorage
  const mem = new Map<string, string>()
  return {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => void mem.set(k, v),
    removeItem: (k) => void mem.delete(k),
  }
}

function sanitizeSession(raw: unknown): AuthSession | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (typeof r.token !== 'string' || !r.token.trim()) return null
  if (typeof r.usuario !== 'string' || !r.usuario.trim()) return null
  const nombre = typeof r.nombre === 'string' && r.nombre.trim() ? r.nombre.trim() : r.usuario.trim()
  const expira = typeof r.expira === 'string' || typeof r.expira === 'number' ? String(r.expira) : ''
  return {
    token: r.token.trim(),
    expira,
    usuario: r.usuario.trim(),
    nombre,
  }
}

function isNetworkFailure(err: unknown): boolean {
  if (err instanceof ApiError) return err.status === 0
  return true
}

export type LoginResult =
  | {
      ok: true
      session: AuthSession
      needsAnonChoice: boolean
      anonProgress?: Progress
    }
  | { ok: false; status: number; message: string }

export type LogoutResult = { ok: true } | { ok: false; pending: true; message: string }
export type AccountActionResult = { ok: true } | { ok: false; status: number; message: string }

export class SyncClient {
  private readonly fetchImpl: typeof fetch
  private readonly storage: StorageLike
  private readonly now: () => number
  private readonly isOnline: () => boolean
  private readonly debounceMs: number
  private readonly backoffMs: number[]
  private readonly timeoutMs: number

  private session: AuthSession | null = null
  private stateKind: SyncStateKind = 'idle'
  private statusMessage = ''
  private lastSyncAt: number | null = null
  private pending = false
  private version = 0
  private authInFlight = false
  private accountActionInFlight = false

  private inFlight: Promise<boolean> | null = null
  private queuedAgain = false
  private debounceTimer: ReturnType<typeof setTimeout> | null = null
  private retryTimer: ReturnType<typeof setTimeout> | null = null
  private retryAttempt = 0
  private pendingAnonMerge: { session: AuthSession; anon: Progress } | null = null
  private listeners = new Set<(snap: SyncSnapshot) => void>()

  constructor(
    deps: SyncDeps = {},
    private hooks: {
      onProgressUpdated?: () => void
    } = {},
  ) {
    this.fetchImpl = deps.fetchImpl ?? ((...args) => fetch(...args))
    this.storage = deps.storage ?? defaultStorage()
    this.now = deps.now ?? (() => Date.now())
    this.isOnline = deps.online ?? (() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false))
    this.debounceMs = deps.debounceMs ?? DEBOUNCE_MS
    this.backoffMs = deps.backoffMs ?? BACKOFF_MS
    this.timeoutMs = deps.timeoutMs ?? REQUEST_TIMEOUT_MS
    this.loadSessionFromStorage()
  }

  setProgressHook(cb: () => void) {
    this.hooks.onProgressUpdated = cb
  }

  private loadSessionFromStorage() {
    const saved = sanitizeSession(readJson(this.storage, SESSION_KEY))
    if (!saved) {
      this.session = null
      return
    }
    if (isSessionExpired(saved, this.now())) {
      removeKey(this.storage, SESSION_KEY)
      this.session = null
      this.stateKind = 'expired'
      this.statusMessage = 'Tu sesión venció. Vuelve a entrar para sincronizar.'
      return
    }
    this.session = saved
    const meta = this.readMeta(saved.usuario)
    this.version = meta.version
    this.pending = meta.dirty
    this.lastSyncAt = meta.lastSyncAt
    this.stateKind = meta.dirty ? (this.isOnline() ? 'pending' : 'offline') : meta.lastSyncAt ? 'synced' : 'idle'
    this.statusMessage = ''
  }

  private readMeta(usuario: string): SyncMeta {
    const raw = readJson<Partial<SyncMeta>>(this.storage, syncMetaKey(usuario))
    return {
      version: typeof raw?.version === 'number' && raw.version >= 0 ? Math.floor(raw.version) : 0,
      dirty: Boolean(raw?.dirty),
      lastSyncAt: typeof raw?.lastSyncAt === 'number' && Number.isFinite(raw.lastSyncAt) ? raw.lastSyncAt : null,
    }
  }

  private saveMeta(usuario: string, meta: SyncMeta) {
    this.version = meta.version
    this.pending = meta.dirty
    this.lastSyncAt = meta.lastSyncAt
    writeJson(this.storage, syncMetaKey(usuario), meta)
  }

  private emit() {
    const snap = this.snapshot()
    for (const cb of this.listeners) cb(snap)
  }

  subscribe(cb: (snap: SyncSnapshot) => void): () => void {
    this.listeners.add(cb)
    return () => this.listeners.delete(cb)
  }

  hasActiveSession(): boolean {
    if (!this.session) return false
    if (isSessionExpired(this.session, this.now())) {
      this.handleExpiredSession('Tu sesión venció. Vuelve a entrar para sincronizar.')
      return false
    }
    return true
  }

  getSession(): AuthSession | null {
    return this.hasActiveSession() ? this.session : null
  }

  snapshot(): SyncSnapshot {
    return {
      kind: this.stateKind,
      session: this.hasActiveSession() ? this.session : null,
      lastSyncAt: this.lastSyncAt,
      pending: this.pending,
      message: this.statusMessage,
    }
  }

  private clearTimers() {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer)
      this.debounceTimer = null
    }
    if (this.retryTimer) {
      clearTimeout(this.retryTimer)
      this.retryTimer = null
    }
  }

  private handleExpiredSession(message = 'Tu sesión venció. Tu progreso local sigue guardado.') {
    this.clearTimers()
    removeKey(this.storage, SESSION_KEY)
    this.session = null
    this.stateKind = 'expired'
    this.statusMessage = message
    // Conserva el progreso local de la cuenta en su clave separada y deja el dispositivo listo sin perder datos.
    this.emit()
  }

  private async request<T>(
    path: string,
    options: {
      method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
      body?: unknown
      token?: string
      context?: 'login' | 'register' | 'change-password' | 'delete-account' | 'sync'
    } = {},
  ): Promise<T> {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), this.timeoutMs)
    const headers: Record<string, string> = {}
    if (options.body !== undefined) headers['Content-Type'] = 'application/json'
    if (options.token) headers.Authorization = `Bearer ${options.token}`
    const ctx = options.context ?? 'sync'

    let response: Response
    try {
      response = await this.fetchImpl(`${API_BASE}${path}`, {
        method: options.method ?? 'GET',
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        credentials: 'omit',
        signal: controller.signal,
      })
    } catch {
      throw new ApiError('Sin conexión o el servidor está apagado.', 0)
    } finally {
      clearTimeout(timer)
    }

    if (response.status === 204) return undefined as T

    let payload: unknown = null
    try {
      payload = await response.json()
    } catch {
      payload = null
    }

    if (!response.ok) {
      if (response.status === 401) {
        throw new ApiError(
          ctx === 'login' ? 'Usuario o contraseña incorrectos.' : 'Tu sesión venció. Vuelve a entrar para sincronizar.',
          401,
          payload,
        )
      }
      if (response.status === 403) {
        const msg =
          ctx === 'register'
            ? 'El registro de cuentas nuevas está cerrado en este momento.'
            : ctx === 'change-password'
              ? 'La contraseña actual no es correcta.'
              : ctx === 'delete-account'
                ? 'La contraseña no es correcta.'
                : 'No tienes permiso para realizar esta acción.'
        throw new ApiError(msg, 403, payload)
      }
      if (response.status === 404) {
        const msg =
          ctx === 'register'
            ? 'Crear cuentas aún no está disponible. Prueba más tarde.'
            : ctx === 'change-password'
              ? 'Cambiar la contraseña aún no está disponible. Prueba más tarde.'
              : ctx === 'delete-account'
                ? 'Borrar la cuenta aún no está disponible. Prueba más tarde.'
                : 'El recurso solicitado no está disponible.'
        throw new ApiError(msg, 404, payload)
      }
      if (response.status === 422) {
        throw new ApiError('Revisa los datos escritos e inténtalo de nuevo.', 422, payload)
      }
      if (response.status === 429) {
        const retryAfter = response.headers?.get?.('Retry-After') ?? null
        const baseMsg = formatRetryAfterMessage(retryAfter)
        const msg = ctx === 'register' ? baseMsg.replace('Demasiados intentos.', 'Demasiados registros.') : baseMsg
        throw new ApiError(msg, 429, payload, retryAfter)
      }
      if (response.status === 413) {
        throw new ApiError('Tu progreso es demasiado grande para guardarlo en la cuenta (límite: 100 KB).', 413, payload)
      }
      if (response.status === 409) {
        throw new ApiError(
          ctx === 'register' ? 'Ese usuario ya existe. Elige otro.' : 'Hubo cambios en otro dispositivo.',
          409,
          payload,
        )
      }
      throw new ApiError('El servidor no pudo responder. Intenta más tarde.', response.status, payload)
    }

    return payload as T
  }

  /** Inicia sesión con usuario y clave (nunca guarda la contraseña). */
  async login(usuarioRaw: string, clave: string): Promise<LoginResult> {
    const usuario = usuarioRaw.trim()
    if (!usuario || !clave) {
      return { ok: false, status: 422, message: 'Escribe tu usuario y contraseña.' }
    }
    if (this.authInFlight) {
      return { ok: false, status: 0, message: 'Espera un momento, ya estamos comprobando tus datos…' }
    }
    this.authInFlight = true
    try {
      const data = await this.request<{
        token?: unknown
        expira?: unknown
        usuario?: { usuario?: unknown; nombre?: unknown }
      }>('/auth/login', {
        method: 'POST',
        body: { usuario, clave },
        context: 'login',
      })
      return await this.finishAuthResponse(data, usuario)
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : new ApiError('Sin conexión o el servidor está apagado.', 0)
      return { ok: false, status: apiErr.status, message: apiErr.message }
    } finally {
      this.authInFlight = false
    }
  }

  /** Crea una cuenta nueva y entra con el mismo flujo que login (nunca guarda la contraseña). */
  async register(input: { usuario: string; clave: string; nombre?: string }): Promise<LoginResult> {
    const usuario = input.usuario.trim()
    const nombre = input.nombre?.trim() ?? ''
    const userErr = validateUsername(usuario)
    if (userErr) return { ok: false, status: 422, message: userErr }
    const nameErr = validateDisplayName(nombre)
    if (nameErr) return { ok: false, status: 422, message: nameErr }
    const passErr = validateNewPassword(input.clave)
    if (passErr) return { ok: false, status: 422, message: passErr }
    if (this.authInFlight) {
      return { ok: false, status: 0, message: 'Espera un momento, ya estamos creando tu cuenta…' }
    }
    this.authInFlight = true
    try {
      const body: { usuario: string; clave: string; nombre?: string } = { usuario, clave: input.clave }
      if (nombre) body.nombre = nombre
      const data = await this.request<{
        token?: unknown
        expira?: unknown
        usuario?: { usuario?: unknown; nombre?: unknown }
      }>('/auth/registro', {
        method: 'POST',
        body,
        context: 'register',
      })
      return await this.finishAuthResponse(data, usuario, nombre || usuario)
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : new ApiError('Sin conexión o el servidor está apagado.', 0)
      return { ok: false, status: apiErr.status, message: apiErr.message }
    } finally {
      this.authInFlight = false
    }
  }

  private async finishAuthResponse(
    data: { token?: unknown; expira?: unknown; usuario?: { usuario?: unknown; nombre?: unknown } } | undefined,
    fallbackUsuario: string,
    fallbackNombre = fallbackUsuario,
  ): Promise<LoginResult> {
    const session = sanitizeSession({
      token: data?.token,
      expira: data?.expira,
      usuario: data?.usuario?.usuario ?? fallbackUsuario,
      nombre: data?.usuario?.nombre ?? fallbackNombre,
    })
    if (!session) {
      return { ok: false, status: 500, message: 'La respuesta del servidor no es válida.' }
    }

    const anon = readAnonymousProgress()
    const mergedRaw = readJson<unknown>(this.storage, ANON_MERGED_KEY)
    const mergedSnapshot = mergedRaw ? cleanProgress(mergedRaw) : null
    if (hasNewAnonProgress(anon, mergedSnapshot)) {
      this.pendingAnonMerge = { session, anon }
      this.emit()
      return { ok: true, session, needsAnonChoice: true, anonProgress: anon }
    }

    await this.activateSessionAndSync(session, false)
    return { ok: true, session, needsAnonChoice: false }
  }

  /** Cambia la contraseña de la sesión actual. Un 403 NO cierra la sesión. */
  async changePassword(actual: string, nueva: string): Promise<AccountActionResult> {
    if (!this.hasActiveSession()) {
      return { ok: false, status: 401, message: 'Tu sesión venció. Vuelve a entrar.' }
    }
    if (!actual) return { ok: false, status: 422, message: 'Escribe tu contraseña actual.' }
    const newErr = validateNewPassword(nueva)
    if (newErr) return { ok: false, status: 422, message: newErr }
    if (this.accountActionInFlight) {
      return { ok: false, status: 0, message: 'Espera un momento, ya se está guardando…' }
    }
    const session = this.session!
    this.accountActionInFlight = true
    try {
      await this.request<void>('/auth/cambiar-clave', {
        method: 'POST',
        token: session.token,
        body: { actual, nueva },
        context: 'change-password',
      })
      return { ok: true }
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : new ApiError('Sin conexión o el servidor está apagado.', 0)
      if (apiErr.status === 401) this.handleExpiredSession()
      return { ok: false, status: apiErr.status, message: apiErr.message }
    } finally {
      this.accountActionInFlight = false
    }
  }

  /** Borra la cuenta y sus datos en el servidor y limpia la copia local de esa cuenta. Un 403 NO cierra la sesión. */
  async deleteAccount(clave: string): Promise<AccountActionResult> {
    if (!this.hasActiveSession()) {
      return { ok: false, status: 401, message: 'Tu sesión venció. Vuelve a entrar.' }
    }
    if (!clave) return { ok: false, status: 422, message: 'Escribe tu contraseña para confirmar.' }
    if (this.accountActionInFlight) {
      return { ok: false, status: 0, message: 'Espera un momento, ya se está borrando la cuenta…' }
    }
    const session = this.session!
    this.accountActionInFlight = true
    try {
      await this.request<void>('/yo', {
        method: 'DELETE',
        token: session.token,
        body: { clave },
        context: 'delete-account',
      })
      this.clearTimers()
      this.pendingAnonMerge = null
      removeKey(this.storage, SESSION_KEY)
      removeKey(this.storage, progressKeyForUser(session.usuario))
      removeKey(this.storage, syncMetaKey(session.usuario))
      this.session = null
      this.stateKind = 'idle'
      this.statusMessage = ''
      this.lastSyncAt = null
      this.pending = false
      this.version = 0
      this.retryAttempt = 0
      switchProgressScope(null)
      this.hooks.onProgressUpdated?.()
      this.emit()
      return { ok: true }
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : new ApiError('Sin conexión o el servidor está apagado.', 0)
      if (apiErr.status === 401) this.handleExpiredSession()
      return { ok: false, status: apiErr.status, message: apiErr.message }
    } finally {
      this.accountActionInFlight = false
    }
  }

  hasPendingAnonChoice(): boolean {
    return this.pendingAnonMerge !== null
  }

  cancelPendingLogin() {
    this.pendingAnonMerge = null
    this.emit()
  }

  /** Completa el inicio de sesión cuando había progreso sin cuenta en este dispositivo. */
  async resolveAnonProgress(mergeAnon: boolean): Promise<boolean> {
    const pending = this.pendingAnonMerge
    this.pendingAnonMerge = null
    if (!pending) return this.syncNow()
    return this.activateSessionAndSync(pending.session, mergeAnon, pending.anon)
  }

  private async activateSessionAndSync(session: AuthSession, mergeAnon: boolean, anon?: Progress): Promise<boolean> {
    this.clearTimers()
    this.retryAttempt = 0
    this.session = session
    writeJson(this.storage, SESSION_KEY, session)

    const existingAccount = readAccountProgress(session.usuario)
    const baseLocal = mergeAnon && anon ? mergeProgress(existingAccount, anon) : existingAccount
    // Cambiamos el ámbito a la copia local propia de este usuario (el progreso sin cuenta queda intacto).
    switchProgressScope(session.usuario, baseLocal)

    if (mergeAnon && anon && hasProgressData(anon)) {
      writeJson(this.storage, ANON_MERGED_KEY, progressPayloadOnly(anon))
    }

    const meta = this.readMeta(session.usuario)
    this.saveMeta(session.usuario, {
      ...meta,
      dirty: meta.dirty || Boolean(mergeAnon && anon && hasProgressData(anon)),
    })

    this.hooks.onProgressUpdated?.()
    return this.pullMergeAndPush()
  }

  /** Lee /yo y /piano/progreso al entrar, une con lo local, guarda local y sube si cambió. */
  async pullMergeAndPush(): Promise<boolean> {
    if (!this.hasActiveSession()) return false
    const session = this.session!
    if (!this.isOnline()) {
      this.stateKind = 'offline'
      this.statusMessage = 'Sin conexión. Se sincronizará cuando vuelva internet.'
      this.emit()
      return false
    }

    this.stateKind = 'syncing'
    this.statusMessage = 'Sincronizando…'
    this.emit()

    try {
      // Actualiza el nombre visible desde /yo si está disponible.
      try {
        const me = await this.request<{ usuario?: unknown; nombre?: unknown }>('/yo', { token: session.token })
        if (me && typeof me.nombre === 'string' && me.nombre.trim()) {
          session.nombre = me.nombre.trim()
          writeJson(this.storage, SESSION_KEY, session)
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          this.handleExpiredSession()
          return false
        }
        // Si /yo falla por un corte transitorio, dejamos que /piano/progreso determine el estado.
      }

      const remote = await this.request<RemoteProgressPayload>('/piano/progreso', { token: session.token })
      const remoteVersion = typeof remote?.version === 'number' && remote.version >= 0 ? Math.floor(remote.version) : 0
      const remoteProgress = remote?.datos ? cleanProgress(remote.datos) : cleanProgress(null)

      const localCopy = readAccountProgress(session.usuario)
      const merged = mergeProgress(localCopy, remoteProgress)
      const localChanged = !sameProgress(merged, localCopy)
      const remoteNeedsUpdate = !sameProgress(merged, remoteProgress) || (remote?.datos == null && hasProgressData(merged))

      replaceActiveProgress(merged)
      if (localChanged) this.hooks.onProgressUpdated?.()

      this.saveMeta(session.usuario, {
        version: remoteVersion,
        dirty: remoteNeedsUpdate,
        lastSyncAt: remoteNeedsUpdate ? this.lastSyncAt : this.now(),
      })

      if (remoteNeedsUpdate) {
        return await this.pushLoop(session, merged, remoteVersion)
      }

      this.retryAttempt = 0
      this.stateKind = 'synced'
      this.statusMessage = ''
      this.emit()
      return true
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        this.handleExpiredSession()
        return false
      }
      this.markOfflineOrPending(session.usuario, err)
      return false
    }
  }

  /** Programa subida agrupando cambios seguidos (solo si hay sesión activa). */
  notifyLocalChange(next: Progress) {
    if (!this.hasActiveSession()) return
    const session = this.session!
    // Guardar primero en la copia del usuario actual (store ya guardó en la clave activa).
    writeJson(this.storage, progressKeyForUser(session.usuario), progressPayloadOnly(next))
    this.saveMeta(session.usuario, {
      version: this.version,
      dirty: true,
      lastSyncAt: this.lastSyncAt,
    })
    this.stateKind = this.isOnline() ? 'pending' : 'offline'
    this.statusMessage = ''
    this.emit()

    if (this.debounceTimer) clearTimeout(this.debounceTimer)
    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null
      void this.syncNow()
    }, this.debounceMs)
  }

  /** Ejecuta sincronización inmediata (uno a la vez). Si no hay cuenta, no hace ninguna petición. */
  async syncNow(): Promise<boolean> {
    if (!this.hasActiveSession()) return false
    if (this.inFlight) {
      this.queuedAgain = true
      return this.inFlight
    }
    const run = async (): Promise<boolean> => {
      let ok = true
      do {
        this.queuedAgain = false
        if (!this.hasActiveSession()) return false
        const session = this.session!
        if (!this.pending) {
          ok = await this.pullMergeAndPush()
        } else {
          const current = readAccountProgress(session.usuario)
          ok = await this.pushLoop(session, current, this.version)
        }
      } while (this.queuedAgain && ok && this.hasActiveSession())
      return ok
    }
    this.inFlight = run().finally(() => {
      this.inFlight = null
    })
    return this.inFlight
  }

  private async pushLoop(session: AuthSession, initialData: Progress, initialVersion: number): Promise<boolean> {
    if (!this.isOnline()) {
      this.markOfflineOrPending(session.usuario, new ApiError('Sin conexión.', 0))
      return false
    }
    this.stateKind = 'syncing'
    this.statusMessage = 'Sincronizando…'
    this.emit()

    let data = progressPayloadOnly(initialData)
    let version = initialVersion

    for (let attempt = 0; attempt <= MAX_CONFLICT_RETRIES; attempt++) {
      try {
        const res = await this.request<RemoteProgressPayload>('/piano/progreso', {
          method: 'PUT',
          token: session.token,
          body: { datos: data, version },
        })
        const nextVersion = typeof res?.version === 'number' && res.version >= 0 ? Math.floor(res.version) : version + 1
        const confirmed = res?.datos ? cleanProgress(res.datos) : data
        const latestLocal = readAccountProgress(session.usuario)
        const finalMerged = mergeProgress(latestLocal, confirmed)
        const stillDirty = !sameProgress(finalMerged, confirmed)

        replaceActiveProgress(finalMerged)
        this.hooks.onProgressUpdated?.()
        this.saveMeta(session.usuario, {
          version: nextVersion,
          dirty: stillDirty,
          lastSyncAt: this.now(),
        })
        this.retryAttempt = 0
        this.stateKind = stillDirty ? 'pending' : 'synced'
        this.statusMessage = ''
        this.emit()
        return !stillDirty
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          this.handleExpiredSession()
          return false
        }
        if (err instanceof ApiError && err.status === 409 && attempt < MAX_CONFLICT_RETRIES) {
          const body = err.payload as { actual?: RemoteProgressPayload } | null
          const actual = body?.actual
          const actualVersion =
            typeof actual?.version === 'number' && actual.version >= 0 ? Math.floor(actual.version) : version
          const actualProgress = actual?.datos ? cleanProgress(actual.datos) : cleanProgress(null)
          const merged = mergeProgress(readAccountProgress(session.usuario), actualProgress)
          data = progressPayloadOnly(merged)
          version = actualVersion
          replaceActiveProgress(merged)
          this.hooks.onProgressUpdated?.()
          this.saveMeta(session.usuario, { version, dirty: true, lastSyncAt: this.lastSyncAt })
          continue
        }
        this.markOfflineOrPending(session.usuario, err)
        return false
      }
    }
    this.markOfflineOrPending(session.usuario, new ApiError('No se pudo resolver el conflicto de sincronización.', 409))
    return false
  }

  private markOfflineOrPending(usuario: string, err: unknown) {
    const net = isNetworkFailure(err) || !this.isOnline()
    this.saveMeta(usuario, {
      version: this.version,
      dirty: true,
      lastSyncAt: this.lastSyncAt,
    })
    if (net) {
      this.stateKind = 'offline'
      this.statusMessage = 'Sin conexión o el servidor está apagado. Se reintentará solo.'
    } else if (err instanceof ApiError) {
      this.stateKind = 'error'
      this.statusMessage = err.message
    } else {
      this.stateKind = 'pending'
      this.statusMessage = 'Pendiente de subir.'
    }
    this.emit()
    this.scheduleRetry()
  }

  private scheduleRetry() {
    if (this.retryTimer || !this.hasActiveSession()) return
    const delay = this.backoffMs[Math.min(this.retryAttempt, this.backoffMs.length - 1)]
    this.retryAttempt++
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null
      if (this.hasActiveSession() && this.pending) void this.syncNow()
    }, delay)
  }

  /** Cierra sesión intentando subir cambios pendientes primero; si falla, avisa y no borra nada sin confirmación. */
  async logout(force = false): Promise<LogoutResult> {
    const current = this.session
    if (!current) {
      switchProgressScope(null)
      return { ok: true }
    }
    if (this.pending && !force && !isSessionExpired(current, this.now())) {
      const uploaded = await this.syncNow()
      if (!uploaded && this.pending) {
        return {
          ok: false,
          pending: true,
          message: 'Tienes cambios sin subir. Si sales ahora seguirán guardados en este dispositivo para cuando vuelvas a entrar.',
        }
      }
    }
    this.clearTimers()
    this.pendingAnonMerge = null
    if (!isSessionExpired(current, this.now())) {
      try {
        await this.request<void>('/auth/logout', { method: 'POST', token: current.token })
      } catch {
        // Ignoramos si el servidor no responde al cerrar sesión.
      }
    }
    removeKey(this.storage, SESSION_KEY)
    this.session = null
    this.stateKind = 'idle'
    this.statusMessage = ''
    this.lastSyncAt = null
    this.pending = false
    this.version = 0
    this.retryAttempt = 0
    // Vuelve al progreso sin cuenta (el progreso de la cuenta queda guardado aparte en este dispositivo).
    switchProgressScope(null)
    this.hooks.onProgressUpdated?.()
    this.emit()
    return { ok: true }
  }

  /** Hook al volver la conexión o regresar a la app. */
  handleReconnect() {
    if (!this.hasActiveSession()) return
    this.retryAttempt = 0
    if (this.pending || this.stateKind === 'offline' || this.stateKind === 'idle') {
      void this.syncNow()
    }
  }
}

export const syncClient = new SyncClient()

export function initSyncBindings(onProgressOrStatusChange: () => void, onProgressUpdated?: () => void) {
  setCustomAccountGuard(() => syncClient.hasActiveSession())
  setLocalProgressListener((next) => syncClient.notifyLocalChange(next))
  if (onProgressUpdated) syncClient.setProgressHook(onProgressUpdated)
  const unsub = syncClient.subscribe(() => onProgressOrStatusChange())
  const onOnline = () => syncClient.handleReconnect()
  const onVisibility = () => {
    if (!document.hidden) syncClient.handleReconnect()
  }
  window.addEventListener('online', onOnline)
  document.addEventListener('visibilitychange', onVisibility)

  // Solo hace peticiones si ya hay una sesión válida guardada (sin cuenta, cero red).
  if (syncClient.hasActiveSession()) {
    // Asegura que store tenga cargado el progreso de esta cuenta.
    const sess = syncClient.getSession()
    if (sess && store.getActiveUser() !== sess.usuario) {
      switchProgressScope(sess.usuario, readAccountProgress(sess.usuario))
    }
    void syncClient.pullMergeAndPush()
  } else {
    void activeProgressRef
  }

  return () => {
    unsub()
    window.removeEventListener('online', onOnline)
    document.removeEventListener('visibilitychange', onVisibility)
  }
}

export function formatSyncStatus(snap: SyncSnapshot, kidMode = false): string {
  if (!snap.session) {
    if (snap.kind === 'expired') return snap.message || (kidMode ? 'Vuelve a entrar para guardar en la nube.' : 'Sesión vencida. Tu progreso local sigue guardado.')
    return ''
  }
  if (snap.kind === 'syncing') return kidMode ? 'Guardando…' : 'Sincronizando…'
  if (snap.kind === 'offline') return kidMode ? 'Sin internet (se guarda aquí)' : 'Sin conexión'
  if (snap.kind === 'pending') return kidMode ? 'Falta subir' : 'Pendiente'
  if (snap.kind === 'error') return snap.message || 'Error al sincronizar'
  if (snap.kind === 'synced' && snap.lastSyncAt) {
    const time = new Date(snap.lastSyncAt).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })
    return kidMode ? `Guardado a las ${time}` : `Sincronizado a las ${time}`
  }
  return kidMode ? 'Conectado' : 'Listo para sincronizar'
}
