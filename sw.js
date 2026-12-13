const CACHE_NAME = "rk-studio-dev-v7";
const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/style.css",
  "./js/firebase-config.js",
  "./js/icons.js",
  "./js/ui.js",
  "./js/github-engine.js",
  "./js/edge-client.js",
  "./js/db.js",
  "./js/extras.js",
  "./js/codebase.js",
  "./js/dev-tokens.js",
  "./js/cloud-hub.js",
  "./js/studio-modals.js",
  "./js/app.js"
];

self.addEventListener("install", (ev) => {
    ev.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)).catch(() => {})
    );
    self.skipWaiting();
});

self.addEventListener("activate", (ev) => {
    ev.waitUntil(
    caches.keys().then((keys) =>
    Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
    );
    self.clients.claim();
});

self.addEventListener("fetch", (ev) => {
    const req = ev.request;
    if (req.method !== "GET") return;
    const url = new URL(req.url);
    if (url.origin !== self.location.origin) return;

    ev.respondWith(
    fetch(req)
    .then((res) => {
        if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
    })
    .catch(() => caches.match(req))
    );
});