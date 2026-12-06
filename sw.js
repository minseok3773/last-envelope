// Offline support for 마지막 봉투.
// Network first (so updates show up right away), saved copy when offline.
// On install, and whenever the page asks, it saves every file listed in precache.json.
const CACHE = 'last-envelope-v1';

async function precache(report) {
  const cache = await caches.open(CACHE);
  const list = await (await fetch('precache.json', { cache: 'no-store' })).json();
  let done = 0;
  for (const url of list) {
    if (!(await cache.match(url))) {
      try { const r = await fetch(url, { cache: 'no-cache' }); if (r.ok) await cache.put(url, r); } catch {}
    }
    done++;
    if (report && (done % 10 === 0 || done === list.length)) report({ type: 'offline-progress', done, total: list.length });
  }
}

async function tell(msg) {
  for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage(msg);
}

self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(precache().catch(() => {})); });
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('message', (e) => {
  if (e.data === 'precache') e.waitUntil(precache(tell).catch(() => tell({ type: 'offline-progress', error: true })));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = new URL(req.url); key.search = '';           // ?install etc. share one saved copy
    try {
      const net = await Promise.race([
        fetch(req),
        new Promise((_, no) => setTimeout(() => no(new Error('slow')), 6000)),
      ]);
      if (net.ok) cache.put(key, net.clone());
      return net;
    } catch {
      const saved = await cache.match(key) || (req.mode === 'navigate' && await cache.match('./'));
      return saved || Response.error();
    }
  })());
});
