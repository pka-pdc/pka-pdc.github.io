// Service worker PDC PKA: selalu ambil versi terbaru dari internet,
// pakai simpanan hanya saat offline. Naikkan CACHE setiap ada perubahan.
const CACHE = 'pdc-pka-v24';
const FILES = ['./', 'version.json', 'index.html', 'app.js', 'icons.js', 'manifest.webmanifest', 'pka-1.jpg', 'pka-2.jpg', 'icon-192.png', 'icon-512.png', 'maskable-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
    .then(() => self.clients.matchAll({type: 'window'}))
    .then(cs => cs.forEach(c => { try { c.navigate(c.url); } catch (e) {} })));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const own = url.origin === location.origin;
  if (own && url.pathname.startsWith('/tes-pmdp/')) return; // tes seleksi selalu online, tidak disimpan
  const font = /fonts\.(googleapis|gstatic)\.com$/.test(url.host) || url.host === 'cdnjs.cloudflare.com';
  if (!own && !font) return;
  e.respondWith(
    fetch(req, own ? {cache: 'no-cache'} : undefined)
      .then(res => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req.mode === 'navigate' ? 'index.html' : req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, {ignoreSearch: true}).then(hit => hit || (req.mode === 'navigate' ? caches.match('index.html') : undefined)))
  );
});
