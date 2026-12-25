/* Hors ligne : on garde une copie de l'éditeur (jamais les polices de la bibliothèque, trop lourdes), on sert le réseau d'abord quand il
 * répond (pour avoir la dernière version), la copie sinon. Rien ne tourne au repos. */
const CACHE = 'hashfont-v58';
const FICHIERS = ['./', 'index.html', 'app.css', 'app.js', 'theme.js', 'feuille.js', 'textes.js', 'manifest.webmanifest',
  '../core/format.js', '../core/export.js', '../core/brotli.js', '../core/formats.js', '../core/moteurs.js', '../core/creer.js', '../core/styles.js', '../core/controle.js', '../core/importer.js', '../core/collections.js', 'vecteur.js', 'marque-pixel.js', 'morphe.js', 'rideau.js', 'rideau-moteur.js', 'rideau-travail.js', 'rideau-tot.js', 'logo-vivant.js', 'pied.js',
  '../fonts/carreau.txt', 'polices/Ronzino-Regular.woff2', 'polices/Ronzino-Medium.woff2', 'polices/Ronzino-Bold.woff2',
  'polices/NectoMono-Regular.woff2', 'icones/icon-192.png', 'icones/icon-512.png', 'icones/apple-touch-icon.png', 'icones/favicon.svg', 'accueil-polices.json', 'logo-polices.json'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok && r.status === 200 && r.type === 'basic' && !u.pathname.includes('/hashfont-library/')) { const copie = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copie)); } return r; }).catch(() => caches.match(e.request)));
});
