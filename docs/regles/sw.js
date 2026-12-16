// Service worker : permet d'ouvrir l'application sans réseau (mode avion compris).
// Il ne fait que garder une copie des fichiers de l'application : aucune donnée
// personnelle ne passe par ici (elles restent dans le stockage local du téléphone).
// Changez VERSION à chaque mise à jour du site pour forcer le rafraîchissement.
const VERSION = 'regles-v1';
const FILES = [
  './',
  './index.html',
  './styles.css',
  './apparence.js',
  './app.js',
  './cycle.js',
  './contenu.js',
  './stockage.js',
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
      .then(keys => Promise.all(keys.filter(k => k.startsWith('regles-') && k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Réseau d'abord (pour recevoir les mises à jour de l'application), copie locale sinon.
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.includes('/regles/')) return;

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
