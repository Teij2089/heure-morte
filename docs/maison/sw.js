// Service worker : l'application s'ouvre même sans réseau.
// Les fichiers sont servis depuis le téléphone (ouverture immédiate) et forment toujours
// un ensemble cohérent : changer la version dans version.js met tout à jour d'un coup.
importScripts('version.js');
const CACHE = 'maison-' + self.MAISON_VERSION;
const FILES = [
  './',
  'index.html',
  'styles.css',
  'version.js',
  'app.js',
  'socle.js',
  'courses.js',
  'frigo.js',
  'recettes.js',
  'firebase-config.js',
  'logique/categories.js',
  'logique/ingredients.js',
  'logique/courses-bridge.js',
  'logique/produits.js',
  'logique/cuisine.js',
  'logique/exemples.js',
  'vendor/firebase.js',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

// On n'efface que ses propres anciens caches : ceux des autres applications du site restent.
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('maison-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Les échanges avec Firebase (autre domaine) ne passent pas par ici.
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req.mode === 'navigate' ? 'index.html' : req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const fresh = await fetch(req);
      if (fresh.ok) cache.put(req.mode === 'navigate' ? 'index.html' : req, fresh.clone());
      return fresh;
    } catch {
      return Response.error();
    }
  })());
});
