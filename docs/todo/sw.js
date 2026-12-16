// Service worker de Ma To-Do : permet d'ouvrir l'application sans réseau.
// Il ne garde qu'une copie des fichiers de l'application ; les tâches restent dans le
// stockage local du téléphone et ne passent jamais par ici. Aucun envoi de données.
// Changez VERSION à chaque mise à jour des fichiers pour forcer le rafraîchissement.
const VERSION = 'todo-v1';
const FILES = [
  './',
  './index.html',
  './styles.css',
  './apparence.js',
  './app.js',
  './data.js',
  './manifest.webmanifest',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('todo-') && k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Copie locale d'abord (ouverture instantanée, même hors ligne), mise à jour en arrière-plan.
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.includes('/todo/')) return;

  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const cached = await cache.match(req, { ignoreSearch: true })
      || (req.mode === 'navigate' ? await cache.match('./index.html') : undefined);
    const reseau = fetch(req).then(rep => {
      if (rep.ok) cache.put(req, rep.clone());
      return rep;
    }).catch(() => undefined);
    if (cached) { event.waitUntil(reseau); return cached; }
    return (await reseau) || Response.error();
  })());
});

// Toucher une notification de rappel rouvre l'application.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const fenetres = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const f of fenetres) {
      if (f.url.includes('/todo/') && 'focus' in f) return f.focus();
    }
    return self.clients.openWindow('./');
  })());
});
