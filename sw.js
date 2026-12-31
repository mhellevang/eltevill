// Øk versjonen når endringer skal ut til installerte apper.
const CACHE = 'eltevill-v7';
const FONT_ORIGINS = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'];
const ASSETS = [
  './',
  './index.html',
  './src/tema.css',
  './src/eltevill.css',
  './src/tema.js',
  './src/i18n.js',
  './src/logic.js',
  './src/plantilstand.js',
  './src/app.js',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS.map(url => new Request(url, { cache: 'reload' })))));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(key => key.startsWith('eltevill-') && key !== CACHE).map(key => caches.delete(key)))));
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const { origin } = new URL(request.url);
  const isFont = FONT_ORIGINS.includes(origin);
  if (request.method !== 'GET' || (origin !== self.location.origin && !isFont)) return;

  event.respondWith(caches.open(CACHE).then(async cache => {
    const cached = await cache.match(request);
    const fresh = fetch(request).then(response => {
      // Stilarket fra Google Fonts kommer som opaque, med status 0.
      if (response.ok || (isFont && response.type === 'opaque')) cache.put(request, response.clone());
      return response;
    });
    if (!cached) return fresh;
    event.waitUntil(fresh.catch(() => {}));
    return cached;
  }));
});
