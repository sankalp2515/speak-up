/*
 * Speak Up offline service worker (JR-04), scope /app/.
 * - Navigations: network first, cached app page when offline.
 * - Built assets (/assets/*, content-hashed): cache first, filled on first use.
 * - Google Fonts: stale-while-revalidate.
 * Conversation content is never cached here: it never leaves the page or IndexedDB.
 */
const CACHE = 'speakup-app-v2';
const SHELL = ['/app/', '/app/manifest.webmanifest', '/favicon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const put = (req, res) => caches.open(CACHE).then((c) => c.put(req, res));

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (req.mode === 'navigate' && url.origin === location.origin && url.pathname.startsWith('/app')) {
    event.respondWith(
      fetch(req)
        .then((res) => { if (res.ok) put('/app/', res.clone()); return res; })
        .catch(() => caches.match('/app/').then((r) => r || Response.error())),
    );
    return;
  }

  if (url.origin === location.origin && url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => { if (res.ok) put(req, res.clone()); return res; })),
    );
    return;
  }

  // Fonts: cache-first with a safe fallback (never resolve with undefined).
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req)
        .then((res) => { if (res.ok || res.type === 'opaque') put(req, res.clone()); return res; })
        .catch(() => Response.error())),
    );
  }
});
