// Offline cache – pri zmene súborov zvýš verziu
const V = 'zlavkarty-v4';
const FILES = ['./', 'index.html', 'app.js', 'manifest.webmanifest', 
  'https://cdn.jsdelivr.net/npm/zxing-wasm@2.2.4/dist/iife/reader/index.js', 'https://cdn.jsdelivr.net/npm/zxing-wasm@2.2.4/dist/reader/zxing_reader.wasm', 'https://cdn.jsdelivr.net/npm/bwip-js@4.5.1/dist/bwip-js-min.js',
  'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim()));
});
// sieť najprv pre HTML/JS (rýchle aktualizácie), cache ako záloha; knižnice a ikony z cache
self.addEventListener('fetch', e => {
  const r = e.request;
  const u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (u.hostname === 'cdn.jsdelivr.net') { e.respondWith(caches.match(r.url).then(m => m || fetch(r).then(res => { const cp = res.clone(); caches.open(V).then(c => c.put(r.url, cp)); return res; }))); return; }
  if (u.origin !== location.origin) return;
  const fresh = r.mode === 'navigate' || /\.(html|js|webmanifest)$/.test(new URL(r.url).pathname) && !/\.min\.js$/.test(new URL(r.url).pathname);
  if (fresh) {
    e.respondWith(fetch(r, { cache: 'no-cache' }).then(res => { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); return res; })
      .catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || caches.match('index.html'))));
  } else {
    e.respondWith(caches.match(r).then(m => m || fetch(r)));
  }
});
