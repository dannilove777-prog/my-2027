const V = 'my2027-5ac1dac2e0';
const FILES = ["./", "app.css", "app.js", "fonts.css", "fonts/GreatVibes-cyrillic.woff2", "fonts/GreatVibes-latin.woff2", "fonts/Jost-cyrillic.woff2", "fonts/Jost-latin.woff2", "fonts/Oranienbaum-cyrillic.woff2", "fonts/Oranienbaum-latin.woff2", "icon-180.png", "icon-192.png", "icon-512.png", "index.html", "manifest.webmanifest", "store.js", "strip.jpg"];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('my2027-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
