const CACHE = 'lyth-pwa-v2';
const CORE = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(CORE.map((u) => c.add(new Request(u, {cache: 'reload'})).catch(() => {})));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // الفيديو بيتشغّل من الشبكة على طول (مش بيتخزن) عشان مياكلش مساحة على الموبايل
  if (req.destination === 'video' || url.pathname.indexOf('/videos/') !== -1) return;

  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res && res.status === 200 && res.type === 'basic') {
          const c = await caches.open(CACHE);
          c.put(req, res.clone());
        }
        return res;
      } catch (err) {
        const c = await caches.open(CACHE);
        const hit = await c.match(req, {ignoreSearch: true});
        if (hit) return hit;
        const home = await c.match('./index.html');
        if (home) return home;
        throw err;
      }
    })());
    return;
  }

  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const cached = await c.match(req);
    const net = fetch(req).then((res) => {
      if (res && res.status === 200 && res.type === 'basic') c.put(req, res.clone());
      return res;
    }).catch(() => null);
    return cached || (await net) || Response.error();
  })());
});
