const SHELL_CACHE = 'bbs-pwa-v4';
const ASSET_CACHE = 'bbs-assets-v1';
const SAMPLE_CACHE = 'bbs-samples-v1';
const MAX_CACHED_SAMPLES = 45;
const SHELL_ASSETS = ['/', '/index.html', '/manifest.webmanifest', '/bbs-icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const keep = new Set([SHELL_CACHE, ASSET_CACHE, SAMPLE_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function trimSampleCache(cache) {
  const keys = await cache.keys();
  if (keys.length > MAX_CACHED_SAMPLES) {
    const excess = keys.length - MAX_CACHED_SAMPLES;
    for (let i = 0; i < excess; i += 1) {
      await cache.delete(keys[i]);
    }
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 1. Cache-first for immutable audio samples with bounded LRU eviction
  if (url.pathname.startsWith('/samples/')) {
    event.respondWith(
      caches.open(SAMPLE_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        const res = await fetch(req);
        if (res.ok) {
          cache.put(req, res.clone()).then(() => trimSampleCache(cache));
        }
        return res;
      })
    );
    return;
  }

  // 2. Cache-first for content-hashed Vite JS/CSS bundles
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.open(ASSET_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        const res = await fetch(req);
        if (res.ok) {
          cache.put(req, res.clone());
        }
        return res;
      })
    );
    return;
  }

  // 3. Network-first for HTML shell & manifest so updates always appear immediately
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(SHELL_CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((cached) => cached || caches.match('/index.html')))
  );
});
