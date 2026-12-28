/**
 * Service Worker for Ujjain Simhastha 2028 Pilgrim Offline PWA.
 *
 * Caching strategy:
 *  - App shell (HTML, CSS, JS, bundled Leaflet, manifest, logo): Cache-First
 *    with background version cleanup on activate.
 *  - API GET requests (/api/*): Network-First with cache fallback so live
 *    crowd data stays fresh when online and degrades gracefully when offline
 *    (complemented by IndexedDB snapshots in js/db.js).
 *  - OpenStreetMap tiles: Stale-While-Revalidate into a bounded tile cache
 *    so previously viewed map areas remain available offline.
 */

const SHELL_CACHE = "simhastha-2028-shell-v3";
const API_CACHE = "simhastha-2028-api-v1";
const TILE_CACHE = "simhastha-2028-tiles-v1";
const MAX_CACHED_TILES = 160;

const APP_SHELL_ASSETS = [
  "/",
  "/admin",
  "/manifest.json",
  "/css/style.css",
  "/css/admin.css",
  "/js/db.js",
  "/js/i18n.js",
  "/js/map.js",
  "/js/app.js",
  "/js/admin.js",
  "/vendor/leaflet/leaflet.css",
  "/vendor/leaflet/leaflet.js",
  "/vendor/leaflet/images/marker-icon.png",
  "/vendor/leaflet/images/marker-icon-2x.png",
  "/vendor/leaflet/images/marker-shadow.png",
  "/assets/Simhastha%20logo.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) =>
      // Use allSettled so one missing optional asset never breaks SW install.
      Promise.allSettled(
        APP_SHELL_ASSETS.map((url) =>
          cache.add(url).catch((err) => {
            console.warn("[SW] Failed to precache:", url, err);
          })
        )
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  const validCaches = new Set([SHELL_CACHE, API_CACHE, TILE_CACHE]);
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => !validCaches.has(key))
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;

  // Never intercept or cache mutations (POST/PATCH/PUT/DELETE) or any request
  // bearing an Authorization header (authenticated admin reads/writes).
  if (request.method !== "GET" || request.headers.has("Authorization")) {
    return;
  }

  const url = new URL(request.url);

  // 1. OpenStreetMap raster tiles: cache opportunistically for offline reuse.
  if (url.hostname.endsWith("tile.openstreetmap.org")) {
    event.respondWith(handleTileRequest(request));
    return;
  }

  // Only handle same-origin requests from here onward.
  if (url.origin !== self.location.origin) {
    return;
  }

  // Never cache authentication or admin-scoped API endpoints.
  if (
    url.pathname.startsWith("/api/auth/") ||
    url.pathname.startsWith("/api/admin/")
  ) {
    return;
  }

  // 2. Public API GET calls: Network-First, falling back to last cached response.
  if (url.pathname.startsWith("/api/")) {
    event.respondWith(handleApiRequest(request));
    return;
  }

  // 3. App shell & static assets: Cache-First, updating cache on miss.
  event.respondWith(handleShellRequest(request));
});

async function handleApiRequest(request) {
  const cache = await caches.open(API_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) {
      cache.put(request, response.clone());
    }
    return response;
  } catch (_err) {
    const cached = await cache.match(request);
    if (cached) {
      // Tag cached fallback responses so app.js knows to display Offline Mode
      // even when navigator.onLine is still true (e.g., server unreachable).
      const headers = new Headers(cached.headers);
      headers.set("X-From-SW-Cache", "1");
      const body = await cached.arrayBuffer();
      return new Response(body, {
        status: cached.status,
        statusText: cached.statusText,
        headers,
      });
    }
    return new Response(
      JSON.stringify({ error: "Offline and no cached data available." }),
      {
        status: 503,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
}

async function handleShellRequest(request) {
  const cached = await caches.match(request);
  if (cached) {
    return cached;
  }
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(SHELL_CACHE);
      cache.put(request, response.clone());
    }
    return response;
  } catch (_err) {
    if (request.mode === "navigate") {
      const fallback = await caches.match("/");
      if (fallback) {
        return fallback;
      }
    }
    return new Response("Offline — resource not cached yet.", {
      status: 503,
      headers: { "Content-Type": "text/plain" },
    });
  }
}

async function handleTileRequest(request) {
  const cache = await caches.open(TILE_CACHE);
  const cached = await cache.match(request);
  const networkFetch = fetch(request)
    .then(async (response) => {
      if (response.ok) {
        await cache.put(request, response.clone());
        trimCache(TILE_CACHE, MAX_CACHED_TILES);
      }
      return response;
    })
    .catch(() => null);

  if (cached) {
    return cached;
  }
  const fresh = await networkFetch;
  if (fresh) {
    return fresh;
  }
  // Return an empty transparent 256x256 fallback error so Leaflet shows our grid.
  return new Response("", { status: 504 });
}

async function trimCache(cacheName, maxItems) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length > maxItems) {
    await cache.delete(keys[0]);
  }
}
