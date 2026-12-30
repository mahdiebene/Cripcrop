// cache.mjs supplies the build-specific version and file list above this code.
const belongsToGame = (key) => /^cripcrop-\d+$/.test(key)
const assetPath = new URL('assets/', self.registration.scope).pathname

async function installGame() {
  try {
    const cache = await caches.open(version)
    await cache.addAll(
      files.map((url) => new Request(url, { cache: 'reload' })),
    )
    await self.skipWaiting()
  } catch (error) {
    // Keep serving the previous game if the network drops during an update.
    await caches.delete(version)
    throw error
  }
}

async function activateGame() {
  // A navigation can have the old HTML in hand when we claim its tab.
  // Hold on to one complete predecessor for those in-flight asset requests.
  const previous = (await caches.keys()).filter(
    (k) => belongsToGame(k) && k !== version,
  )
  let retained = false
  for (const key of previous.reverse()) {
    if (!retained && (await caches.match('./index.html', { cacheName: key }))) {
      retained = true
    } else {
      await caches.delete(key)
    }
  }
  await self.clients.claim()
}

async function serve(request, url) {
  const options = { cacheName: version, ignoreSearch: true }
  const current = await caches.match(request, options)
  if (current) return current
  // Only Vite's content-hashed assets may fall back to the earlier cache.
  // HTML and navigations must always use the current release.
  if (url.pathname.startsWith(assetPath)) {
    for (const key of await caches.keys()) {
      if (!belongsToGame(key) || key === version) continue
      const previous = await caches.match(request, {
        ...options,
        cacheName: key,
      })
      if (previous) return previous
    }
  }
  return fetch(request)
}

self.oninstall = (event) => event.waitUntil(installGame())
self.onactivate = (event) => event.waitUntil(activateGame())
self.onfetch = (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    url.pathname.endsWith('.apk')
  )
    return
  event.respondWith(serve(request, url))
}
