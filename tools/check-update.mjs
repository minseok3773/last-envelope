// Run from the game root with Node 22+. No network or browser storage needed.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';

const manifest = JSON.parse(readFileSync('precache.json'));
const html = readFileSync('index.html','utf8');
assert.equal(html.match(/name="game-version" content="(\d+)"/)[1],manifest.version);
assert.equal(createHash('sha256').update(JSON.stringify(manifest.files)).digest('hex').slice(0,16),manifest.revision);
for (const [path,stamp] of Object.entries(manifest.files)) {
  const file = readFileSync(path==='./'?'index.html':path);
  const data = /\.(html|css|js|cjs|json|webmanifest|md|svg|txt)$/.test(path) ? file.toString('utf8').replace(/\r\n/g,'\n') : file;
  assert.equal(createHash('sha1').update(data).digest('hex').slice(0,10),stamp,path);
}
assert.equal(JSON.parse(readFileSync('manifest.webmanifest')).start_url,'./');
assert.match(readFileSync('src/main.js','utf8'), /'last-envelope:save:v1'/);

for (const scope of ['https://games.example/last-envelope/','https://solo.example/']) {
  const url = path => new URL(path,scope).href;
  const cacheStore = new Map(), listeners={}, reports=[], calls=[];
  const key = value => value.url || value.href || value;
  const caches = {
    async has(name) { return cacheStore.has(name); },
    async keys() { return [...cacheStore.keys()]; },
    async delete(name) { cacheStore.delete(name); },
    async open(name) {
      if (!cacheStore.has(name)) {
        const data=new Map();
        cacheStore.set(name,{
          async put(k,v) { data.set(key(k),v.clone()); },
          async match(k) { return data.get(key(k))?.clone(); },
          async delete(k) { data.delete(key(k)); },
          async keys() { return [...data.keys()].map(url=>({url})); }
        });
      }
      return cacheStore.get(name);
    }
  };
  const old=await caches.open('last-envelope-v1');
  await old.put(url('./'),new Response('old title'));
  await old.put(url('index.html'),new Response('old title'));
  await old.put(url('assets/icon.png'),new Response('old icon'));
  await old.put(url('precache-fingerprints.json'),Response.json({'assets/icon.png':'keep'}));
  if(scope.includes('/last-envelope/')) await old.put('https://games.example/other/',new Response('other'));
  const self={registration:{scope},skipWaiting:async()=>{},clients:{
    claim:async()=>{},matchAll:async()=>[{url:scope,postMessage:m=>reports.push(m)}]
  },addEventListener:(event,fn)=>{listeners[event]=fn;}};
  let offline=false, failing='src/field.js', version=manifest.version;
  const fetch=async (req,options={})=>{
    const path=key(req).slice(scope.length);
    calls.push([path,options.cache]);
    if(offline)throw Error('offline');
    if(path==='precache.json')return Response.json({version,revision:version+'a',files:{
      './':version,'index.html':version,'src/main.js':version,'src/field.js':version,'assets/icon.png':'keep'
    }});
    if(path===failing)return new Response('unavailable',{status:503});
    if(path==='index.html')return new Response('<meta name="game-version" content="'+version+'">');
    return new Response('new '+path);
  };
  vm.runInNewContext(readFileSync('sw.js','utf8'),{self,caches,URL,Response,setTimeout,clearTimeout,fetch});
  const run=(name,extra={})=>new Promise(resolve=>{
    listeners[name]({...extra,waitUntil:resolve,respondWith:resolve});
  });
  const update=()=>run('message',{data:'precache'});
  const load=async (path,mode='navigate')=>(await run('fetch',{request:{url:url(path),method:'GET',mode}})).text();
  await run('install');await run('activate');
  await Promise.all([update(),update()]);
  assert.equal(calls.filter(([url])=>url==='precache.json').length,1);
  assert.equal(reports.at(-1).error,true);
  offline=true;
  assert.equal(await load('?solo'),'old title');
  offline=false; failing=null;
  await update();
  assert.equal(reports.at(-1).version,version);
  assert.ok(!calls.some(([name])=>name==='assets/icon.png'));
  if(scope.includes('/last-envelope/'))assert.ok(await old.match('https://games.example/other/'));
  await load('./');assert.equal(calls.at(-1)[1],'no-cache');
  offline=true;
  const ready=await load('?gallery=all');
  assert.ok(ready.includes('content="'+version+'"'));
  assert.equal(await load('src/main.js?app='+version,'cors'),'new src/main.js');
  assert.equal(await load('assets/icon.png','cors'),'old icon');
  offline=false;version='next';failing='src/field.js';
  await update();assert.ok(reports.at(-1).error);
  offline=true;assert.equal(await load('index.html'),ready);
  console.log('Upgrade, interrupted download, resume and offline startup OK',new URL(scope).pathname);
}
