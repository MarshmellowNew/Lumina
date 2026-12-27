const CACHE = 'lumina-v10';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'js/app.js', 'js/geometry.js', 'js/art.js', 'js/storage.js', 'js/photos.js', 'js/craft.js', 'js/pattern.js', 'js/ui.js', 'js/finale.js', 'js/projects.js', 'js/progress.js', 'js/icons.js', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys()
  .then((ks) => Promise.all(ks.filter((k) => k.startsWith('lumina-') && k !== CACHE).map((k) => caches.delete(k))))
  .then(() => self.clients.claim())));
// сеть в приоритете (обновления с GitHub Pages приходят сразу), кэш — офлайн
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((m) => m || caches.match('index.html'))));
});
