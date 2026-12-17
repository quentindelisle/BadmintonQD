/* Badminton · service worker commun à tout le site (carnet + nuage/ + badsitu/ + elobad/).
   FICHIER GÉNÉRÉ par outils/synchro-modules.js : ne pas le modifier à la main.
   Réseau d'abord (toujours la dernière version en ligne), cache si hors connexion.
   La version du cache change toute seule dès qu'un fichier du site change. */
const CACHE = 'badminton-qd-__VERSION__';
const BASE = new URL(self.__BADROOT || './', self.location);
const FICHIERS = [
  __FICHIERS__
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
