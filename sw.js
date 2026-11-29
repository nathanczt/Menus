// Service worker : l'appli s'ouvre même sans réseau (au magasin, par exemple).
// - fichiers de l'appli : réseau d'abord (pour avoir les mises à jour), sinon cache
// - photos et polices : cache d'abord
// - API de recettes, traduction et synchronisation : toujours le réseau

const VERSION = "menus-v13";
const SHELL = [
  "./", "./index.html", "./style.css", "./app.js", "./menus.js", "./shopping.js", "./frenchrecipes.js", "./sync.js", "./cook.js",
  "./logo.svg", "./favicon-32.png", "./apple-touch-icon.png", "./logo-512.png", "./manifest.webmanifest",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) => Promise.all(SHELL.map((url) => cache.add(url).catch(() => null))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("menus-") && k !== VERSION && k !== "menus-images").map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function isImageOrFont(url, req) {
  return req.destination === "image" || req.destination === "font" ||
    url.hostname === "fonts.gstatic.com" || url.hostname === "fonts.googleapis.com" ||
    /\/images\/media\/meals\//.test(url.pathname) || url.hostname === "upload.wikimedia.org";
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // API dynamiques : jamais de cache ici (l'appli garde ses propres données)
  if (/(themealdb\.com\/api|mymemory|jsonblob|wikibooks\.org\/w\/api)/.test(req.url)) return;

  if (isImageOrFont(url, req)) {
    event.respondWith(
      caches.open("menus-images").then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        try {
          const res = await fetch(req);
          if (res.ok || res.type === "opaque") cache.put(req, res.clone());
          return res;
        } catch (e) {
          return hit || Response.error();
        }
      }),
    );
    return;
  }

  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(async () => (await caches.match(req, { ignoreSearch: true })) || caches.match("./index.html")),
    );
  }
});
