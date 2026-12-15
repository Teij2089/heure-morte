// Service worker : précache complet, fonctionnement hors ligne.
const CACHE = 'heure-morte-4da8018090';
const FILES = ["./","app.css","app.js","data.js","fonts/caveat-latin-400-normal.woff2","fonts/caveat-latin-700-normal.woff2","fonts/courier-prime-latin-400-normal.woff2","fonts/courier-prime-latin-700-normal.woff2","fonts/inter-latin-400-normal.woff2","fonts/inter-latin-600-normal.woff2","fonts/inter-latin-700-normal.woff2","fonts/libre-baskerville-latin-400-italic.woff2","fonts/libre-baskerville-latin-400-normal.woff2","fonts/libre-baskerville-latin-700-normal.woff2","fonts/oswald-latin-400-normal.woff2","fonts/oswald-latin-600-normal.woff2","fonts/special-elite-latin-400-normal.woff2","icons/icon-192.png","icons/icon-512.png","icons/icon.svg","index.html","manifest.webmanifest"];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return res;
    }).catch(() => (e.request.mode === 'navigate' ? caches.match('./') : Response.error())))
  );
});
