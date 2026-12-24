// オフラインでも開けるようにするためのキャッシュ。
// アプリを更新したら VERSION の数字を上げてください。
const VERSION = 'v1';
const APP = `app-${VERSION}`;
const IMG = 'sprites';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'candies.js', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(APP).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== APP && k !== IMG).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.hostname === 'raw.githubusercontent.com') {
    // ポケモン画像: 一度読んだら保存して再利用
    e.respondWith(caches.open(IMG).then(async (c) => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok || res.type === 'opaque') c.put(e.request, res.clone());
      return res;
    }));
    return;
  }
  if (url.origin === location.origin) {
    // アプリ本体: ネット優先（更新をすぐ反映）、つながらなければ保存分
    e.respondWith(fetch(e.request).then((res) => {
      if (res.ok) caches.open(APP).then((c) => c.put(e.request, res.clone()));
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('index.html'))));
  }
});
