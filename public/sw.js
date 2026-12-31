const CACHE_PREFIX = 'quiz-mo-shell-';
const CACHE_NAME = CACHE_PREFIX + '22';
const OFFLINE_PAGE = '/';
const ASSETS = [
  '/assets/theme.js?v=6',
  '/assets/site.css?v=18',
  '/assets/app.js?v=22',
  '/assets/quiz.js?v=10',
  '/assets/samples.js?v=5',
  '/assets/quiz-drag.js?v=5',
  '/assets/library-transfer.js?v=7',
  '/assets/qr-vendor.js?v=1',
  '/assets/cloud-transfer.js?v=1',
  '/assets/inter-vietnamese-wght-normal.woff2',
  '/assets/inter-latin-ext-wght-normal.woff2',
  '/assets/inter-latin-wght-normal.woff2',
  '/manifest.webmanifest',
  '/icons/apple-touch-icon.png',
  '/icons/quiz-192.png',
  '/icons/quiz-512.png'
];
const cachedAssets = new Set(ASSETS);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll([OFFLINE_PAGE, ...ASSETS].map(path => new Request(path, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate' && url.pathname === '/') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.status < 500) return response;
      } catch {}
      const cache = await caches.open(CACHE_NAME);
      return (await cache.match(OFFLINE_PAGE)) || Response.error();
    })());
  } else if (cachedAssets.has(url.pathname + url.search)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      return (await cache.match(request)) || fetch(request);
    })());
  }
});
