/**
 * Service Worker for Ujjain Simhastha 2028 Pilgrim Offline PWA.
 *
 * Caching strategy:
 *  - /api/health, /api/auth/*, /api/admin/*, non-GET, and Authorization-bearing
 *    requests: STRICTLY network-only (never cached, never tagged as SW fallback).
 *  - Public GET /api/* requests: STRICT network-first with `cache: 'no-store'`.
 *    Only genuine HTTP 200 live network responses are saved into API_CACHE.
 *    Cached responses are served ONLY if the network fetch rejects, tagged with
 *    `X-From-SW-Cache: 1` so the UI accurately switches to Offline (Cached Data).
 *  - App shell (HTML, CSS, JS, all 23-language locale packs, bundled Leaflet,
 *    manifest, logo): Cache-First with automatic cleanup of old cache versions.
 *  - OpenStreetMap tiles: Stale-While-Revalidate into a bounded tile cache.
 */

const SHELL_CACHE = "simhastha-2028-shell-v4";
const API_CACHE = "simhastha-2028-api-v2";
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
  "/js/locales/indo-aryan-1.js",
  "/js/locales/dravidian.js",
  "/js/locales/indo-aryan-2.js",
  "/js/locales/rtl-and-other.js",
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
    caches
      .open(SHELL_CACHE)
      .then((cache) =>
        // Use allSettled so one missing optional asset never breaks SW install.
        Promise.allSettled(
          APP_SHELL_ASSETS.map((url) =>
            cache.add(url).catch((err) => {
              console.warn("[SW] Failed to precache:", url, err);
            })
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  const validCaches = new Set([SHELL_CACHE, API_CACHE, TILE_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !validCaches.has(key))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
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

  // Strictly network-only: health probe, auth endpoints, and admin routes.
  if (
    url.pathname === "/api/health" ||
    url.pathname.startsWith("/api/auth/") ||
    url.pathname.startsWith("/api/admin/")
  ) {
    return;
  }

  // 2. Public API GET calls: strict Network-First with cache fallback on error.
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
    // Force a fresh network request bypassing the browser HTTP cache.
    const freshRequest = new Request(request.url, {
      method: "GET",
      headers: request.headers,
      cache: "no-store",
    });
    const response = await fetch(freshRequest);

    // Only cache genuine live HTTP 200 responses that are not SW fallbacks.
    if (
      response.status === 200 &&
      !response.redirected &&
      response.headers.get("X-From-SW-Cache") !== "1"
    ) {
      await cache.put(request, response.clone());
    }
    return response;
  } catch (_err) {
    const cached = await cache.match(request);
    if (cached) {
      // Tag cached fallback responses so app.js knows to display Offline Mode.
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
        headers: {
          "Content-Type": "application/json",
          "X-From-SW-Cache": "1",
        },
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
    if (response.status === 200 && !response.redirected) {
      const cache = await caches.open(SHELL_CACHE);
      await cache.put(request, response.clone());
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
      if (response.status === 200) {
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
  // Empty error lets Leaflet keep displaying the offline grid & river layer.
  return new Response("", { status: 504 });
}

async function trimCache(cacheName, maxItems) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length > maxItems) {
    await cache.delete(keys[0]);
  }
}
