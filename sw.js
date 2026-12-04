const CACHE_NAME = "surveycalc-shell-v1";
const APP_SHELL = [
  "./",
  "./index.html",
  "./assets/styles.css",
  "./assets/icon.svg",
  "./manifest.webmanifest",
  "./src/ui/app.js",
  "./src/calculators/index.js",
  "./src/calculators/join-polar.js",
  "./src/calculators/bowditch.js",
  "./src/calculators/coordinate-area.js",
  "./src/calculators/rise-fall.js",
  "./src/lib/angles.js",
  "./src/lib/cogo.js",
  "./src/lib/traverse.js",
  "./src/lib/area.js",
  "./src/lib/levelling.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(caches.match(event.request).then((cached) => cached || fetch(event.request)));
});
