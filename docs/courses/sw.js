// Service worker : permet d'ouvrir l'application même sans réseau (en magasin).
// Changez VERSION à chaque mise à jour du site pour forcer le rafraîchissement.
const VERSION = 'courses-v4';
const FILES = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './categories.js',
  './firebase-config.js',
  './vendor/firebase.js',
  '../frigo/produits.js',   // pour ranger un article acheté dans « Notre frigo »
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('courses-') && k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Réseau d'abord (pour avoir les mises à jour), cache si pas de réseau.
// Seuls les fichiers du site sont concernés : les échanges avec Firebase passent directement.
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    try {
      const fresh = await fetch(req);
      if (fresh.ok) cache.put(req, fresh.clone());
      return fresh;
    } catch (err) {
      const cached = await cache.match(req, { ignoreSearch: true });
      if (cached) return cached;
      if (req.mode === 'navigate') return (await cache.match('./index.html')) || Response.error();
      return Response.error();
    }
  })());
});
