// Run from the game root with Node 22+. No network or browser storage needed.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';

const stamp = text => createHash('sha1').update(text).digest('hex').slice(0,10);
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
  await old.put(url('precache-fingerprints.json'),Response.json({'assets/icon.png':stamp('old icon')}));
  if(scope.includes('/last-envelope/')) await old.put('https://games.example/other/',new Response('other'));
  const self={registration:{scope},skipWaiting:async()=>{},clients:{
    claim:async()=>{},matchAll:async()=>[{url:scope,postMessage:m=>reports.push(m)}]
  },addEventListener:(event,fn)=>{listeners[event]=fn;}};
  let offline=false, failing='src/field.js', stale, version=manifest.version;
  const contents=path=>({
    'index.html':'<meta name="game-version" content="'+version+'">',
    'src/main.js':'entry '+version, 'src/field.js':'field '+version,
    'assets/icon.png':'old icon', 'assets/audio.mp3':'abcdefgh'
  })[path];
  const fetch=async (req,options={})=>{
    const path=key(req).slice(scope.length);
    calls.push(path);
    if(offline)throw Error('offline');
    if(path==='precache.json') {
      assert.equal(options.cache,'no-store');
      const files=Object.fromEntries(['index.html','src/main.js','src/field.js','assets/icon.png','assets/audio.mp3']
        .map(name=>[name,stamp(contents(name))]));
      files['./']=files['index.html'];
      return Response.json({version,revision:version+'a',files});
    }
    if(path===failing)return new Response('unavailable',{status:503});
    return new Response(path===stale?'stale':contents(path));
  };
  vm.runInNewContext(readFileSync('sw.js','utf8'),{
    self,caches,URL,Response,Headers,TextDecoder,TextEncoder,crypto,AbortController,setTimeout,clearTimeout,fetch
  });
  const run=(name,extra={})=>new Promise(resolve=>{
    listeners[name]({...extra,waitUntil:resolve,respondWith:resolve});
  });
  const update=()=>run('message',{data:'check-game-update'});
  const load=async (path,mode='navigate')=>(await run('fetch',{request:{url:url(path),method:'GET',mode}})).text();
  await run('install');await run('activate');
  await Promise.all([update(),run('message',{data:'precache'})]);
  assert.equal(calls.filter(path=>path==='precache.json').length,1);
  assert.equal(reports.at(-1).error,true);
  offline=true;
  assert.equal(await load('?solo'),'old title');
  offline=false; failing=null;
  await update();
  assert.equal(reports.at(-1).version,version);
  assert.ok(!calls.includes('assets/icon.png'));
  if(scope.includes('/last-envelope/'))assert.ok(await old.match('https://games.example/other/'));
  const ready=contents('index.html'), entry=contents('src/main.js');
  calls.length=0;
  await update();
  assert.equal(await load('./'),ready);
  assert.equal(await load('?install'),ready);
  assert.equal(await load('src/main.js?app='+version,'cors'),entry);
  assert.deepEqual(calls,['precache.json'],'unchanged launch re-downloaded game data');
  offline=true;
  assert.equal(await load('?gallery=all'),ready);
  assert.equal(await load('assets/icon.png','cors'),'old icon');
  const audio=await run('fetch',{request:{url:url('assets/audio.mp3'),method:'GET',headers:new Headers({range:'bytes=2-5'})}});
  assert.equal(audio.status,206);
  assert.equal(await audio.text(),'cdef');

  // Simulate a broken patch, then a CDN returning stale bytes with HTTP 200.
  offline=false;version=String(Number(version)+1);failing='src/field.js';
  calls.length=0;
  await update();assert.ok(reports.at(-1).error);
  assert.equal(await load('index.html'),ready);
  assert.equal(await load('src/main.js','cors'),entry);
  assert.deepEqual(calls.sort(),['index.html','precache.json','src/field.js','src/main.js']);
  offline=true;assert.equal(await load('?title'),ready);
  offline=false;failing=null;stale='src/field.js';
  await update();assert.ok(reports.at(-1).error);
  assert.equal(await load('./'),ready);
  calls.length=0;stale=null;
  await update();
  assert.equal(reports.at(-1).version,version);
  assert.deepEqual(calls,['precache.json','src/field.js'],'failed patch did not resume');
  assert.equal(await load('./'),contents('index.html'));
  assert.equal(await load('src/main.js','cors'),contents('src/main.js'));
  const current=contents('index.html');
  version=manifest.version;
  await update();assert.ok(reports.at(-1).error);
  assert.equal(await load('./'),current,'older release must not replace a newer one');
  console.log('Migration, incremental downloads, integrity, retry, audio ranges and offline play OK',new URL(scope).pathname);
}

