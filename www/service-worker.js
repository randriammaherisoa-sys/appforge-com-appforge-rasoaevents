// ============================================================
// RASOA EVENTS — Service Worker PWA
// Fichier : service-worker.js
// Version : 2.0 (ajout theme-fix.css + theme-logo.js)
// ============================================================

const CACHE_VERSION = 'rasoa-v2';
const STATIC_CACHE  = CACHE_VERSION + '-static';
const RUNTIME_CACHE = CACHE_VERSION + '-runtime';
const IMAGES_CACHE  = CACHE_VERSION + '-images';

// ============================================================
// FICHIERS À METTRE EN CACHE AU DÉMARRAGE
// ============================================================
const PRECACHE_URLS = [
    // ---------- Pages HTML ----------
    './',
    './index.html',
    './login.html',
    './hub.html',
    './404.html',
    './aujourdhui.html',
    './dashboard.html',
    './clients.html',
    './commandes.html',
    './devis.html',
    './factures.html',
    './finance.html',
    './recettes.html',
    './planning.html',
    './calendrier.html',
    './employes.html',
    './utilisateurs.html',
    './fournisseurs.html',
    './parametres.html',
    './profil.html',
    './client-acces.html',
    './fournisseur-acces.html',

    // ---------- CSS ----------
    './css/styles.css',
    './css/hub.css',
    './css/bg-global.css',
    './css/notifications.css',
    './css/theme-fix.css',

    // ---------- JS CORE ----------
    './js/supabase.js',
    './js/prefs.js',
    './js/theme-logo.js',
    './js/utils.js',
    './js/permissions.js',
    './js/sidebar.js',
    './js/auth.js',
    './js/bg-global.js',
    './js/notifications.js',
    './js/pdf-helpers.js',
    './js/search.js',

    // ---------- JS PAGES ----------
    './js/hub.js',
    './js/page-aujourdhui.js',
    './js/page-dashboard.js',
    './js/page-clients.js',
    './js/page-commandes.js',
    './js/page-devis.js',
    './js/page-factures.js',
    './js/page-finance.js',
    './js/page-recettes.js',
    './js/page-planning.js',
    './js/page-calendrier.js',
    './js/page-employes.js',
    './js/page-utilisateurs.js',
    './js/page-fournisseurs.js',
    './js/page-parametres.js',
    './js/page-profil.js',
    './js/page-client-acces.js',
    './js/page-fournisseur-acces.js',

    // ---------- PWA ----------
    './manifest.json',

    // ---------- Librairies CDN ----------
    'https://cdn.jsdelivr.net/npm/chart.js@4.4.3/dist/chart.umd.min.js',
    'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2',
    'https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.css',
    'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',

    // ---------- Fonts Google ----------
    'https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@0,100..900;1,100..900&family=Anton&family=Playfair+Display:ital,wght@0,400;0,700;1,400;1,700&display=swap',

    // ---------- Logos ----------
    'https://i.ibb.co/JRRhhBh9/logo1.png',
    'https://i.ibb.co/9R71BQt/logo2.png',
    'https://i.ibb.co/XfGpMHCb/logo3.png'
];

// ============================================================
// INSTALLATION
// ============================================================
self.addEventListener('install', (event) => {
    console.log('[SW] Installation — version', CACHE_VERSION);
    event.waitUntil((async () => {
        const cache = await caches.open(STATIC_CACHE);
        const results = await Promise.allSettled(
            PRECACHE_URLS.map(url =>
                cache.add(url).catch(err => {
                    console.warn('[SW] Précache échec:', url, err.message);
                    return null;
                })
            )
        );
        const success = results.filter(r => r.status === 'fulfilled' && r.value !== null).length;
        console.log(`[SW] Précache terminé : ${success}/${PRECACHE_URLS.length} fichiers`);
        await self.skipWaiting();
    })());
});

// ============================================================
// ACTIVATION
// ============================================================
self.addEventListener('activate', (event) => {
    console.log('[SW] Activation — nettoyage des anciens caches');
    event.waitUntil((async () => {
        const keys = await caches.keys();
        await Promise.all(
            keys
                .filter(k => !k.startsWith(CACHE_VERSION))
                .map(k => {
                    console.log('[SW] Suppression cache obsolète:', k);
                    return caches.delete(k);
                })
        );
        await self.clients.claim();
        console.log('[SW] Prêt — version', CACHE_VERSION);
    })());
});

