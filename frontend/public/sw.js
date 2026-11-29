// RESPONDA Community Care Service Worker
// Caches static app shell + unauthenticated public protocol definitions.
// NEVER caches /api/v1/auth, /api/v1/cases, /api/v1/community/patients, /api/v1/community/images, or tokens.

const SHELL_CACHE = 'responda-shell-v1';
const PROTOCOL_CACHE = 'responda-protocols-v1';

const SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_ASSETS).catch(() => {})),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== SHELL_CACHE && key !== PROTOCOL_CACHE)
          .map((key) => caches.delete(key)),
      ),
    ),
  );
  self.clients.claim();
});

function isPublicProtocolRequest(url) {
  return url.pathname === '/api/v1/community/protocols';
}

function isSensitiveApi(url) {
  return url.pathname.startsWith('/api/');
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Stale-while-revalidate ONLY for public, non-PII protocol definitions
  if (isPublicProtocolRequest(url)) {
    event.respondWith(
      caches.open(PROTOCOL_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              cache.put(request, response.clone());
            }
            return response;
          })
          .catch(() => cached);
        return cached || networkPromise;
      }),
    );
    return;
  }

  // Never cache any other API responses (auth, patients, cases, images, referrals)
  if (isSensitiveApi(url)) {
    return;
  }

  // Navigation requests: network-first, fallback to cached index.html for offline SPA routing
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(SHELL_CACHE).then((cache) => cache.put('/index.html', copy)).catch(() => {});
          return response;
        })
        .catch(async () => (await caches.match('/index.html')) || (await caches.match('/'))),
    );
    return;
  }

  // Static assets (JS/CSS/SVG/images): cache-first with background refresh
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) {
        fetch(request)
          .then((res) => {
            if (res && res.ok) {
              caches.open(SHELL_CACHE).then((cache) => cache.put(request, res));
            }
          })
          .catch(() => {});
        return cached;
      }
      return fetch(request).then((res) => {
        if (res && res.ok && (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/images/'))) {
          const copy = res.clone();
          caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy));
        }
        return res;
      });
    }),
  );
});