// Exercise the launch gate without waiting for real browser timers.
function launch({online=true, canResume=true, guard=null}={}) {
  const events = {}, messages = [], timers = new Map();
  const on = (event,fn)=>events[event]=fn;
  const controller = {postMessage: message=>messages.push(message)};
  const serviceWorker = {
    controller, addEventListener:on, register:async()=>({}), ready:Promise.resolve({active:controller})
  };
  const screen = {
    '#check-update':{}, '#update-status':{}, '#inst-offline':{},
    '#boot':{querySelector:()=>({}),classList:{toggle(){}},style:{setProperty(){}}},
    'meta[name="game-version"]':{content:manifest.version}
  };
  const ctx = {
    navigator:{serviceWorker,onLine:online},
    document:{querySelector:k=>screen[k],addEventListener:on},
    location:{pathname:'/last-envelope/',reload:()=>ctx.reloads++},reloads:0,
    sessionStorage:{getItem:()=>guard,setItem:(k,v)=>{guard=v;}},
    addEventListener:on,setTimeout:(fn,ms)=>{timers.set(ms,fn);return ms;},clearTimeout:id=>timers.delete(id),
    canResume:()=>canResume,
  };
  const src=readFileSync('src/updates.js','utf8').replace('export function checkUpdates','function checkUpdates');
  const gate=vm.runInNewContext(src+'\ncheckUpdates(canResume)',ctx);
  const send=data=>events.message({source:controller,data:{type:'offline-progress',...data}});
  return {ctx,events,gate,messages,timers,send};
}
const next=String(Number(manifest.version)+1);
const complete={done:2,total:2,version:next,revision:'release-2',patch:true};
const boot=launch();
assert.deepEqual(boot.messages,['check-game-update']);
boot.send({done:1,total:2,target:next,patch:true});
assert.equal(boot.ctx.reloads,0);
assert.ok(!boot.timers.has(3000),'patch must extend the startup timeout');
boot.send(complete);boot.send(complete);
assert.equal(boot.ctx.reloads,1);
const repeated=launch({guard:complete.revision});
repeated.send(complete);await repeated.gate;
assert.equal(repeated.ctx.reloads,0,'automatic reload loop');
const playing=launch({online:false,canResume:false});
await playing.gate;
assert.equal(playing.messages.length,0);
playing.ctx.navigator.onLine=true;playing.events.online();
assert.equal(playing.messages.length,1);
playing.send(complete);playing.events.visibilitychange();
assert.equal(playing.ctx.reloads,0,'interrupted a dialogue or unsaved progress');
const slow=launch();
slow.timers.get(3000)();await slow.gate;
slow.events.pointerdown();
slow.send(complete);
assert.equal(slow.ctx.reloads,0,'reloaded during active play');
slow.events.visibilitychange();
assert.equal(slow.ctx.reloads,1,'did not apply the pending update on safe resume');
const fresh=launch();
fresh.send({done:0,total:100,target:manifest.version});
await fresh.gate;
assert.equal(fresh.ctx.reloads,0,'initial offline storage should not block startup');
console.log('Automatic launch, reload guard, slow network, reconnect and safe resume OK');
