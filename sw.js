// Caches the app so it opens offline once installed.
const CACHE = 'screenrec-20261129-1';
const ASSETS = ["./app-theme.css", "./app-ui.js", "./auth-config.js", "./auth-guard.js", "./video-share.js", "./", "./clipstore.js", "./editor.css", "./editor.html", "./editor.js", "./gate-processor.js", "./hub.css", "./i18n.js", "./icons/icon128.png", "./icons/icon16.png", "./icons/icon192.png", "./icons/icon32.png", "./icons/icon48.png", "./icons/icon512.png", "./index.html", "./manifest.webmanifest", "./pwa.js", "./recorder.css", "./recorder.html", "./recorder.js", "./room.css", "./room.html", "./room.js", "./timer-worker.js"];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  // Prefer the latest deployed app files; use the cache only when offline.
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(e.request);
      if (response && response.ok) await cache.put(e.request, response.clone());
      return response;
    } catch (_) {
      const cached = await cache.match(e.request, { ignoreSearch: true });
      if (cached) return cached;
      throw new Error('This page is not available offline.');
    }
  })());
});
