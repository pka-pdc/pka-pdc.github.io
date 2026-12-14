// Service worker OPD Kontrindo Group: selalu ambil versi terbaru, pakai simpanan hanya saat offline.
const CACHE = 'opd-v3';
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', 'kg.css', 'manifest.webmanifest', 'icon-192.png'])).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url), own = url.origin === location.origin;
  if (!own && !/fonts\.(googleapis|gstatic)\.com$|cdnjs\.cloudflare\.com$/.test(url.host)) return;
  e.respondWith(fetch(req, own ? {cache:'no-cache'} : undefined).then(res => { if (res && (res.ok || res.type === 'opaque')) { const c = res.clone(); caches.open(CACHE).then(x => x.put(req.mode === 'navigate' ? './' : req, c)); } return res; })
    .catch(() => caches.match(req, {ignoreSearch:true}).then(h => h || (req.mode === 'navigate' ? caches.match('./') : undefined))));
});
