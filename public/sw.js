// Primero la red, para tener siempre la última versión; sin conexión, la copia.
const CACHE = 'teclas-1'

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith('http')) return
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const copy = response.clone()
        event.waitUntil(caches.open(CACHE).then((cache) => cache.put(event.request, copy)))
        return response
      })
      .catch(async () => (await caches.match(event.request)) ?? Response.error()),
  )
})
