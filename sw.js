// 오프라인용 서비스워커 — 네트워크 우선, 안 되면 저장해둔 사본.
// (네트워크 우선이라 배포 때 버전을 올리지 않아도 새 파일이 바로 반영된다)

const CACHE = 'harunote-v1';
const ASSETS = [
  './', './index.html', './manifest.webmanifest',
  './css/app.css', './css/blocks.css',
  './js/app.js', './js/util.js', './js/db.js', './js/types.js', './js/store.js',
  './js/ui.js', './js/blocks.js', './js/grid.js', './js/today.js', './js/pages.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const timeout = (ms, p) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const isPage = req.mode === 'navigate';
  e.respondWith((async () => {
    try {
      const res = await timeout(4000, fetch(req, { cache: 'no-cache' })); // 항상 서버에 최신인지 확인
      if (res.ok && !isPage) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
      }
      return res;
    } catch {
      const hit = await caches.match(isPage ? './index.html' : req, { ignoreSearch: isPage });
      return hit || Response.error();
    }
  })());
});