// ============================================================
// INTERCEPTION DES REQUÊTES
// ============================================================
self.addEventListener('fetch', (event) => {
    const { request } = event;

    // On ne gère que les GET
    if (request.method !== 'GET') return;

    const url = new URL(request.url);

    // Ignore les schémas non supportés
    if (!url.protocol.startsWith('http')) return;

    // ---------- 1. SUPABASE API → network-first (jamais de cache persistant) ----------
    if (url.hostname.includes('supabase.co')) {
        event.respondWith(networkFirst(request, RUNTIME_CACHE));
        return;
    }

    // ---------- 2. Google Fonts → cache-first (stable) ----------
    if (url.hostname.includes('fonts.googleapis.com') || url.hostname.includes('fonts.gstatic.com')) {
        event.respondWith(cacheFirst(request, STATIC_CACHE));
        return;
    }

    // ---------- 3. Images / logos → cache-first dans IMAGES_CACHE ----------
    if (
        request.destination === 'image' ||
        /\.(png|jpe?g|gif|webp|svg|ico|avif)$/i.test(url.pathname) ||
        url.hostname.includes('i.ibb.co')
    ) {
        event.respondWith(cacheFirst(request, IMAGES_CACHE));
        return;
    }

    // ---------- 4. Navigation (page HTML) → network-first + fallback ----------
    if (request.mode === 'navigate') {
        event.respondWith(networkFirst(request, STATIC_CACHE, true));
        return;
    }

    // ---------- 5. CSS / JS / le reste → cache-first ----------
    event.respondWith(cacheFirst(request, RUNTIME_CACHE));
});

// ============================================================
// STRATÉGIES
// ============================================================

/**
 * Cache-first : on sert depuis le cache si possible, sinon réseau.
 * Utile pour les assets stables (CSS, JS, images).
 */
async function cacheFirst(request, cacheName) {
    const cache = await caches.open(cacheName || RUNTIME_CACHE);
    const cached = await cache.match(request);

    if (cached) {
        return cached;
    }

    try {
        const response = await fetch(request);
        if (response.ok || response.type === 'opaque') {
            cache.put(request, response.clone()).catch(() => {});
        }
        return response;
    } catch (err) {
        console.warn('[SW] cacheFirst fetch échec:', request.url, err.message);
        return new Response('', { status: 408, statusText: 'Offline' });
    }
}

/**
 * Network-first : on tente le réseau, puis on retombe sur le cache.
 * Si fallbackIndex est true, on sert index.html en dernier recours.
 */
async function networkFirst(request, cacheName, fallbackIndex = false) {
    try {
        const response = await fetch(request);
        if (response.ok) {
            const cache = await caches.open(cacheName || RUNTIME_CACHE);
            cache.put(request, response.clone()).catch(() => {});
        }
        return response;
    } catch (err) {
        console.warn('[SW] networkFirst fetch échec:', request.url, '— fallback cache');

        const cached = await caches.match(request);
        if (cached) return cached;

        if (fallbackIndex) {
            const fallback = await caches.match('./index.html');
            if (fallback) return fallback;

            // Si index.html n'est pas en cache, on essaie hub.html
            const hubFallback = await caches.match('./hub.html');
            if (hubFallback) return hubFallback;
        }

        return new Response('', { status: 503, statusText: 'Offline' });
    }
}

// ============================================================
// MISE À JOUR / MESSAGES
// ============================================================
self.addEventListener('message', (event) => {
    if (event.data === 'SKIP_WAITING') {
        console.log('[SW] SKIP_WAITING reçu');
        self.skipWaiting();
    }

    if (event.data === 'CLEAR_CACHE') {
        event.waitUntil((async () => {
            const keys = await caches.keys();
            await Promise.all(keys.map(k => caches.delete(k)));
            console.log('[SW] Tous les caches ont été vidés');
        })());
    }

    if (event.data === 'GET_VERSION') {
        event.ports[0]?.postMessage({ version: CACHE_VERSION });
    }
});

// ============================================================
// NOTIFICATION (push, si utilisé plus tard)
// ============================================================
self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const url = event.notification.data?.url || './hub.html';
    event.waitUntil((async () => {
        const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        for (const client of clients) {
            if (client.url.includes(url)) {
                return client.focus();
            }
        }
        return self.clients.openWindow(url);
    })());
});

console.log('[SW] Service Worker chargé — version', CACHE_VERSION);
