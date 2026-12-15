// Service worker : l'application s'ouvre même sans réseau (au supermarché, à la cave…).
// Changez VERSION à chaque mise à jour du site pour forcer le rafraîchissement.
const VERSION = 'frigo-v1';
const FILES = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './produits.js',
  './cuisine.js',
  './vendor/firebase.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  // Fichiers partagés avec les deux autres applications (même site) :
  '../courses/firebase-config.js',
  '../courses/categories.js',
  '../recettes/categories.js',
  '../recettes/ingredients.js',
  '../recettes/courses-bridge.js'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('frigo-') && k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Réseau d'abord (pour avoir les mises à jour), cache si pas de réseau.
// Les échanges avec Firebase ne passent pas par ici.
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
