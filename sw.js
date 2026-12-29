// 繧ｪ繝輔Λ繧､繝ｳ縺ｧ繧る幕縺代ｋ繧医≧縺ｫ縺吶ｋ縺溘ａ縺ｮ繧ｭ繝｣繝・す繝･縲・// 繧｢繝励Μ繧呈峩譁ｰ縺励◆繧・VERSION 縺ｮ謨ｰ蟄励ｒ荳翫￡縺ｦ縺上□縺輔＞縲・const VERSION = 'v3';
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
    // 繝昴こ繝｢繝ｳ逕ｻ蜒・ 荳蠎ｦ隱ｭ繧薙□繧我ｿ晏ｭ倥＠縺ｦ蜀榊茜逕ｨ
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
    // 繧｢繝励Μ譛ｬ菴・ 繝阪ャ繝亥━蜈茨ｼ域峩譁ｰ繧偵☆縺仙渚譏・峨√▽縺ｪ縺後ｉ縺ｪ縺代ｌ縺ｰ菫晏ｭ伜・
    e.respondWith(fetch(e.request).then((res) => {
      if (res.ok) caches.open(APP).then((c) => c.put(e.request, res.clone()));
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('index.html'))));
  }
});
