// Service worker de Cendrebrume.
// Réseau d'abord : les mises à jour arrivent toutes seules, sans jamais vider le cache à la main.
// Sans réseau, l'application s'ouvre depuis le cache. Changer VERSION à chaque mise en ligne.
const VERSION = 'cendrebrume-1.0.0';
const FILES = [
  './', './index.html', './styles.css', './app.js', './engine.js', './story.js', './art.js', './audio.js', './net.js',
  './firebase-config.js', './vendor/firebase.js', './manifest.webmanifest', './version.json',
  './fonts/cinzel-latin-400-normal.woff2', './fonts/cinzel-latin-700-normal.woff2',
  './fonts/eb-garamond-latin-400-normal.woff2', './fonts/eb-garamond-latin-600-normal.woff2', './fonts/eb-garamond-latin-400-italic.woff2',
  './fonts/im-fell-english-sc-latin-400-normal.woff2',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('cendrebrume-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(new URL('./', self.location).pathname)) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    try {
      const fresh = await fetch(req, { cache: 'no-cache' });
      if (fresh.ok && !url.pathname.endsWith('version.json')) cache.put(req, fresh.clone());
      return fresh;
    } catch (err) {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      if (req.mode === 'navigate') return (await cache.match('./index.html')) || Response.error();
      return Response.error();
    }
  })());
});
