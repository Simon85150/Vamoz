// Vamoz — mode hors ligne : l'appli complète est mise en cache à l'installation.
const CACHE = "vamoz-1.8.0";
const FILES = [
  "./", "index.html", "app.css", "app.js", "i18n.js", "lang-en.js", "lang-es.js", "lang-de.js", "lang-it.js", "lang-pt.js", "ctx.js", "store.js", "ui.js", "data.js", "engine.js",
  "strength.js", "cycling.js", "wod.js", "coach.js", "plan.js", "player.js", "manage.js", "custom.js", "customui.js", "superset.js", "replay.js", "muscles.js", "anim.js", "animdata.js", "guide.js", "guideui.js", "progress.js", "posture.js", "zones.js",
  "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png",
  "archivo-latin-wdth-normal.woff2",
];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then((res) => {
    if (res.ok && new URL(e.request.url).origin === location.origin) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match("index.html"))));
});
