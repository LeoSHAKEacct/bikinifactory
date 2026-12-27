// Newest version when online, last seen version when offline.
const CACHE = 'hometowns-44';
const SHELL = ['./', 'style.css', 'app.js', 'geo.js', 'lang.js', 'lang/es.js', 'lang/fr.js', 'lang/de.js', 'lang/it.js', 'lang/nl.js', 'lang/pt-BR.js', 'lang/pt.js', 'account.js', 'native.js', 'marks.js', 'recap.js', 'found.js', 'export.js', 'radio.js', 'data/world.json', 'data/cities.tsv', 'vendor/mediabunny.js', 'vendor/qrcode.js',
  'icons/way-photos.svg', 'icons/way-timeline.svg', 'icons/way-here.svg',
  'fonts/sofia-sans-latin-wght-normal.woff2', 'fonts/sofia-sans-extra-condensed-latin-wght-normal.woff2'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin || e.request.url.includes('/api/')) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
    return r;
  }).catch(async () => await caches.match(e.request) || (e.request.mode === 'navigate' ? caches.match('./') : Response.error())));
});
