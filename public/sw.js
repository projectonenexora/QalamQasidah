/**
 * Service Worker vanilla JavaScript untuk QASIDAH STUDIO (PWA-2).
 *
 * Strategi:
 * - Precache app shell statis saat install.
 * - Network-first untuk navigasi dokumen dengan fallback offline ke /index.html.
 * - Cache-first untuk aset build ber-hash dan aset statis shell.
 * - Cache versioning aman: menghapus hanya cache lama berawalan "qasidah-".
 * - Tidak menyentuh IndexedDB dan tidak meng-cache data pribadi pengguna.
 * - Pembaruan dikendalikan pengguna melalui pesan { type: 'SKIP_WAITING' }.
 */

const CACHE_VERSION = 'v1';
const SHELL_CACHE = `qasidah-shell-${CACHE_VERSION}`;
const ASSET_CACHE = `qasidah-assets-${CACHE_VERSION}`;
const ACTIVE_CACHES = new Set([SHELL_CACHE, ASSET_CACHE]);

const APP_SHELL_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/assets/logo.svg',
  '/assets/icon-192.png',
  '/assets/icon-512.png',
];

function isCacheableResponse(response) {
  return Boolean(response && response.ok && response.type === 'basic');
}

function isSameOriginGet(request) {
  if (request.method !== 'GET') return false;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return false;
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
  return true;
}

function isPrivateOrDynamicPath(url) {
  // Jangan cache endpoint API atau URL dengan query string dinamis.
  if (url.pathname.startsWith('/api/')) return true;
  if (url.search && url.search.length > 0) return true;
  return false;
}

function isVersionedAsset(url) {
  return (
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/fonts/')
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(APP_SHELL_URLS))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('qasidah-') && !ACTIVE_CACHES.has(key))
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (!isSameOriginGet(request)) return;

  const url = new URL(request.url);
  if (isPrivateOrDynamicPath(url)) return;

  // 1. Navigasi halaman: Network-first, fallback ke cached app shell saat offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (isCacheableResponse(response)) {
            const copy = response.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put('/index.html', copy));
          }
          return response;
        })
        .catch(() => caches.match('/index.html'))
    );
    return;
  }

  // 2. Aset build ber-hash & font lokal: Cache-first.
  if (isVersionedAsset(url)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (isCacheableResponse(response)) {
            const copy = response.clone();
            caches.open(ASSET_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        });
      })
    );
    return;
  }

  // 3. Aset app shell lain yang sudah di-precache (mis. manifest.webmanifest).
  if (APP_SHELL_URLS.includes(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request))
    );
  }
});
