const CACHE_NAME = 'furina-chess-v2';

const CORE_ASSETS = [
  './',
  './index.html',
  './style.css',
  './manifest.json',
  './js/config.js',
  './js/state.js',
  './js/audio.js',
  './js/clock.js',
  './js/ui.js',
  './js/webrtc.js',
  './js/main.js',
  './assets/pieces/wK.svg',
  './assets/pieces/wQ.svg',
  './assets/pieces/wR.svg',
  './assets/pieces/wB.svg',
  './assets/pieces/wN.svg',
  './assets/pieces/wP.svg',
  './assets/pieces/bK.svg',
  './assets/pieces/bQ.svg',
  './assets/pieces/bR.svg',
  './assets/pieces/bB.svg',
  './assets/pieces/bN.svg',
  './assets/pieces/bP.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  // Skip PeerJS signaling / WebRTC / API calls from caching
  if (url.hostname.includes('peerjs') || url.hostname.includes('metered.ca')) {
    return;
  }

  // Stale-while-revalidate for local & CDN static assets
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const fetchPromise = fetch(event.request)
        .then((response) => {
          if (response && (response.status === 200 || response.type === 'opaque')) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => cached);

      return cached || fetchPromise;
    })
  );
});
