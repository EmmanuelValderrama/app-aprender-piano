import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { progressKeyForUser, SESSION_KEY } from '../src/storage/store'
import * as store from '../src/storage/store'
import {
  API_BASE,
  formatRetryAfterMessage,
  type StorageLike,
  SyncClient,
  syncMetaKey,
  validateDisplayName,
  validatePasswordChangeForm,
  validateRegistrationForm,
} from '../src/storage/sync'

function createMemoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  }
}

function jsonResponse(status: number, body?: unknown, headers?: Record<string, string>): Response {
  const h = new Headers(headers)
  if (body !== undefined && !h.has('Content-Type')) h.set('Content-Type', 'application/json')
  return new Response(body === undefined ? null : JSON.stringify(body), { status, headers: h })
}

let savedGlobalStorage: Storage | undefined

describe('optional API sync client', () => {
  let mem: ReturnType<typeof createMemoryStorage>

  beforeEach(() => {
    mem = createMemoryStorage()
    savedGlobalStorage = (globalThis as { localStorage?: Storage }).localStorage
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        get length() {
          return mem.data.size
        },
        clear: () => mem.data.clear(),
        getItem: (k: string) => mem.getItem(k),
        key: (i: number) => [...mem.data.keys()][i] ?? null,
        removeItem: (k: string) => mem.removeItem(k),
        setItem: (k: string, v: string) => mem.setItem(k, v),
      },
    })
    store.switchProgressScope(null, { scores: {}, days: [], resetAt: 0 })
    mem.data.clear()
    store.switchProgressScope(null, { scores: {}, days: [], resetAt: 0 })
  })

  afterEach(() => {
    vi.useRealTimers()
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: savedGlobalStorage,
    })
  })

  it('makes zero network requests when logged out', async () => {
    const fetchMock = vi.fn<typeof fetch>()
    const client = new SyncClient({ fetchImpl: fetchMock, storage: mem })
    store.recordScore('u1-1', 90)
    client.notifyLocalChange(store.progress)
    const synced = await client.syncNow()
    expect(synced).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('logs in cleanly, uses credentials omit, never stores password or puts token in URL', async () => {
    const futureExp = new Date(Date.now() + 3600_000).toISOString()
    const calls: { url: string; init?: RequestInit }[] = []
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input)
      calls.push({ url, init })
      if (url === `${API_BASE}/auth/login`) {
        return jsonResponse(200, {
          token: 'tok-secret-123',
          tipo: 'bearer',
          expira: futureExp,
          usuario: { usuario: 'ana', nombre: 'Ana Pérez' },
        })
      }
      if (url === `${API_BASE}/yo`) {
        return jsonResponse(200, { usuario: 'ana', nombre: 'Ana Pérez' })
      }
      if (url === `${API_BASE}/piano/progreso` && (!init?.method || init.method === 'GET')) {
        return jsonResponse(200, {
          datos: { scores: { 'u1-1': { accuracy: 88, at: 100 } }, days: ['2026-12-20'], resetAt: 0 },
          version: 2,
          actualizado: '2026-12-20T10:00:00Z',
        })
      }
      return jsonResponse(404, { detail: 'not found' })
    })

    const client = new SyncClient({ fetchImpl: fetchMock, storage: mem, debounceMs: 5 })
    const res = await client.login('ana', 'clave-super-secreta')
    expect(res.ok).toBe(true)
    if (res.ok) expect(res.needsAnonChoice).toBe(false)

    // Ninguna llamada lleva el token en la URL y todas usan credentials: 'omit'.
    for (const c of calls) {
      expect(c.url).not.toContain('tok-secret-123')
      expect(c.init?.credentials).toBe('omit')
    }
    // Login no envía Authorization; /yo y /piano/progreso sí.
    expect(new Headers(calls[0].init?.headers).get('Authorization')).toBeNull()
    expect(new Headers(calls[1].init?.headers).get('Authorization')).toBe('Bearer tok-secret-123')
    // La contraseña nunca se guarda en localStorage.
    const rawSession = mem.getItem(SESSION_KEY) ?? ''
    expect(rawSession).not.toContain('clave-super-secreta')
    expect(JSON.parse(rawSession).nombre).toBe('Ana Pérez')
    // Se descargó y aplicó el progreso remoto.
    expect(store.progress.scores['u1-1']?.accuracy).toBe(88)
    expect(client.snapshot().kind).toBe('synced')
  })

  it('returns clear Spanish error on login 401 and stores nothing', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => jsonResponse(401, { detail: 'bad creds' }))
    const client = new SyncClient({ fetchImpl: fetchMock, storage: mem })
    const res = await client.login('ana', 'mal')
    expect(res.ok).toBe(false)
    if (!res.ok) {
      expect(res.status).toBe(401)
      expect(res.message.toLowerCase()).toContain('incorrect')
    }
    expect(mem.getItem(SESSION_KEY)).toBeNull()
  })

  it('handles 429 with Retry-After header and falls back to 15 minutes when CORS hides it', async () => {
    expect(formatRetryAfterMessage('120')).toContain('2 minutos')
    expect(formatRetryAfterMessage(null)).toContain('Prueba en unos 15 minutos')

    const fetchWithHeader = vi.fn<typeof fetch>(async () =>
      jsonResponse(429, { detail: 'too many' }, { 'Retry-After': '180' }),
    )
    const c1 = new SyncClient({ fetchImpl: fetchWithHeader, storage: mem })
    const r1 = await c1.login('ana', '123')
    expect(r1.ok).toBe(false)
    if (!r1.ok) expect(r1.message).toContain('3 minutos')

    const fetchNoHeader = vi.fn<typeof fetch>(async () => jsonResponse(429, { detail: 'too many' }))
    const c2 = new SyncClient({ fetchImpl: fetchNoHeader, storage: mem })
    const r2 = await c2.login('ana', '123')
    expect(r2.ok).toBe(false)
    if (!r2.ok) expect(r2.message).toContain('Prueba en unos 15 minutos')
  })

  it('keeps changes pending when offline and retries when connection returns', async () => {
    let online = false
    let putCount = 0
    const futureExp = new Date(Date.now() + 3600_000).toISOString()
    mem.setItem(SESSION_KEY, JSON.stringify({ token: 'tok', expira: futureExp, usuario: 'ana', nombre: 'Ana' }))
    store.switchProgressScope('ana', { scores: { 'u1-1': { accuracy: 95, at: 50 } }, days: ['2026-12-26'], resetAt: 0 })

    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      if (!online) throw new TypeError('Failed to fetch')
      if (String(input).endsWith('/piano/progreso') && init?.method === 'PUT') {
        putCount++
        const body = JSON.parse(String(init.body))
        return jsonResponse(200, { datos: body.datos, version: body.version + 1, actualizado: 'now' })
      }
      if (String(input).endsWith('/yo')) return jsonResponse(200, { usuario: 'ana', nombre: 'Ana' })
      return jsonResponse(200, { datos: null, version: 0, actualizado: null })
    })

    const client = new SyncClient({
      fetchImpl: fetchMock,
      storage: mem,
      online: () => online,
      backoffMs: [10000],
      debounceMs: 10000,
    })
    client.notifyLocalChange(store.progress)
    const firstTry = await client.syncNow()
    expect(firstTry).toBe(false)
    expect(client.snapshot().kind).toBe('offline')
    expect(client.snapshot().pending).toBe(true)

    online = true
    client.handleReconnect()
    await vi.waitFor(() => {
      expect(putCount).toBe(1)
      expect(client.snapshot().kind).toBe('synced')
    })
    expect(client.snapshot().pending).toBe(false)
  })

  it('merges actual progress and retries on 409 conflict up to 3 times', async () => {
    const futureExp = new Date(Date.now() + 3600_000).toISOString()
    mem.setItem(SESSION_KEY, JSON.stringify({ token: 'tok', expira: futureExp, usuario: 'ana', nombre: 'Ana' }))
    store.switchProgressScope('ana', { scores: { 'u1-1': { accuracy: 90, at: 10 } }, days: ['2026-12-25'], resetAt: 0 })

    const putBodies: { version: number; scores: Record<string, { accuracy: number; at: number }> }[] = []
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      if (String(input).endsWith('/piano/progreso') && init?.method === 'PUT') {
        const body = JSON.parse(String(init.body))
        putBodies.push({ version: body.version, scores: body.datos.scores })
        if (putBodies.length === 1) {
          return jsonResponse(409, {
            detail: 'conflict',
            actual: {
              datos: { scores: { 'u1-2': { accuracy: 85, at: 20 } }, days: ['2026-12-26'], resetAt: 0 },
              version: 4,
              actualizado: 'now',
            },
          })
        }
        return jsonResponse(200, { datos: body.datos, version: body.version + 1, actualizado: 'now' })
      }
      return jsonResponse(200, { datos: null, version: 0, actualizado: null })
    })

    const client = new SyncClient({ fetchImpl: fetchMock, storage: mem, debounceMs: 10000 })
    client.notifyLocalChange(store.progress)
    const ok = await client.syncNow()
    expect(ok).toBe(true)
    expect(putBodies.length).toBe(2)
    expect(putBodies[1].version).toBe(4)
    expect(putBodies[1].scores['u1-1']?.accuracy).toBe(90)
    expect(putBodies[1].scores['u1-2']?.accuracy).toBe(85)
    expect(store.progress.scores['u1-1']?.accuracy).toBe(90)
    expect(store.progress.scores['u1-2']?.accuracy).toBe(85)
  })

  it('discards expired token on load and on 401 while keeping local progress intact', async () => {
    const expired = new Date(Date.now() - 60_000).toISOString()
    mem.setItem(SESSION_KEY, JSON.stringify({ token: 'old', expira: expired, usuario: 'ana', nombre: 'Ana' }))
    const fetchMock = vi.fn<typeof fetch>()
    const clientExpired = new SyncClient({ fetchImpl: fetchMock, storage: mem })
    expect(clientExpired.getSession()).toBeNull()
    expect(mem.getItem(SESSION_KEY)).toBeNull()
    expect(clientExpired.snapshot().kind).toBe('expired')
    expect(fetchMock).not.toHaveBeenCalled()

    // 401 durante sincronización borra token y conserva progreso local.
    const valid = new Date(Date.now() + 3600_000).toISOString()
    mem.setItem(SESSION_KEY, JSON.stringify({ token: 'revoked', expira: valid, usuario: 'ana', nombre: 'Ana' }))
    store.switchProgressScope('ana', { scores: { 'u1-1': { accuracy: 92, at: 10 } }, days: ['2026-12-26'], resetAt: 0 })
    const fetch401 = vi.fn<typeof fetch>(async () => jsonResponse(401, { detail: 'expired' }))
    const client401 = new SyncClient({ fetchImpl: fetch401, storage: mem })
    const ok = await client401.pullMergeAndPush()
    expect(ok).toBe(false)
    expect(mem.getItem(SESSION_KEY)).toBeNull()
    expect(client401.snapshot().kind).toBe('expired')
    expect(store.readAccountProgress('ana').scores['u1-1']?.accuracy).toBe(92)
  })

  it('keeps accounts separated on shared devices and asks before merging anonymous progress', async () => {
    // Progreso anónimo previo en el dispositivo.
    store.switchProgressScope(null, { scores: { 'u1-1': { accuracy: 77, at: 10 } }, days: ['2026-12-24'], resetAt: 0 })

    const futureExp = new Date(Date.now() + 3600_000).toISOString()
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input)
      if (url.endsWith('/auth/login')) {
        const body = JSON.parse(String(init?.body))
        return jsonResponse(200, {
          token: `tok-${body.usuario}`,
          tipo: 'bearer',
          expira: futureExp,
          usuario: { usuario: body.usuario, nombre: body.usuario.toUpperCase() },
        })
      }
      if (url.endsWith('/yo')) return jsonResponse(200, { usuario: 'a', nombre: 'A' })
      if (url.endsWith('/piano/progreso') && init?.method === 'PUT') {
        const body = JSON.parse(String(init.body))
        return jsonResponse(200, { datos: body.datos, version: body.version + 1, actualizado: 'now' })
      }
      return jsonResponse(200, { datos: null, version: 0, actualizado: null })
    })

    const client = new SyncClient({ fetchImpl: fetchMock, storage: mem })
    const loginA = await client.login('ana', 'pw')
    expect(loginA.ok && loginA.needsAnonChoice).toBe(true)

    // Elegir "No, dejarlo aparte" no mezcla el progreso anónimo en ana.
    await client.resolveAnonProgress(false)
    expect(store.progress.scores['u1-1']).toBeUndefined()
    expect(store.readAnonymousProgress().scores['u1-1']?.accuracy).toBe(77)

    store.recordScore('u2-1', 99)
    await client.logout(true)
    expect(store.progress.scores['u2-1']).toBeUndefined()
    expect(store.progress.scores['u1-1']?.accuracy).toBe(77)

    // Entra otra persona y elige "Sí, sumarlo": solo se une lo anónimo, NUNCA lo de ana.
    const loginB = await client.login('luis', 'pw')
    expect(loginB.ok && loginB.needsAnonChoice).toBe(true)
    await client.resolveAnonProgress(true)
    expect(store.progress.scores['u1-1']?.accuracy).toBe(77)
    expect(store.progress.scores['u2-1']).toBeUndefined()
    expect(mem.getItem(progressKeyForUser('ana'))).toContain('"u2-1"')
    expect(mem.getItem(progressKeyForUser('luis'))).not.toContain('"u2-1"')
  })

  it('does not re-offer already merged anonymous progress to the same or another account until new anonymous progress is added', async () => {
    store.switchProgressScope(null, { scores: { 'u1-1': { accuracy: 77, at: 10 } }, days: ['2026-12-24'], resetAt: 0 })

    const futureExp = new Date(Date.now() + 3600_000).toISOString()
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input)
      if (url.endsWith('/auth/login')) {
        const body = JSON.parse(String(init?.body))
        return jsonResponse(200, {
          token: `tok-${body.usuario}`,
          tipo: 'bearer',
          expira: futureExp,
          usuario: { usuario: body.usuario, nombre: body.usuario.toUpperCase() },
        })
      }
      if (url.endsWith('/yo')) return jsonResponse(200, { usuario: 'a', nombre: 'A' })
      if (url.endsWith('/piano/progreso') && init?.method === 'PUT') {
        const body = JSON.parse(String(init.body))
        return jsonResponse(200, { datos: body.datos, version: body.version + 1, actualizado: 'now' })
      }
      return jsonResponse(200, { datos: null, version: 0, actualizado: null })
    })

    const client = new SyncClient({ fetchImpl: fetchMock, storage: mem })

    // Primera cuenta suma el progreso sin cuenta.
    const first = await client.login('ana', 'pw')
    expect(first.ok && first.needsAnonChoice).toBe(true)
    await client.resolveAnonProgress(true)
    expect(store.progress.scores['u1-1']?.accuracy).toBe(77)
    // El progreso sin cuenta NO se borra del dispositivo.
    expect(store.readAnonymousProgress().scores['u1-1']?.accuracy).toBe(77)

    // Al volver a entrar con la misma cuenta, no vuelve a preguntar.
    await client.logout(true)
    const secondSame = await client.login('ana', 'pw')
    expect(secondSame.ok && secondSame.needsAnonChoice).toBe(false)

    // Al entrar otra cuenta distinta, tampoco se lo ofrece.
    await client.logout(true)
    const secondOther = await client.login('luis', 'pw')
    expect(secondOther.ok && secondOther.needsAnonChoice).toBe(false)
    expect(store.progress.scores['u1-1']).toBeUndefined()

    // Si luego se juega sin cuenta y hay progreso nuevo, vuelve a preguntar.
    await client.logout(true)
    store.recordScore('u1-2', 88)
    const withNewAnon = await client.login('luis', 'pw')
    expect(withNewAnon.ok && withNewAnon.needsAnonChoice).toBe(true)
    await client.resolveAnonProgress(true)
    expect(store.progress.scores['u1-2']?.accuracy).toBe(88)

    // Una vez sumado ese nuevo progreso, tampoco vuelve a preguntar.
    await client.logout(true)
    const afterNewMerge = await client.login('luis', 'pw')
    expect(afterNewMerge.ok && afterNewMerge.needsAnonChoice).toBe(false)
  })

  it('warns on logout when pending upload fails and syncs cleared progress resetAt', async () => {
    const futureExp = new Date(Date.now() + 3600_000).toISOString()
    mem.setItem(SESSION_KEY, JSON.stringify({ token: 'tok', expira: futureExp, usuario: 'ana', nombre: 'Ana' }))
    store.switchProgressScope('ana', { scores: { 'u1-1': { accuracy: 80, at: 10 } }, days: [], resetAt: 0 })

    let failNetwork = true
    let lastPutResetAt = 0
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      if (failNetwork) throw new TypeError('offline')
      if (String(input).endsWith('/auth/logout')) return new Response(null, { status: 204 })
      if (String(input).endsWith('/piano/progreso') && init?.method === 'PUT') {
        const body = JSON.parse(String(init.body))
        lastPutResetAt = body.datos.resetAt
        return jsonResponse(200, { datos: body.datos, version: body.version + 1, actualizado: 'now' })
      }
      return jsonResponse(200, { datos: null, version: 0, actualizado: null })
    })

    const client = new SyncClient({ fetchImpl: fetchMock, storage: mem, backoffMs: [10000], debounceMs: 10000 })
    store.clearProgress()
    client.notifyLocalChange(store.progress)
    const blocked = await client.logout(false)
    expect(blocked.ok).toBe(false)
    expect(client.getSession()).not.toBeNull()

    failNetwork = false
    const uploaded = await client.syncNow()
    expect(uploaded).toBe(true)
    expect(lastPutResetAt).toBeGreaterThan(0)

    const out = await client.logout(false)
    expect(out.ok).toBe(true)
    expect(client.getSession()).toBeNull()
  })

  it('skips API requests in public/sw.js', () => {
    const sw = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8')
    expect(sw).toContain(API_BASE)
    expect(sw).toContain('/mis-api/')
    expect(sw).toContain('origin !== self.location.origin')
  })

  it('registers a new account on 201, supports optional nombre, follows anon merge flow, and never stores password', async () => {
    store.switchProgressScope(null, { scores: { 'u1-1': { accuracy: 82, at: 15 } }, days: ['2026-12-25'], resetAt: 0 })
    const futureExp = new Date(Date.now() + 3600_000).toISOString()
    const calls: { url: string; init?: RequestInit }[] = []
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input)
      calls.push({ url, init })
      if (url === `${API_BASE}/auth/registro`) {
        return jsonResponse(201, {
          token: 'tok-reg-1',
          tipo: 'bearer',
          expira: futureExp,
          usuario: { usuario: 'piano_kid', nombre: 'Pepe' },
        })
      }
      if (url === `${API_BASE}/yo`) return jsonResponse(200, { usuario: 'piano_kid', nombre: 'Pepe' })
      if (url === `${API_BASE}/piano/progreso` && init?.method === 'PUT') {
        const body = JSON.parse(String(init.body))
        return jsonResponse(200, { datos: body.datos, version: body.version + 1, actualizado: 'now' })
      }
      return jsonResponse(200, { datos: null, version: 0, actualizado: null })
    })

    const client = new SyncClient({ fetchImpl: fetchMock, storage: mem })
    const res = await client.register({ usuario: 'piano_kid', nombre: 'Pepe', clave: 'clave-larga-segura' })
    expect(res.ok).toBe(true)
    if (res.ok) expect(res.needsAnonChoice).toBe(true)

    expect(calls[0].url).toBe(`${API_BASE}/auth/registro`)
    expect(calls[0].init?.method).toBe('POST')
    expect(calls[0].init?.credentials).toBe('omit')
    expect(new Headers(calls[0].init?.headers).get('Authorization')).toBeNull()
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({
      usuario: 'piano_kid',
      clave: 'clave-larga-segura',
      nombre: 'Pepe',
    })

    await client.resolveAnonProgress(true)
    expect(store.progress.scores['u1-1']?.accuracy).toBe(82)
    expect([...mem.data.values()].join(' ')).not.toContain('clave-larga-segura')
  })

  it('handles register errors 409, 422, 429, 403, and 404 clearly', async () => {
    const cases: Array<{ status: number; headers?: Record<string, string>; expected: RegExp }> = [
      { status: 409, expected: /ya existe/i },
      { status: 422, expected: /revisa los datos/i },
      { status: 429, headers: { 'Retry-After': '120' }, expected: /demasiados registros.*2 minutos/i },
      { status: 429, expected: /prueba en unos 15 minutos/i },
      { status: 403, expected: /cerrado/i },
      { status: 404, expected: /crear cuentas aún no está disponible\. prueba más tarde/i },
    ]
    for (const c of cases) {
      const fetchMock = vi.fn<typeof fetch>(async () => jsonResponse(c.status, { detail: 'err' }, c.headers))
      const client = new SyncClient({ fetchImpl: fetchMock, storage: mem })
      const res = await client.register({ usuario: 'nuevo_1', clave: 'clave-larga-segura' })
      expect(res.ok).toBe(false)
      if (!res.ok) {
        expect(res.status).toBe(c.status)
        expect(res.message).toMatch(c.expected)
      }
      expect(mem.getItem(SESSION_KEY)).toBeNull()
    }
  })

  it('validates mismatched passwords, username rules, password length, and prevents double submit', async () => {
    const badUser = validateRegistrationForm({
      usuario: 'ño',
      clave: 'password123',
      confirmar: 'password123',
    })
    expect(badUser.ok).toBe(false)
    expect(badUser.errors.usuario).toBeTruthy()

    const mismatch = validateRegistrationForm({
      usuario: 'teclas.1',
      clave: 'password123',
      confirmar: 'password456',
    })
    expect(mismatch.ok).toBe(false)
    expect(mismatch.errors.confirmar).toMatch(/no coinciden/i)

    const shortPass = validateRegistrationForm({
      usuario: 'teclas.1',
      clave: '123',
      confirmar: '123',
    })
    expect(shortPass.ok).toBe(false)
    expect(shortPass.errors.clave).toMatch(/8 y 128/)

    const chgMismatch = validatePasswordChangeForm({
      actual: 'vieja1234',
      nueva: 'nueva1234',
      confirmar: 'otra12345',
    })
    expect(chgMismatch.ok).toBe(false)
    expect(chgMismatch.errors.confirmar).toMatch(/no coinciden/i)

    // Doble envío simultáneo solo hace una petición de red.
    let resolveFetch!: (res: Response) => void
    const futureExp = new Date(Date.now() + 3600_000).toISOString()
    const fetchMock = vi.fn<typeof fetch>((input) => {
      if (String(input).endsWith('/auth/registro')) {
        return new Promise<Response>((resolve) => {
          resolveFetch = resolve
        })
      }
      return Promise.resolve(jsonResponse(200, { datos: null, version: 0, actualizado: null }))
    })
    const client = new SyncClient({ fetchImpl: fetchMock, storage: mem })
    const p1 = client.register({ usuario: 'doble_1', clave: 'password123' })
    const p2 = client.register({ usuario: 'doble_1', clave: 'password123' })
    const r2 = await p2
    expect(r2.ok).toBe(false)
    resolveFetch(
      jsonResponse(201, {
        token: 'tok-ok',
        tipo: 'bearer',
        expira: futureExp,
        usuario: { usuario: 'doble_1', nombre: 'doble_1' },
      }),
    )
    const r1 = await p1
    expect(r1.ok).toBe(true)
    expect(fetchMock.mock.calls.filter(([u]) => String(u).endsWith('/auth/registro')).length).toBe(1)
  })

  it('changes password on 204 and keeps session active on 403', async () => {
    const futureExp = new Date(Date.now() + 3600_000).toISOString()
    mem.setItem(SESSION_KEY, JSON.stringify({ token: 'tok-abc', expira: futureExp, usuario: 'ana', nombre: 'Ana' }))
    let status = 403
    const calls: { url: string; init?: RequestInit }[] = []
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      calls.push({ url: String(input), init })
      if (status === 204) return new Response(null, { status: 204 })
      return jsonResponse(403, { detail: 'wrong password' })
    })
    const client = new SyncClient({ fetchImpl: fetchMock, storage: mem })

    const bad = await client.changePassword('mal-actual', 'nueva-clave-123')
    expect(bad.ok).toBe(false)
    if (!bad.ok) {
      expect(bad.status).toBe(403)
      expect(bad.message).toMatch(/no es correcta/i)
    }
    // Un 403 NO cierra la sesión.
    expect(client.getSession()?.usuario).toBe('ana')
    expect(mem.getItem(SESSION_KEY)).not.toBeNull()

    status = 204
    const good = await client.changePassword('actual-ok', 'nueva-clave-123')
    expect(good.ok).toBe(true)
    expect(calls[1].url).toBe(`${API_BASE}/auth/cambiar-clave`)
    expect(calls[1].init?.method).toBe('POST')
    expect(calls[1].init?.credentials).toBe('omit')
    expect(new Headers(calls[1].init?.headers).get('Authorization')).toBe('Bearer tok-abc')
    expect(JSON.parse(String(calls[1].init?.body))).toEqual({ actual: 'actual-ok', nueva: 'nueva-clave-123' })
    expect([...mem.data.values()].join(' ')).not.toContain('nueva-clave-123')
  })

  it('keeps session on deleteAccount 403, and on 204 removes local account copy and restores anonymous progress', async () => {
    // Progreso sin cuenta previo en el dispositivo.
    store.switchProgressScope(null, { scores: { 'u1-1': { accuracy: 70, at: 5 } }, days: ['2026-12-20'], resetAt: 0 })
    // Sesión y copia local de la cuenta ana.
    const futureExp = new Date(Date.now() + 3600_000).toISOString()
    mem.setItem(SESSION_KEY, JSON.stringify({ token: 'tok-del', expira: futureExp, usuario: 'ana', nombre: 'Ana' }))
    store.switchProgressScope('ana', { scores: { 'u2-1': { accuracy: 96, at: 20 } }, days: ['2026-12-26'], resetAt: 0 })
    mem.setItem(syncMetaKey('ana'), JSON.stringify({ version: 3, dirty: false, lastSyncAt: 123 }))

    let status = 403
    const calls: { url: string; init?: RequestInit }[] = []
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      calls.push({ url: String(input), init })
      if (status === 204) return new Response(null, { status: 204 })
      return jsonResponse(403, { detail: 'wrong password' })
    })
    const client = new SyncClient({ fetchImpl: fetchMock, storage: mem })

    const bad = await client.deleteAccount('clave-mal')
    expect(bad.ok).toBe(false)
    if (!bad.ok) expect(bad.status).toBe(403)
    expect(client.getSession()?.usuario).toBe('ana')
    expect(mem.getItem(progressKeyForUser('ana'))).not.toBeNull()

    status = 204
    const ok = await client.deleteAccount('clave-ok')
    expect(ok.ok).toBe(true)
    expect(calls[1].url).toBe(`${API_BASE}/yo`)
    expect(calls[1].init?.method).toBe('DELETE')
    expect(calls[1].init?.credentials).toBe('omit')
    expect(new Headers(calls[1].init?.headers).get('Authorization')).toBe('Bearer tok-del')
    expect(JSON.parse(String(calls[1].init?.body))).toEqual({ clave: 'clave-ok' })

    // Limpieza local de la cuenta y regreso al progreso sin cuenta (intacto).
    expect(client.getSession()).toBeNull()
    expect(mem.getItem(SESSION_KEY)).toBeNull()
    expect(mem.getItem(progressKeyForUser('ana'))).toBeNull()
    expect(mem.getItem(syncMetaKey('ana'))).toBeNull()
    expect(store.getActiveUser()).toBeNull()
    expect(store.progress.scores['u1-1']?.accuracy).toBe(70)
    expect(store.progress.scores['u2-1']).toBeUndefined()
  })

  it('includes required account creation copy and removes admin-only creation text', () => {
    const mainSrc = readFileSync(new URL('../src/app/main.ts', import.meta.url), 'utf8')
    expect(mainSrc).not.toContain('la cuenta la crea el administrador')
    expect(mainSrc).not.toContain('La cuenta la crea el administrador')
    expect(mainSrc).toContain('Guarda bien tu contraseña: como no pedimos correo, solo el administrador puede cambiarla si la olvidas.')
    expect(mainSrc).toContain('Pide ayuda a un adulto para crear tu cuenta.')
    expect(mainSrc).toContain('autocomplete="new-password"')
    expect(mainSrc).toContain('autocomplete="username"')
  })

  it('allows display names up to 40 characters and rejects 41 characters', () => {
    const ok40 = 'a'.repeat(40)
    const bad41 = 'a'.repeat(41)
    expect(validateDisplayName(ok40)).toBeNull()
    expect(validateDisplayName(` ${ok40} `)).toBeNull()
    expect(validateDisplayName(bad41)).toContain('40 caracteres')
    expect(
      validateRegistrationForm({
        usuario: 'teclas_1',
        nombre: ok40,
        clave: 'password123',
        confirmar: 'password123',
      }).ok,
    ).toBe(true)
    const reg41 = validateRegistrationForm({
      usuario: 'teclas_1',
      nombre: bad41,
      clave: 'password123',
      confirmar: 'password123',
    })
    expect(reg41.ok).toBe(false)
    expect(reg41.errors.nombre).toContain('40 caracteres')
  })
})
