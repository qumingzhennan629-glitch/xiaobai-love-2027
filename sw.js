const CACHE_NAME = 'puppy-love-2027-v4';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './js/data.js',
  './js/db.js',
  './js/cloud.js',
  './js/fireworks.js',
  './js/app.js',
  './images/hero-newyear.jpg',
  './images/couple-hug.jpg',
  './images/love-letter-puppies.jpg',
  './images/bg-pattern.jpg',
  './images/app-icon.jpg',
  './images/puppy-diary.jpg',
  './images/icon-192.png',
  './images/icon-512.png',
  './images/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});
