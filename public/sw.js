// Bump the version whenever cached content must be invalidated
// (v2 was the sticker-book design refresh; v3 completes the game list;
// v4 stops caching RSC payloads and pinning unhashed assets, and drops
// everything v3 stored under the old cache-everything rule).
const CACHE_NAME = 'kiply-v4';
// (v4 is kept for the creativity-mode release: it only adds the /create/*
// pages below to the precache, which a changed sw.js installs anyway.)

// Hashed build files are immutable, but every deploy adds new names and the
// old ones are never requested again. One full build is ~240 files (mostly
// font subsets), so this keeps roughly two builds' worth.
const MAX_STATIC_ENTRIES = 500;

// All seven games, not the four that happened to exist when this was written —
// three of them were unreachable offline.
const urlsToCache = [
  '/',
  '/games/math-pop',
  '/games/memory-match',
  '/games/word-hunt',
  '/games/color-touch',
  '/games/mole-math',
  '/games/sequence',
  '/games/shape-match',
  // Creativity mode (released 2026-12-11)
  '/create/math-pop',
  '/create/memory-match',
  '/create/word-hunt',
  '/create/color-touch',
  '/create/mole-math',
  '/create/sequence',
  '/create/shape-match',
  '/result',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    // Per-URL so one failure cannot abandon the whole precache
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        urlsToCache.map((url) =>
          cache.add(url).catch((error) => {
            console.warn('[sw] precache skipped', url, error);
          })
        )
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((cacheName) => cacheName !== CACHE_NAME)
          .map((cacheName) => caches.delete(cacheName))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;

  // Only same-origin GETs are ours. Returning without respondWith() hands the
  // request to the browser untouched: analytics beacons and server actions
  // (POST) never reach cache.put, and cross-origin requests are left alone.
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Network only, never cached:
  // - RSC payloads and router prefetches keep the same URL across deploys but
  //   carry the build id; a stale copy makes Next fall back to a full reload
  //   on every in-app navigation.
  // - /_vercel/* is Vercel Analytics, whose script must track Vercel's version.
  if (isRscRequest(request, url) || url.pathname.startsWith('/_vercel/')) return;

  // HTML navigations: network-first so deploys reach users immediately;
  // fall back to the cached page, then the home page, when offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      networkFirst(event, request).catch(() =>
        matchCache('/').then((home) => home || Response.error())
      )
    );
    return;
  }

  // Build output: cache-first (hashed filenames make these immutable)
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(cacheFirst(event, request));
    return;
  }

  // Everything else (manifest, icons, /images/*, generated icon/OG routes,
  // /_next/image) keeps the same URL when its content changes. Network-first
  // like navigations: always current online, last good copy offline.
  event.respondWith(networkFirst(event, request));
});

function isRscRequest(request, url) {
  return (
    url.searchParams.has('_rsc') ||
    request.headers.has('RSC') ||
    request.headers.has('Next-Router-Prefetch')
  );
}

function isCacheable(response) {
  return response && response.status === 200 && response.type === 'basic';
}

function matchCache(request) {
  return caches.open(CACHE_NAME).then((cache) => cache.match(request));
}

// Writes outlive the response via waitUntil, so the worker is not stopped
// before the entry lands.
function putInCache(event, request, response) {
  const write = caches
    .open(CACHE_NAME)
    .then((cache) => cache.put(request, response))
    .catch((error) => {
      console.warn('[sw] cache write failed', request.url, error);
    });
  event.waitUntil(write);
  return write;
}

// Rejects when offline and nothing is cached, so callers can fall back further.
function networkFirst(event, request) {
  return fetch(request)
    .then((response) => {
      if (isCacheable(response)) {
        putInCache(event, request, response.clone());
      }
      return response;
    })
    .catch((error) =>
      matchCache(request).then((cached) => {
        if (cached) return cached;
        throw error;
      })
    );
}

// Static URLs served or stored by this worker instance. The page loading right
// now needs them, so trimming never evicts them even if they are the oldest.
const usedStaticUrls = new Set();

function cacheFirst(event, request) {
  usedStaticUrls.add(request.url);
  return matchCache(request).then((cached) => {
    if (cached) return cached;
    return fetch(request).then((response) => {
      if (isCacheable(response)) {
        const write = putInCache(event, request, response.clone());
        event.waitUntil(write.then(trimStaticEntries));
      }
      return response;
    });
  });
}

// A page load stores many chunks at once; one trim pass covers them all.
let trimming = null;

function trimStaticEntries() {
  if (!trimming) {
    trimming = caches
      .open(CACHE_NAME)
      .then((cache) =>
        cache.keys().then((requests) => {
          // keys() lists entries in insertion order, oldest first
          const staticRequests = requests.filter((r) =>
            new URL(r.url).pathname.startsWith('/_next/static/')
          );
          const excess = staticRequests.length - MAX_STATIC_ENTRIES;
          if (excess <= 0) return;
          const evictable = staticRequests.filter((r) => !usedStaticUrls.has(r.url));
          return Promise.all(evictable.slice(0, excess).map((r) => cache.delete(r)));
        })
      )
      .catch((error) => {
        console.warn('[sw] cache trim failed', error);
      })
      .finally(() => {
        trimming = null;
      });
  }
  return trimming;
}
