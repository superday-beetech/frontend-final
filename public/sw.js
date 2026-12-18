const CACHE_NAME = 'acn-erp-shell-v1'
const APP_SCOPE = self.registration.scope
const APP_ENTRY = new URL('index.html', APP_SCOPE).toString()

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME)
    try {
      const response = await fetch(new Request(APP_ENTRY, { cache: 'reload' }))
      if (response.ok) {
        await cache.put(APP_ENTRY, response.clone())
        const html = await response.clone().text()
        const assets = [...html.matchAll(/(?:src|href)=["']([^"']*\/assets\/[^"']+)["']/g)]
          .map((match) => new URL(match[1], APP_ENTRY).toString())
        await Promise.all(assets.map(async (asset) => {
          try {
            const assetResponse = await fetch(asset, { cache: 'reload' })
            if (assetResponse.ok) await cache.put(asset, assetResponse)
          } catch {
            // A missing lazy chunk can be cached after it is first visited online.
          }
        }))

        // Vite's production manifest includes lazy POS routes and their chunks.
        try {
          const manifestUrl = new URL('.vite/manifest.json', APP_SCOPE).toString()
          const manifestResponse = await fetch(manifestUrl, { cache: 'reload' })
          if (manifestResponse.ok) {
            const manifest = await manifestResponse.json()
            const manifestAssets = new Set()
            for (const entry of Object.values(manifest)) {
              if (entry && typeof entry === 'object') {
                if (typeof entry.file === 'string') manifestAssets.add(entry.file)
                for (const file of [...(entry.css || []), ...(entry.assets || [])]) {
                  if (typeof file === 'string') manifestAssets.add(file)
                }
              }
            }
            await Promise.all([...manifestAssets].map(async (file) => {
              try {
                const assetUrl = new URL(file, APP_SCOPE).toString()
                const assetResponse = await fetch(assetUrl, { cache: 'reload' })
                if (assetResponse.ok) await cache.put(assetUrl, assetResponse)
              } catch {
                // Keep the install resilient if a nonessential asset is unavailable.
              }
            }))
          }
        } catch {
          // Manifest may be disabled on some deployments; runtime caching remains active.
        }
      }
    } catch {
      // First install may occur while the app shell is not reachable.
    }
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter((key) => key.startsWith('acn-erp-shell-') && key !== CACHE_NAME).map((key) => caches.delete(key)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // Never cache API, authentication, CSRF, uploads, or dynamic ERP data.
  if (/\/(api|auth|csrf|uploads)(\/|$)/i.test(url.pathname)) return

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request)
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME)
          await cache.put(APP_ENTRY, response.clone())
        }
        return response
      } catch {
        const cached = await caches.match(APP_ENTRY)
        return cached || new Response('Aplikasi ACN belum tersedia offline. Buka aplikasi sekali saat online terlebih dahulu.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        })
      }
    })())
    return
  }

  if (url.pathname.includes('/assets/')) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME)
      const cached = await cache.match(request)
      if (cached) return cached

      const response = await fetch(request)
      if (response.ok) await cache.put(request, response.clone())
      return response
    })())
  }
})
