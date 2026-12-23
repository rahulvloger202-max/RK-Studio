const CACHE_NAME = "rk-hub-v34";
const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./assets/rkstudio-logo.jpg",
  "./assets/logo.svg",
  "./css/rk2.css?v=34",
  "./js/firebase-config.js?v=34",
  "./js/icons.js?v=34",
  "./js/ui.js?v=34",
  "./js/media-tools.js?v=34",
  "./js/downloader.js?v=34",
  "./js/cloud-engine.js?v=34",
  "./js/github-engine.js?v=34",
  "./js/gh-explore.js?v=34",
  "./js/maven.js?v=34",
  "./js/studio-panel.js?v=34",
  "./js/primx-pkgs.js?v=34",
  "./js/omni-search.js?v=34",
  "./js/hub-views.js?v=34",
  "./js/store.js?v=34"
];

self.addEventListener("install", (ev) => {
  ev.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(SHELL_ASSETS)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (ev) => {
  ev.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener("fetch", (ev) => {
  const req = ev.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  ev.respondWith(
    fetch(req, { cache: "no-cache" }).then((res) => {
      if (res && res.status === 200 && !url.searchParams.has("t")) {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
      }
      return res;
    }).catch(() => caches.match(req))
  );
});
