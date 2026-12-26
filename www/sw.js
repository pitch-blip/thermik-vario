/* ChiemgauGlider Service Worker: App-Gerüst offline verfügbar, Wetter immer frisch aus dem Netz */
const CACHE = 'chiemgauglider-v13';
const SHELL = ['./', './index.html', './flugcheck.html', './vario.html', './update.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-180.png', './icon.svg',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('chiemgauglider-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.hostname.includes('open-meteo.com') || u.hostname.includes('paragliding.earth') || u.hostname.includes('openaip')) return; // immer live
  if (u.pathname.includes('elevation-tiles-prod') || u.hostname.includes('api.github.com')) return; // Höhenmodell speichert die Seite selbst, Update-Prüfung immer live
  if (u.hostname.includes('tile.')) { // Kartenkacheln: Netz, bei Offline aus Cache
    e.respondWith(caches.open('flugcheck-tiles').then(c => fetch(e.request).then(r => { c.put(e.request, r.clone()); return r; }).catch(() => c.match(e.request))));
    return;
  }
  e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request)));
});
