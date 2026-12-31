/* Funciona sem internet: tenta a versão nova e, sem rede, usa a guardada. */
const CACHE = 'checklist-cvs3-v12';
const V = '?v=12', ARQ = ['index.html', 'app.html', 'manifest.webmanifest', 'assets/css/app.css' + V, ...['quadro', 'regras', 'modelo', 'banco', 'nuvem', 'icones', 'exemplo', 'tutorial', 'app', 'site'].map(x => 'assets/js/' + x + '.js' + V), 'assets/img/logo-160.png?v=2'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQ)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('checklist-cvs3-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
const LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js'; // versão fixa: guardada, a conta abre mesmo sem internet
self.addEventListener('fetch', e => {
  if (e.request.url === LIB) return e.respondWith(caches.match(LIB).then(r => r || fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(k => k.put(LIB, c)); } return r; })));
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: e.request.mode === 'navigate' }).then(r => r || Response.error())));
});
