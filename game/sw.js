// Tryb offline: po pierwszym uruchomieniu gra dziala bez internetu
const C = 'mango-coast-v6';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== C).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // siec najpierw dla kodu, pamiec najpierw dla ciezkich zasobow
  const heavy = /\/(assets|lib)\//.test(u.pathname), net = () => fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(C).then(q => q.put(e.request, c)); } return r; });
  e.respondWith(heavy ? caches.match(e.request).then(r => r || net()) : net().catch(() => caches.match(e.request, { ignoreSearch: true })));
});
