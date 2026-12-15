'use strict';

// Minimaler Service Worker: legt die App-Shell in den Cache, damit die App
// installierbar ist und die Oberfläche auch offline startet.
const CACHE = 'caffeine-tracker-v6';
const SHELL = [
  '/', '/index.html', '/css/style.css', '/manifest.webmanifest', '/icons/icon-192.png',
  '/js/main.js', '/js/api.js', '/js/demo-data.js', '/js/caffeine.js', '/js/charts.js',
  '/js/presets.js', '/js/util.js', '/js/profile.js', '/js/zip.js', '/js/garmin-import.js', '/js/rhythm.js', '/js/insights.js',
  '/js/views/dashboard.js', '/js/views/add.js', '/js/views/sleep.js', '/js/views/history.js', '/js/views/settings.js', '/js/views/welcome.js', '/js/views/health-card.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Netzwerk zuerst, bei Fehler (offline) aus dem Cache.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(event.request, copy));
        return res;
      })
      .catch(() => caches.match(event.request).then((hit) => hit || caches.match('/index.html'))),
  );
});
