// ============================================================
// RASOA EVENTS — Service Worker (PWA minimal)
// Fichier : sw.js
// ============================================================
const CACHE = 'rasoa-v1';

self.addEventListener('install', (e) => {
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(self.clients.claim());
});

// Stratégie : network-first (on ne cache rien par défaut pour éviter les vieux fichiers)
self.addEventListener('fetch', (e) => {
  const url = e.request.url;

  // Ne pas intercepter Supabase ni les requêtes non-GET
  if (url.includes('supabase')) return;
  if (e.request.method !== 'GET') return;

  // On laisse passer normalement
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
