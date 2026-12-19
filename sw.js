// Service worker : met toute l'app en cache pour qu'elle fonctionne hors ligne.
//
// ➜ APRÈS CHAQUE MODIFICATION DE L'APP, INCRÉMENTE CACHE_VERSION (v1 → v2 → v3…)
//   C'est ce qui force l'iPhone à télécharger les nouveaux fichiers.
const CACHE_VERSION = 'v4';

const CACHE_NAME = `sadaqa-counter-${CACHE_VERSION}`;
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './js/app.js',
  './js/storage.js',
  './js/ui.js',
  './js/counter.js',
  './js/prayers.js',
  './js/prayer-times.js',
  './js/qada.js',
  './js/qada-core.js',
  './js/qibla.js',
  './js/qibla-math.js',
  './js/geomag.js',
  './js/wmm2025.js',
  './js/cities.js',
  './fonts/amiri-arabic-700.woff2',
  './fonts/amiri-latin-700.woff2',
  './icons/icon.svg',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // cache: 'reload' contourne le cache HTTP du navigateur → fichiers vraiment à jour.
    await cache.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('sadaqa-counter-') && k !== CACHE_NAME).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // l'app ne charge rien d'extérieur

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Navigation (ouverture de l'app) : toujours la page en cache, même hors ligne.
    if (req.mode === 'navigate') {
      return (await cache.match('./index.html')) || fetch(req);
    }
    const cached = await cache.match(req, { ignoreSearch: true });
    if (cached) return cached;
    try {
      return await fetch(req);
    } catch {
      return new Response('Hors ligne', { status: 503, statusText: 'Offline' });
    }
  })());
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'GET_VERSION') {
    event.source?.postMessage({ type: 'VERSION', version: CACHE_VERSION });
  }
});
