const CACHE_PREFIX = 'smart-cube-coach-shell'
const BUILD = 'dev'
const BUILD_ASSETS = []
const CACHE = `${CACHE_PREFIX}-${BUILD}`
const BASE = new URL('./', self.location.href).pathname
const path = (value) => new URL(value, self.registration.scope).pathname
const INDEX = path('index.html')
const SHELL = ['', 'index.html', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'maskable.svg', 'offline.svg'].map(path)

async function precache() {
  const cache = await caches.open(CACHE)
  const response = await fetch(INDEX, { cache: 'no-cache' })
  if (!response.ok) throw new Error(`The page answered ${response.status}`)
  const html = await response.clone().text()
  await cache.put(INDEX, response)
  const assets = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
    .map((match) => new URL(match[1], self.location.origin))
    .filter((url) => url.origin === self.location.origin)
    .map((url) => `${url.pathname}${url.search}`)
  await Promise.allSettled([...new Set([...SHELL, ...assets])].map((asset) => cache.add(asset)))
  // A file of the build that is missing stops the update: the version before stays, and the browser tries again.
  await Promise.all(BUILD_ASSETS.map(async (asset) => await cache.match(path(asset)) ?? cache.add(path(asset))))
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim()))
})

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith(`${BASE}api/reco`)) return
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then((response) => {
      // A sign-in redirect or an error page must not replace the page the app opens with offline.
      if (response.ok) {
        const copy = response.clone()
        void caches.open(CACHE).then((cache) => cache.put(INDEX, copy))
      }
      return response
    }).catch(() => caches.match(INDEX)))
    return
  }
  event.respondWith(caches.match(request).then((cached) => cached ?? fetch(request).then((response) => {
    // Clone before returning, not inside the cache callback: by the time that callback
    // runs the returned response has already been read and its body is gone, which threw
    // "Failed to execute 'clone' on 'Response': Response body is already used" on every
    // cacheable request. Same order the navigate branch above uses.
    if (response.ok) {
      const copy = response.clone()
      void caches.open(CACHE).then((cache) => cache.put(request, copy))
    }
    return response
  })))
})
