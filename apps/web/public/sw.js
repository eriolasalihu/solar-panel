/*
 * ACE Terreni service worker: the app shell works without a connection
 * (SPEC §7.5). Hashed build files (/assets/*) are kept for good once
 * seen; page loads go to the network first and fall back to the cached
 * index.html; the reporter's own Terreni reads and the photo thumbnails
 * are served stale-while-revalidate. Everything else (writes, the rest of
 * the API) goes to the network untouched. A plain file, no build step:
 * the Content-Security-Policy (vercel.json) allows only scripts served
 * by the app itself.
 */
const VERSION = 'terreni-v1';
const SHELL = `${VERSION}-shell`;
const ASSETS = `${VERSION}-assets`;
const DATA = `${VERSION}-data`;
const SHELL_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/terreni.webmanifest',
  '/favicon.svg',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png',
  '/color-scheme.js',
];
/** GET reads worth keeping for the field (the phone's own project). */
const DATA_PATHS = [
  '/api/terreni/my/',
  '/api/terreni/me',
  '/api/terreni/template',
  '/api/terreni/photos/',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll(SHELL_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !key.startsWith(VERSION))
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

const isData = (url) =>
  DATA_PATHS.some((path) => url.pathname.startsWith(path));

const networkFirst = async (request, cacheName, fallbackUrl) => {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch (error) {
    const cached =
      (await cache.match(request)) ||
      (fallbackUrl ? await cache.match(fallbackUrl) : undefined);
    if (cached) return cached;
    throw error;
  }
};

const cacheFirst = async (request, cacheName) => {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
};

const staleWhileRevalidate = async (request, cacheName) => {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const refresh = fetch(request)
    .then((response) => {
      if (response.ok) cache.put(request, response.clone());
      return response;
    })
    .catch(() => undefined);
  if (cached) {
    refresh.catch(() => undefined);
    return cached;
  }
  const fresh = await refresh;
  if (fresh) return fresh;
  return new Response('', { status: 503, statusText: 'Offline' });
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, SHELL, '/index.html'));
    return;
  }
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(request, ASSETS));
    return;
  }
  if (isData(url)) {
    event.respondWith(staleWhileRevalidate(request, DATA));
    return;
  }
  if (url.pathname.startsWith('/api/')) return;
  // Icons, the manifest, fonts bundled by Vite outside /assets.
  event.respondWith(staleWhileRevalidate(request, SHELL));
});

// Background Sync (Chrome): wake the open pages so they flush their queue.
self.addEventListener('sync', (event) => {
  if (event.tag !== 'terreni-queue') return;
  event.waitUntil(
    self.clients
      .matchAll({ includeUncontrolled: true, type: 'window' })
      .then((clients) =>
        clients.forEach((client) =>
          client.postMessage({ type: 'terreni-sync' }),
        ),
      ),
  );
});

// Logout: forget the cached reads of the person who left.
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'terreni-clear-data') {
    event.waitUntil(caches.delete(DATA));
  }
});
