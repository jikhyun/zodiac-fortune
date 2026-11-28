/* 오프라인용 서비스 워커: 앱 껍데기는 미리 저장, 캐릭터 이미지는 처음 볼 때 저장.
   파일을 바꾸면 VERSION 숫자를 올린다. */
const VERSION = 'v8';
const FONT_CACHE = 'fonts-v1'; // 글꼴은 버전과 상관없이 유지
const FONT_HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com']);
const SHELL = [
  './', './index.html', './styles.css', './app.js', './sfx.js', './manifest.webmanifest',
  './engine/manseryeok.js', './engine/analysis.js', './engine/fortune.js', './engine/astro.js',
  './engine/timezone.js', './engine/lunar.js', './engine/constants.js', './engine/copy-fallback.js', './data/copy.json',
  './icons/icon-192.png', './icons/icon-512.png',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== FONT_CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // Google Fonts (CSS·woff2): 캐시 우선. 처음 받은 뒤에는 오프라인에서도 같은 글꼴. 개인정보는 보내지 않는다.
  if (FONT_HOSTS.has(url.hostname)) {
    e.respondWith(caches.open(FONT_CACHE).then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => {
      if (r.ok || r.type === 'opaque') c.put(e.request, r.clone());
      return r;
    }))));
    return;
  }
  if (url.origin !== location.origin) return;
  // 코드·데이터: 네트워크 우선(새 버전 반영), 실패하면 캐시
  if (/\.(js|json|html|css|webmanifest)$/.test(url.pathname) || url.pathname.endsWith('/')) {
    e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(VERSION).then(k => k.put(e.request, c)); return r; })
      .catch(() => caches.match(e.request)));
    return;
  }
  // 이미지: 캐시 우선
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
    const c = r.clone(); caches.open(VERSION).then(k => k.put(e.request, c)); return r;
  })));
});
