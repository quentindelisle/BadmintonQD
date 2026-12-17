/* Badminton · service worker commun à tout le site (carnet + nuage/ + badsitu/ + elobad/).
   FICHIER GÉNÉRÉ par outils/synchro-modules.js : ne pas le modifier à la main.
   Réseau d'abord (toujours la dernière version en ligne), cache si hors connexion.
   La version du cache change toute seule dès qu'un fichier du site change. */
const CACHE = 'badminton-qd-38bfe1d4ef';
const BASE = new URL(self.__BADROOT || './', self.location);
const FICHIERS = [
  "activite.js",
  "badsitu/icon-192.png",
  "badsitu/icon-512.png",
  "badsitu/index.html",
  "badsitu/logo_app.png",
  "badsitu/manifest.webmanifest",
  "badsitu/player_green.png",
  "badsitu/player_red.png",
  "badsitu/service-worker.js",
  "elobad/app.js",
  "elobad/icons/icon-180.png",
  "elobad/icons/icon-192.png",
  "elobad/icons/icon-32.png",
  "elobad/icons/icon-512.png",
  "elobad/index.html",
  "elobad/logo-lmc-icon.png",
  "elobad/logo.png",
  "elobad/manifest.json",
  "elobad/style.css",
  "elobad/sw.js",
  "icons/icon-180.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "index.html",
  "kit.js",
  "lib/jsQR.js",
  "lib/jspdf.umd.min.js",
  "lib/qrcode.js",
  "lib/zxing-reader.js",
  "lib/zxing_reader.wasm",
  "manifest.webmanifest",
  "modules-versions.js",
  "nuage/activite.js",
  "nuage/app.css",
  "nuage/app.js",
  "nuage/icons/icon-180.png",
  "nuage/icons/icon-192.png",
  "nuage/icons/icon-512.png",
  "nuage/index.html",
  "nuage/kit.js",
  "nuage/lib/jsQR.js",
  "nuage/lib/qrcode.js",
  "nuage/lib/xlsx.full.min.js",
  "nuage/lib/zxing-reader.js",
  "nuage/lib/zxing_reader.wasm",
  "nuage/manifest.webmanifest",
  "nuage/styles.css",
  "nuage/sw.js",
  "parcours.css",
  "parcours.js",
  "pont.js",
  "retour.js",
  "styles.css",
  "sw.js"
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all([new URL('./', BASE).href].concat(FICHIERS.map(f => new URL(f, BASE).href))
    .map(u => fetch(u, { cache:'reload' }).then(r => r.ok && c.put(u, r)).catch(() => {})))).then(() => self.skipWaiting()));
});
/* on ne supprime que les anciennes versions de CE site (les autres applis de la même adresse gardent leur cache) */
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('badminton-qd-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(BASE.href)) return;
  e.respondWith(fetch(e.request, { cache:'no-cache' }).then(resp => {
    if (resp.ok && resp.type === 'basic') { const cl = resp.clone(); caches.open(CACHE).then(c => c.put(e.request, cl)); }
    return resp;
  }).catch(() => caches.match(e.request, { ignoreSearch:true }).then(r => r || (e.request.mode === 'navigate' ? caches.match(new URL('index.html', url).href).then(x => x || caches.match(new URL('index.html', BASE).href)) : undefined))));
});
