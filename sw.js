// Last Envelope installed app. A complete snapshot stays playable while
// its successor downloads. Keep this worker at the original installation URL.
const root = self.registration.scope;
const prefix = 'last-envelope:' + new URL(root).pathname + ':';
const metadata = prefix + 'metadata';
const indexKey = new URL('precache.json', root).href;
const legacy = 'last-envelope-v1';
let inFlight;

async function notify(data) {
  const clients = await self.clients.matchAll({includeUncontrolled:true, type:'window'});
  for (const client of clients) {
    if (client.url.startsWith(root)) client.postMessage({type:'offline-progress', ...data});
  }
}

async function installed() {
  const info = await (await caches.open(metadata)).match(indexKey);
  return info ? info.json() : null;
}

async function update() {
  const response = await fetch(indexKey, {cache:'no-store'});
  if (!response.ok) throw Error('No update manifest');
  const {files, version, revision} = await response.json();
  if (!version || !revision || !files?.['index.html'] || !files['src/main.js']) throw Error('Incomplete manifest');
  let previous = await installed();
  // A v1 installation may already hold most images, fonts and audio.
  // Its cached entry page can be older than those files, so always renew it.
  if (!previous && await caches.has(legacy)) {
    const old = await caches.open(legacy);
    const prints = await old.match(new URL('precache-fingerprints.json',root));
    if (prints) previous = {cache:legacy,files:await prints.json().catch(()=>({}))};
  }
  const names = Object.keys(files).filter(name => name !== './');
  const total = names.length;
  // Use the previous download only if its manifest was fully committed.
  const before = previous && await caches.open(previous.cache);
  const cacheName = prefix + 'build:' + revision;
  const target = await caches.open(cacheName);
  let next = 0, done = 0, failed = false;
  async function fill() {
    while (!failed && next < total) {
      const path = names[next++];
      const url = new URL(path, root);
      if (!url.href.startsWith(root)) throw Error('Outside the game folder');
      try {
        const reuse = previous?.cache !== legacy || path.startsWith('assets/');
        const saved = reuse && previous?.files[path] === files[path] && await before.match(url);
        if (!saved || previous.cache !== cacheName) {
          const fresh = saved || await fetch(url, {cache:'reload'});
          if (fresh.status !== 200) throw Error('Incomplete download');
          if (path==='index.html' && !(await fresh.clone().text()).includes('name="game-version" content="'+version+'"')) {
            throw Error('Deployment not yet complete');
          }
          await target.put(url, fresh);
        }
        if (++done % 20 === 0 && done < total) await notify({done,total});
      } catch {
        failed = true;
      }
    }
  }
  await Promise.all(Array.from({length:5}, fill));
  if (failed || done !== total) throw Error('Update interrupted');
  // Switch the offline entry point only after all of its dependencies exist.
  const info = {cache:cacheName, files, version};
  await (await caches.open(metadata)).put(indexKey, new Response(JSON.stringify(info)));
  await notify({done,total,version});
  for (const name of await caches.keys()) {
    if (name.startsWith(prefix+'build:') && name !== cacheName) await caches.delete(name);
  }
  // The original cache may be shared by other games on this origin.
  // Retire only our own old entries and never touch localStorage.
  if (await caches.has(legacy)) {
    const old = await caches.open(legacy);
    for (const req of await old.keys()) if (req.url.startsWith(root)) await old.delete(req);
  }
}
function refresh() {
  if (!inFlight) inFlight = update().catch(()=>notify({error:true})).finally(()=>{inFlight=null;});
  return inFlight;
}

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
// Never hold a game launch behind the full offline download.
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('message', event => {
  if (event.data === 'precache') event.waitUntil(refresh());
});

async function serve(req) {
  const url = new URL(req.url);
  url.search = '';
  const key = url.href === root ? new URL('index.html',root).href : url.href;
  const appFile = req.mode === 'navigate' || /\.(js|css|webmanifest|html)$/.test(url.pathname) || url.pathname.includes('/portraits/');
  let net, timer;
  try {
    // The old app accepted a fresh HTTP cache entry for up to ten minutes.
    // Revalidate the entry, styles and modules on each online launch.
    net = await Promise.race([
      fetch(req, appFile ? {cache:'no-cache'} : {}),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Slow connection')),6000);})
    ]);
    if (net.ok) return net;
  } catch {} finally { clearTimeout(timer); }
  const active = await installed();
  const fallback = await caches.open(active?.cache || legacy);
  const saved = await fallback.match(key) ||
    (req.mode === 'navigate' && (await fallback.match(new URL('index.html',root)) || await fallback.match(root)));
  // iPhones ask for audio in pieces and refuse a whole file as the answer.
  const range = saved && /^bytes=(\d+)-(\d*)$/.exec(req.headers?.get('range') || '');
  if (range) {
    const data = await saved.arrayBuffer();
    const from = +range[1], to = Math.min(range[2] ? +range[2] : Infinity, data.byteLength - 1);
    if (from <= to) return new Response(data.slice(from, to + 1), {status:206, headers:{
      'Content-Type': saved.headers.get('Content-Type') || 'application/octet-stream',
      'Content-Range': `bytes ${from}-${to}/${data.byteLength}`, 'Content-Length': String(to - from + 1), 'Accept-Ranges':'bytes'}});
  }
  return saved || net || Response.error();
}
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method === 'GET' && req.url.startsWith(root)) event.respondWith(serve(req));
});
