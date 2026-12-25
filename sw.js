/* Funciona sem internet: tenta a versão nova e, sem rede, usa a guardada. */
const CACHE = 'checklist-cvs3-v3';
const V = '?v=3', ARQ = ['index.html', 'app.html', 'manifest.webmanifest', 'assets/css/app.css' + V, ...['regras', 'modelo', 'banco', 'icones', 'exemplo', 'tutorial', 'app', 'site'].map(x => 'assets/js/' + x + '.js' + V), 'assets/img/logo-160.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQ)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('checklist-cvs3-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: e.request.mode === 'navigate' }).then(r => r || Response.error())));
});
