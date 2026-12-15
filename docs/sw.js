// Version each complete offline release. Only this app's cache is managed here.
const prefix = 'logicbench:' + self.registration.scope + ':'
const cacheName = prefix + 'v4'
const root = self.registration.scope
const shell = [
  'index.html', 'app.css', 'install.js', 'engine.js', 'examples.js',
  'verify.js', 'board.js', 'customize.js', 'app.js', 'manifest.webmanifest',
  'icons/app-192.png', 'icons/app-512.png', 'icons/maskable-512.png',
  'icons/touch-180.png',
].map((path) => new URL(path, root).href)

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName)
    await cache.addAll(shell.map((url) => new Request(url, { cache: 'reload' })))
    // Serve the new release on the next navigation without reloading a live bench.
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter((k) => k.startsWith(prefix) && k !== cacheName)
      .map((k) => caches.delete(k)))
    await self.clients.claim()
  })())
})

// Both the launcher and direct index links resolve to the same offline shell.
self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  url.search = ''
  url.hash = ''
  const key = url.href === root ? shell[0] : url.href
  if (!shell.includes(key)) return
  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    return (await cache.match(key)) || fetch(request)
  })())
})
