/**
 * Findle service worker.
 *
 * Deliberately cautious. The classic service worker disaster is caching pages
 * and then serving people a stale version of the app for days after a deploy,
 * so this one never caches HTML or anything from /api. It only caches files
 * whose names contain a content hash and therefore can never go stale.
 *
 * What it actually buys us:
 *   - Android will offer to install the app
 *   - a real offline screen instead of the browser's error page
 */

const VERSION = "findle-v1";
const PRECACHE = [
  "/offline.html",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(PRECACHE))
      // Don't wait for old tabs to close before the new version takes over.
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== VERSION).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // Google's servers, etc.

  // Never cache anything involving the user's account or search results.
  if (url.pathname.startsWith("/api/")) return;

  // Page loads: always try the network first so a deploy is visible instantly.
  // Only if the network is genuinely unreachable do we show the offline page.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() =>
        caches.match("/offline.html").then((cached) => cached ?? Response.error())
      )
    );
    return;
  }

  // Build output and icons. Next.js puts a content hash in these filenames, so
  // a cached copy is safe forever — a new deploy produces new filenames.
  const isImmutable =
    url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/");

  if (isImmutable) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ??
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(VERSION).then((cache) => cache.put(request, copy));
            }
            return response;
          })
      )
    );
  }
});
