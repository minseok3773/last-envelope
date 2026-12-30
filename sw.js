// The worker URL and scope are shared with existing home-screen installations.
const root = self.registration.scope;
const prefix = 'last-envelope:' + new URL(root).pathname + ':';
const metadata = prefix + 'metadata';
const indexKey = new URL('precache.json', root).href;
const legacy = 'last-envelope-v1';
const storage = prefix + 'files';
let inFlight, active;

// A file's stamp is part of its local key only. Unchanged files are shared by
// successive releases, and an incomplete patch cannot overwrite the live copy.
function localKey(path, stamp) {
  const url = new URL(path, root);
  if (!url.href.startsWith(root) || url.search || url.hash) throw Error('Invalid game path');
  url.searchParams.set('build', stamp);
  return url.href;
}

async function notify(data) {
  const clients = await self.clients.matchAll({includeUncontrolled:true, type:'window'});
  for (const client of clients) {
    if (client.url.startsWith(root)) client.postMessage({type:'offline-progress', ...data});
  }
}

async function installed() {
  if (active) return active;
  const info = await (await caches.open(metadata)).match(indexKey);
  return info ? info.json() : null;
}

async function download(url) {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 15000);
  try {
    const response = await fetch(url, {cache:'no-store', signal:abort.signal});
    if (response.status !== 200) throw Error('Incomplete download');
    // Read the body before clearing the timeout, including on slow connections.
    const bytes = await response.arrayBuffer();
    return {response, bytes};
  } finally { clearTimeout(timer); }
}

// Match tools/build-offline.cjs, including text checkouts with CRLF. A CDN may
// still serve one old file with HTTP 200 while a deployment is propagating.
async function verify(path, bytes, stamp, version) {
  if (/\.(html|css|js|cjs|json|webmanifest|md|svg|txt)$/.test(path)) {
    const text = new TextDecoder().decode(bytes);
    if (path === 'index.html' && !text.includes('name="game-version" content="'+version+'"')) {
      throw Error('Unexpected game version');
    }
    if (text.includes('\r\n')) bytes = new TextEncoder().encode(text.replace(/\r\n/g,'\n'));
  }
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-1', bytes));
  const actual = Array.from(digest.subarray(0,5), b=>b.toString(16).padStart(2,'0')).join('');
  if (actual !== stamp) throw Error('Deployment not yet complete');
}

async function update() {
  const manifest = await download(indexKey);
  const {files, version, revision} = JSON.parse(new TextDecoder().decode(manifest.bytes));
  if (!/^\d+$/.test(version) || !revision || !files?.['index.html'] || !files['src/main.js']) {
    throw Error('Incomplete manifest');
  }
  let previous = await installed();
  if (Number(previous?.version) > Number(version)) throw Error('Stale manifest');
  const target = await caches.open(storage);
  const existing = new Set((await target.keys()).map(req=>req.url));
  const required = new Set(), missing = [];
  for (const [path, stamp] of Object.entries(files)) {
    if (path === './') continue;
    const key = localKey(path, stamp);
    required.add(key);
    if (!existing.has(key)) missing.push({path,stamp,key});
  }
  const total = missing.length;
  if (!total && previous?.cache === storage && previous.revision === revision) {
    active = previous;
    return notify({done:0,total,version});
  }
  // A fix may be published without changing the displayed version number.
  const patch = previous?.cache === storage && previous.revision !== revision;
  await notify({done:0,total,target:version,patch});
  // Migrate previously downloaded assets from both earlier cache formats.
  if (!previous && await caches.has(legacy)) {
    const old = await caches.open(legacy);
    const prints = await old.match(new URL('precache-fingerprints.json',root));
    if (prints) previous = {cache:legacy,files:await prints.json().catch(()=>({}))};
  }
  const before = previous && previous.cache !== storage && await caches.open(previous.cache);
  let next = 0, done = 0, failed = false;
  async function fill() {
    while (!failed && next < total) {
      const {path,stamp,key} = missing[next++];
      try {
        const url = new URL(path, root);
        const reuse = before && (previous.cache !== legacy || path.startsWith('assets/'));
        const saved = reuse && previous.files[path] === stamp && await before.match(url);
        if (saved) await target.put(key, saved);
        else {
          const {response, bytes} = await download(url);
          await verify(path, bytes, stamp, version);
          // The fetch body is already decoded. Never label it compressed again.
          const headers = new Headers(response.headers);
          headers.delete('content-encoding');
          headers.set('content-length', String(bytes.byteLength));
          await target.put(key, new Response(bytes, {headers}));
        }
        if (++done < total && (total <= 30 || done % 20 === 0)) await notify({done,total,target:version,patch});
      } catch { failed = true; }
    }
  }
  await Promise.all(Array.from({length:5}, fill));
  if (failed || done !== total) throw Error('Update interrupted');

  // Only this single metadata write makes the new game visible to launches.
  const info = {cache:storage, files, version, revision};
  await (await caches.open(metadata)).put(indexKey, new Response(JSON.stringify(info)));
  active = info;
  // Housekeeping failure must not invalidate a committed, playable game.
  await cleanUp(target,existing,required).catch(()=>{});
  await notify({done,total,version,patch,revision});
}

async function cleanUp(target,existing,required) {
  for (const key of existing) if (!required.has(key)) await target.delete(key);
  for (const name of await caches.keys()) {
    if (name.startsWith(prefix+'build:')) await caches.delete(name);
  }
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
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('message', event => {
  if (event.data === 'precache' || event.data === 'check-game-update') event.waitUntil(refresh());
});

// iPhones request audio in pieces, even when the entire file is cached.
async function playback(req, saved) {
  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers?.get('range') || '');
  if (!range) {
    // CacheStorage owns freshness. A second, browser-level cache must not
    // reuse old scripts or styles after an in-place update at the same URL.
    const headers = new Headers(saved.headers);
    headers.set('Cache-Control','no-store');
    return new Response(saved.body, {headers, status:saved.status});
  }
  const data = await saved.arrayBuffer();
  const from = +range[1], to = Math.min(range[2] ? +range[2] : Infinity, data.byteLength - 1);
  if (from > to) return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+data.byteLength}});
  return new Response(data.slice(from, to + 1), {status:206, headers:{
    'Content-Type': saved.headers.get('Content-Type') || 'application/octet-stream',
    'Content-Range': `bytes ${from}-${to}/${data.byteLength}`, 'Content-Length': String(to - from + 1), 'Accept-Ranges':'bytes'}});
}

async function serve(req) {
  const url = new URL(req.url);
  url.search = '';
  const path = url.href === root ? 'index.html' : url.href.slice(root.length);
  const current = await installed().catch(()=>null);
  // Boot the last complete release, even when a new deploy is only half online.
  if (current?.cache === storage && current.files[path]) {
    const saved = await (await caches.open(storage)).match(localKey(path,current.files[path]));
    if (saved) return playback(req, saved);
  }
  // No snapshot yet, or still on the old updater. Fetch current modules online
  // and retain the old offline entry point until migration has completed.
  let net, timer;
  try {
    net = await Promise.race([
      fetch(req, {cache:'no-cache'}),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Slow connection')),6000);})
    ]);
    if (net.ok) return net;
  } catch {} finally { clearTimeout(timer); }
  const fallback = await caches.open(current?.cache || legacy);
  const saved = await fallback.match(new URL(path, root)) ||
    (req.mode === 'navigate' && (await fallback.match(new URL('index.html',root)) || await fallback.match(root)));
  return saved ? playback(req, saved) : net || Response.error();
}
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method === 'GET' && req.url.startsWith(root)) event.respondWith(serve(req));
});
