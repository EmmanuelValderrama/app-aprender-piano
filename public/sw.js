// Primero la red, para tener siempre la última versión; sin conexión, la copia.
const CACHE = 'teclas-2'
const API_PREFIX = 'https://rasverypy.tail5b39c3.ts.net/mis-api'

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || !request.url.startsWith('http')) return
  // Nunca interceptar ni guardar en caché peticiones a la API o de otro origen.
  if (request.url.startsWith(API_PREFIX) || request.url.includes('/mis-api/')) return
  try {
    if (new URL(request.url).origin !== self.location.origin) return
  } catch {
    return
  }
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && response.type === 'basic') {
          const copy = response.clone()
          event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)))
        }
        return response
      })
      .catch(async () => (await caches.match(request)) ?? Response.error()),
  )
})
