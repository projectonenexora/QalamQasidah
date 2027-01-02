/**
 * Service Worker vanilla JavaScript untuk QASIDAH STUDIO.
 * Mendukung baik root path ("/") maupun subpath GitHub Pages ("/QalamQasidah/").
 *
 * Strategi:
 * - Precache app shell statis saat install.
 * - Network-first untuk navigasi dokumen dengan fallback offline ke index.html.
 * - Cache-first untuk aset build ber-hash dan aset statis shell.
 * - Cache versioning aman: menghapus hanya cache lama berawalan "qasidah-".
 * - Tidak menyentuh IndexedDB dan tidak meng-cache data pribadi pengguna.
 */

const CACHE_VERSION = 'v31';
const SHELL_CACHE = `qasidah-shell-${CACHE_VERSION}`;
const ASSET_CACHE = `qasidah-assets-${CACHE_VERSION}`;
const ACTIVE_CACHES = new Set([SHELL_CACHE, ASSET_CACHE]);

const SCOPE_URL = new URL(self.registration.scope);
const BASE_PATH = SCOPE_URL.pathname.endsWith('/') ? SCOPE_URL.pathname : `${SCOPE_URL.pathname}/`;

const APP_SHELL_URLS = [
  BASE_PATH,
  `${BASE_PATH}index.html`,
  `${BASE_PATH}manifest.webmanifest`,
  `${BASE_PATH}assets/logo.svg`,
  `${BASE_PATH}assets/icon-192.png`,
  `${BASE_PATH}assets/icon-512.png`,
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
  if (url.pathname.includes('/api/')) return true;
  if (url.search && url.search.length > 0) return true;
  return false;
}

function isVersionedAsset(url) {
  return (
    url.pathname.startsWith(`${BASE_PATH}assets/`) ||
    url.pathname.startsWith(`${BASE_PATH}fonts/`)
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

  // 1. Navigasi halaman: Network-first, fallback ke cached index.html saat offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (isCacheableResponse(response)) {
            const copy = response.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put(`${BASE_PATH}index.html`, copy));
          }
          return response;
        })
        .catch(() => caches.match(`${BASE_PATH}index.html`))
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

  // 3. Aset app shell lain yang sudah di-precache.
  if (APP_SHELL_URLS.includes(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request))
    );
  }
});
