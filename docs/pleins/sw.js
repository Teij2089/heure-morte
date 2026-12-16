// Service worker : permet d'ouvrir Mes Pleins sans réseau (mode avion, sous-sol, station isolée).
// Il garde seulement une copie des fichiers de l'application : les pleins restent dans le
// stockage local du téléphone et les prix officiels ne sont jamais mis en cache ici.
// Changez VERSION à chaque mise à jour pour forcer le rafraîchissement.
const VERSION = 'pleins-v1';
const FILES = [
  './',
  './index.html',
  './styles.css',
  './apparence.js',
  './app.js',
  './calculs.js',
  './stockage.js',
  './prix.js',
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
      .then(keys => Promise.all(keys.filter(k => k.startsWith('pleins-') && k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Réseau d'abord (pour recevoir les mises à jour), copie locale sinon.
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.includes('/pleins/')) return;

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
