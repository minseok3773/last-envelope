// Offline support for 마지막 봉투.
// Network first (so updates show up right away), saved copy when offline.
// On install, and whenever the page asks, it saves every file listed in precache.json.
// precache.json gives each file a fingerprint; a saved file whose fingerprint changed is downloaded again,
// so the offline copy follows game updates too.
const CACHE = 'last-envelope-v1';
const PRINTS = 'precache-fingerprints.json'; // what we saved, by fingerprint (kept in the cache, not a real file)

async function precache(report) {
  const cache = await caches.open(CACHE);
  const data = await (await fetch('precache.json', { cache: 'no-store' })).json();
  const want = Array.isArray(data) ? Object.fromEntries(data.map((u) => [u, ''])) : data.files;
  const old = await cache.match(PRINTS);
  const have = old ? await old.json() : {};
  const keep = () => cache.put(PRINTS, new Response(JSON.stringify(have), { headers: { 'Content-Type': 'application/json' } }));
  const list = Object.keys(want);
  let done = 0, fetched = 0;
  for (const url of list) {
    const current = want[url] && have[url] === want[url] && (await cache.match(url));
    if (!current) {
      try {
        const r = await fetch(url, { cache: 'reload' });
        if (r.status === 200) { await cache.put(url, r); have[url] = want[url]; fetched++; }
      } catch {}
      if (fetched && fetched % 20 === 0) await keep();
    }
    done++;
    if (report && (done % 10 === 0 || done === list.length)) report({ type: 'offline-progress', done, total: list.length });
  }
  // files the game no longer uses
  for (const url of Object.keys(have)) if (!(url in want)) { await cache.delete(url); delete have[url]; }
  await keep();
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
      if (net.status === 200) cache.put(key, net.clone()).catch(() => {}); // not partial (206) audio pieces
      return net;
    } catch {
      const saved = await cache.match(key) || (req.mode === 'navigate' && await cache.match('./'));
      return saved || Response.error();
    }
  })());
});
