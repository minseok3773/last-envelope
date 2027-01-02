import { HandLandmarker } from '@mediapipe/tasks-vision';
import { geoOrthographic, geoPath, geoContains, geoDistance, geoGraticule10 } from 'd3-geo';
import { feature } from 'topojson-client';
import coarse from 'world-atlas/countries-110m.json';
import fine from 'world-atlas/countries-50m.json';
import names from 'korean-names';
import { isGrab, palm } from './gesture.js';
import ALL from './places.js';
import PHOTOS from './photos.json';
const PLACES = ALL.map(p => ({ ...p, sites: p.sites.filter(s => PHOTOS[s[0]]) })).filter(p => p.sites.length); // 사진이 있는 곳만

const $ = id => document.getElementById(id);
const canvas = $('c'), g = canvas.getContext('2d'), over = $('h'), hg = over.getContext('2d'), video = $('cam');
const INK = '#1d2a3a', HOME = [-127.8, -36.3], LAND = ['#f6e7b8', '#f2b8a0', '#b9dba6', '#f5cf7a', '#d9c2e6'];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- 지구본 ----------
const load = t => feature(t, t.objects.countries).features;
const low = load(coarse), high = load(fine), grid = geoGraticule10();
const colour = f => LAND[(+f.id || 7) * 7 % LAND.length];
const proj = geoOrthographic().clipAngle(90).precision(0.5), path = geoPath(proj, g);
let W, H, rot = [...HOME], zoom = 1, vel = [0, 0], glide = null, movedAt = 0, dirty = true, named = true, namedAt = 0;

const radius = () => Math.min(W, H) * 0.37 * zoom;
const touch = () => { movedAt = performance.now(); dirty = true; named = false; };
function size() {
  const r = Math.min(devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  canvas.width = W * r; canvas.height = H * r;
  over.width = W * r; over.height = H * r;
  g.setTransform(r, 0, 0, r, 0, 0); hg.setTransform(r, 0, 0, r, 0, 0);
  dirty = true;
}
function spin(dx, dy) {
  const k = 57.3 / radius();
  rot[0] += dx * k; rot[1] = clamp(rot[1] - dy * k, -80, 80);
  touch();
}
function scale(f) { zoom = clamp(zoom * f, 0.6, 5); touch(); }

function drawGlobe(detail) {
  const r = radius(), x = W / 2, y = H / 2 - 12;
  proj.scale(r).translate([x, y]).rotate(rot);
  g.fillStyle = '#e0ab1f';
  g.beginPath(); g.ellipse(x, y + r * 1.06, r * 0.62, r * 0.07, 0, 0, 7); g.fill();
  const sea = g.createLinearGradient(x - r, y - r, x + r, y + r);
  sea.addColorStop(0, '#4ea6dc'); sea.addColorStop(1, '#2871b3');
  g.fillStyle = sea; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.strokeStyle = '#ffffff40'; g.lineWidth = 1; g.beginPath(); path(grid); g.stroke();
  g.strokeStyle = '#6b5a3f'; g.lineWidth = 0.7;
  const list = detail ? high : low;
  LAND.forEach(c => {
    g.fillStyle = c; g.beginPath();
    for (const f of list) if (colour(f) === c) path(f);
    g.fill(); g.stroke();
  });
  g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
  for (const q of [...PLACES].sort((a, b) => (a === near) - (b === near))) {
    if (geoDistance(q.at, [-rot[0], -rot[1]]) > 1.45) continue;
    const [a, b] = proj(q.at), on = q === near;
    g.beginPath(); g.moveTo(a, b); g.arc(a, b - 15, 8, 0.8 * Math.PI, 0.2 * Math.PI); g.closePath();
    g.fillStyle = '#e4472f'; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
    if (on || zoom > 2.2) {
      g.font = '800 17px Pretendard,"Apple SD Gothic Neo","Malgun Gothic",sans-serif'; g.textAlign = 'center';
      g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = '#fffaf0'; g.strokeText(q.city, a, b - 30); g.fillStyle = INK; g.fillText(q.city, a, b - 30);
    }
  }
  // 가운데 표시
  g.strokeStyle = '#e4472f'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 9, 0, 7); g.stroke();
}
function showName() {
  const at = [-rot[0], -rot[1]], f = high.find(f => geoContains(f, at));
  $('name').textContent = f ? names[f.id] || f.properties.name : '바다';
  // 가운데에 가장 가까운 여행지를 권한다. 나라가 넓으면 그 나라 안 어디든 된다.
  const by = [...PLACES].sort((a, b) => geoDistance(a.at, at) - geoDistance(b.at, at))[0];
  near = PLACES.find(p => p.id === f?.id) || (geoDistance(by.at, at) < 0.12 ? by : null);
  $('visit').hidden = !near || !!site;
  if (near) $('visit').textContent = near.city + ' 둘러보기';
}

const move = (dx, dy) => site ? pan(dx, dy) : spin(dx, dy);
const grow = f => site ? enlarge(f) : scale(f);
function flyTo(at, z, then) {
  vel = [0, 0];
  const turn = -at[0] - rot[0];
  rot[0] = -at[0] - (((turn + 180) % 360 + 360) % 360 - 180);   // 가까운 쪽으로 돈다
  glide = { to: [-at[0], -at[1]], zoom: z, then };
}

// ---------- 문화재 둘러보기 ----------
let near = null, site = null, view = null, aim = null, spot = -1;
const room = () => {                       // 설명판을 뺀 사진 자리
  const r = $('site').getBoundingClientRect();
  return r.left > 40 ? { w: r.left, h: H } : { w: W, h: r.top };
};
const fit = () => { const q = room(); return Math.min(q.w / site.img.naturalWidth, q.h / site.img.naturalHeight); };
const full = () => { const q = room(); return Math.max(q.w / site.img.naturalWidth, q.h / site.img.naturalHeight) / fit(); };
const whole = () => site.img.naturalHeight > site.img.naturalWidth ? 1 : full(); // 세로로 긴 사진은 잘리지 않게 전체부터 보인다
function bound() {
  const q = room(), k = fit() * view.z;
  for (const [a, side, len] of [['x', q.w, site.img.naturalWidth], ['y', q.h, site.img.naturalHeight]]) {
    const half = side / 2 / (len * k);
    view[a] = half >= 0.5 ? 0.5 : clamp(view[a], half, 1 - half);
  }
  dirty = true;
}
function pan(dx, dy) { if (!view) return; const k = fit() * view.z; aim = null; view.x -= dx / (site.img.naturalWidth * k); view.y -= dy / (site.img.naturalHeight * k); bound(); }
function enlarge(f) { if (!view) return; aim = null; view.z = clamp(view.z * f, 1, 8); bound(); }
function visit(place, n = 0) {
  const [key, title, era, text, ask] = place.sites[n], photo = PHOTOS[key], img = new Image(), total = place.sites.length;
  site = { place, n, key, img, photo }; view = null; aim = null; spot = -1; vel = [0, 0]; glide = null;
  document.body.classList.add('touring'); $('site').hidden = false; $('visit').hidden = true;
  $('where').textContent = `${place.country} ${place.city}` + (total > 1 ? `, ${total}곳 중 ${n + 1}번째` : '');
  $('title').textContent = title; $('era').textContent = era; $('text').textContent = text; $('ask').textContent = ask;
  $('spots').replaceChildren(...photo.spots.map(([x, y, z, name, about], i) => {
    const b = document.createElement('button'), s = document.createElement('strong'), t = document.createElement('span');
    b.dataset.hand = ''; b.id = 'spot' + i; s.textContent = `${i + 1}. ${name}`; t.textContent = about; b.append(s, t); b.onclick = () => look(i);
    return b;
  }));
  $('prev').hidden = $('next').hidden = total < 2;
  $('credit').textContent = `사진: ${photo.author}, ${photo.license} (크기 조정)`; $('credit').href = photo.page;
  $('panel').scrollTop = 0;
  canvas.setAttribute('aria-label', title + ' 사진'); dirty = true;
  img.onload = () => { if (site?.img === img) { view = { x: 0.5, y: 0.5, z: whole() }; bound(); } };
  img.onerror = () => { if (site?.img === img) $('text').textContent = text + ' (사진을 불러오지 못했습니다. 인터넷 연결을 확인해주세요.)'; };
  const held = $('ph-' + key);
  img.src = held ? 'data:image/webp;base64,' + held.textContent : `photos/${key}.webp`;
}
function look(i) {
  if (!view) return;
  spot = spot === i ? -1 : i;              // 같은 곳을 다시 누르면 전체 사진으로
  const s = site.photo.spots[i];
  aim = spot < 0 ? { x: 0.5, y: 0.5, z: whole() } : { x: s[0], y: s[1], z: full() * s[2] };
  [...$('spots').children].forEach((b, k) => b.setAttribute('aria-pressed', k === spot));
}
function leave() {
  if (!site) return;
  const at = site.place.at; site = view = aim = null; vel = [0, 0];
  document.body.classList.remove('touring'); $('site').hidden = true; canvas.setAttribute('aria-label', '손이나 마우스로 돌리는 지구본');
  rot = [-at[0], -at[1]]; flyTo(at, 1); touch();
}
const mark = s => { const q = room(), k = fit() * view.z; return [q.w / 2 + (s[0] - view.x) * site.img.naturalWidth * k, q.h / 2 + (s[1] - view.y) * site.img.naturalHeight * k]; };
function drawPhoto() {
  const q = room();
  g.fillStyle = INK; g.fillRect(0, 0, W, H);
  if (!view) return;
  const k = fit() * view.z, w = site.img.naturalWidth * k, h = site.img.naturalHeight * k;
  g.save(); g.beginPath(); g.rect(0, 0, q.w, q.h); g.clip();
  g.drawImage(site.img, q.w / 2 - view.x * w, q.h / 2 - view.y * h, w, h);
  site.photo.spots.forEach((s, i) => {
    const [x, y] = mark(s), on = i === spot;
    if (on) return;                        // 자세히 보는 동안에는 가리지 않는다
    g.beginPath(); g.arc(x, y, 17, 0, 7); g.fillStyle = '#e4472f'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke();
    g.fillStyle = '#fff'; g.font = '800 18px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i + 1, x, y + 1); g.textBaseline = 'alphabetic';
  });
  g.restore();
}

// ---------- 손 ----------
let lastTick = 0, hands = [], marker = null, stream = null, lastFrame = -1, seenAt = 0, grabs = [], raf = 0, session = 0;
const FINGERS = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];

function toScreen(p) {           // 거울처럼 좌우를 뒤집고, 화면을 꽉 채우도록 맞춘다
  const s = Math.max(W / video.videoWidth, H / video.videoHeight);
  return { x: W / 2 - (p.x - 0.5) * video.videoWidth * s, y: H / 2 + (p.y - 0.5) * video.videoHeight * s };
}
function track(found) {
  const old = [...hands];
  hands = found.slice(0, 2).map(raw => {
    const p = raw.map(toScreen), c = palm(p);
    // 직전 프레임에서 가장 가까운 손과 잇는다
    let i = -1, best = Math.max(W, H) * 0.3;
    old.forEach((h, j) => { const q = palm(h.p), n = Math.hypot(q.x - c.x, q.y - c.y); if (n < best) { best = n; i = j; } });
    const h = i >= 0 ? old.splice(i, 1)[0] : { p, grab: false, count: 0, id: Math.random() };
    const a = clamp(0.35 + best / 60, 0.35, 0.9);   // 천천히 움직이면 떨림을 줄이고, 빠르면 바로 따라간다
    h.p = h.p.map((q, k) => ({ x: q.x + (p[k].x - q.x) * a, y: q.y + (p[k].y - q.y) * a }));
    const now = isGrab(p, h.grab);
    h.count = now === h.grab ? 0 : h.count + 1;
    if (h.count >= 2) { h.grab = now; h.count = 0; }
    return h;
  });
  if (hands.length) seenAt = performance.now();

  const held = hands.filter(h => h.grab).map(h => ({ id: h.id, ...palm(h.p) }));
  const same = held.length === grabs.length && held.every(h => grabs.some(b => b.id === h.id));
  if (glide?.then) vel = [0, 0];            // 여행지로 가는 동안에는 손떨림에 취소되지 않는다
  else if (same && held.length === 1) {
    const dx = held[0].x - grabs[0].x, dy = held[0].y - grabs[0].y;
    glide = null; move(dx, dy); vel = [dx, dy];
  } else if (same && held.length === 2) {
    const gap = b => Math.max(40, Math.hypot(b[0].x - b[1].x, b[0].y - b[1].y));
    glide = null; grow(gap(held) / gap(grabs)); vel = [0, 0];
  } else if (held.length) vel = [0, 0];
  grabs = held;
}
function drawHand(h) {
  const p = h.p, w = clamp(Math.hypot(p[5].x - p[17].x, p[5].y - p[17].y) * 0.3, 9, 60);
  const shape = (extra, c) => {
    hg.strokeStyle = hg.fillStyle = c; hg.lineJoin = hg.lineCap = 'round';
    const line = (ids, width, close) => {
      hg.lineWidth = width + extra; hg.beginPath();
      ids.forEach((i, k) => hg[k ? 'lineTo' : 'moveTo'](p[i].x, p[i].y));
      if (close) { hg.closePath(); hg.fill(); }
      hg.stroke();
    };
    line([0, 1, 2, 5, 9, 13, 17], w, true);
    FINGERS.forEach(f => line(f, w));
  };
  shape(8, INK);
  shape(0, h.grab ? '#ff7a5c' : '#fffaf0');
  hg.strokeStyle = '#1d2a3a55'; hg.lineWidth = 2;     // 손가락 사이 구분선
  FINGERS.slice(1).forEach(f => { hg.beginPath(); f.forEach((i, k) => hg[k ? 'lineTo' : 'moveTo'](p[i].x, p[i].y)); hg.stroke(); });
}

// 편 손의 검지 끝으로 단추를 잠시 가리키면 눌린다
const DWELL = 1100;
let over1 = null, since = 0, fired = false;
function point(now) {
  let el = null, tipAt = null;
  for (const h of hands) {
    if (h.grab) continue;
    const e = document.elementFromPoint(h.p[8].x, h.p[8].y)?.closest('[data-hand]');
    if (e) { el = e; tipAt = h.p[8]; break; }
  }
  if (el !== over1) { over1?.classList.remove('aimed'); el?.classList.add('aimed'); over1 = el; since = now; fired = false; }
  if (!el || fired) return;
  const part = (now - since) / DWELL;
  hg.lineWidth = 9; hg.strokeStyle = '#fff'; hg.beginPath(); hg.arc(tipAt.x, tipAt.y, 30, 0, 7); hg.stroke();
  hg.lineWidth = 7; hg.strokeStyle = '#e4472f'; hg.beginPath(); hg.arc(tipAt.x, tipAt.y, 30, -1.57, -1.57 + 6.29 * Math.min(1, part)); hg.stroke();
  if (part >= 1) { fired = true; el.click(); }
}

// ---------- 화면 반복 ----------
function loop() {
  raf = requestAnimationFrame(loop);
  const now = performance.now(), dt = Math.min(now - lastTick, 400), ease = still ? 1 : 1 - Math.exp(-dt / 170);
  lastTick = now;
  if (stream && marker && video.readyState >= 2 && video.currentTime !== lastFrame) {
    lastFrame = video.currentTime;
    track(marker.detectForVideo(video, now).landmarks);
  }
  if (!grabs.length && !drag.size && !glide && Math.hypot(...vel) > 0.3) {
    if (still) vel = [0, 0]; else { move(...vel); vel = vel.map(v => v * 0.93 ** (dt / 16)); }
  }
  if (glide && !site) {
    const k = ease, left = glide.to.map((v, i) => v - rot[i]);
    rot = rot.map((v, i) => v + left[i] * k); zoom += (glide.zoom - zoom) * k; touch();
    if (Math.hypot(...left) < 0.1 && Math.abs(zoom - glide.zoom) < 0.02) { const { to, then } = glide; rot = [...to]; zoom = glide.zoom; glide = null; then?.(); }
  }
  if (aim && view) {
    const k = ease, a = aim;
    for (const c of ['x', 'y', 'z']) view[c] += (a[c] - view[c]) * k;
    const near = Math.abs(a.z - view.z) < 0.01 && Math.hypot(a.x - view.x, a.y - view.y) < 0.001;
    bound(); aim = near ? null : a;
  }
  const rest = now - movedAt > 220;
  if (!site && !named && (rest || now - namedAt > 400)) { namedAt = now; showName(); named = rest; dirty = true; }
  if (stream && marker) tip(now - seenAt > 1200 ? '카메라 앞에 손을 보여주세요' :
    grabs.length > 1 ? '두 손으로 잡았어요. 벌리거나 모아보세요' : grabs.length ? '잡았어요. 그대로 움직여보세요' : '주먹으로 잡고, 단추는 검지로 잠시 가리키세요');
  hg.clearRect(0, 0, W, H);
  hands.forEach(drawHand);
  if (stream) point(now);
  if (!dirty) return;
  dirty = false;
  g.clearRect(0, 0, W, H);
  if (site) drawPhoto(); else drawGlobe(rest && !grabs.length);
}
function tip(s) { const t = $('tip'); t.hidden = !s; if (t.textContent !== s) t.textContent = s; }

// ---------- 카메라 ----------
async function unpack(id, type) {
  const bin = Uint8Array.from(atob($(id).textContent.trim()), c => c.charCodeAt(0));
  const s = new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Blob([await new Response(s).arrayBuffer()], { type });
}
let making;
function prepare() {
  return making ||= (async () => {
    if (document.readyState !== 'complete') await new Promise(r => addEventListener('load', r, { once: true }));
    const [js, wasm, model] = await Promise.all([unpack('mp-js', 'text/javascript'), unpack('mp-wasm', 'application/wasm'), unpack('mp-model', '')]);
    const files = { wasmLoaderPath: URL.createObjectURL(js), wasmBinaryPath: URL.createObjectURL(wasm) };
    const buf = new Uint8Array(await model.arrayBuffer());
    const make = delegate => HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetBuffer: buf.slice(), delegate }, runningMode: 'VIDEO', numHands: 2 });
    try { return await make('GPU'); } catch { return make('CPU'); }
  })().catch(e => { making = null; throw e; });
}
const WHY = {
  NotAllowedError: '카메라 사용이 막혀 있습니다. 브라우저 설정에서 카메라를 허용한 뒤 다시 눌러주세요. 카카오톡에서 열었다면 크롬이나 사파리로 열어주세요.',
  NotFoundError: '카메라를 찾지 못했습니다. 웹캠이 연결됐는지 확인해주세요.',
  NotReadableError: '다른 프로그램이 카메라를 쓰고 있습니다. 화상회의 등을 끄고 다시 눌러주세요.',
};
async function startCamera() {
  const mine = ++session, go = $('go');
  go.disabled = $('toggle').disabled = true; go.textContent = '준비하는 중'; $('err').hidden = true;
  tip(document.readyState === 'complete' ? '카메라를 준비하고 있습니다' : '처음 한 번은 내려받느라 시간이 걸립니다');
  let s;
  try {
    if (!navigator.mediaDevices) throw new Error('이 브라우저에서는 카메라를 쓸 수 없습니다. 크롬, 엣지, 사파리로 열어주세요.');
    s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } });
    if (mine !== session) return s.getTracks().forEach(t => t.stop());
    video.srcObject = s; await video.play();
    const m = await prepare();
    if (mine !== session) return s.getTracks().forEach(t => t.stop());
    marker = m; stream = s; seenAt = performance.now();
    s.getVideoTracks()[0].onended = () => { if (stream === s) { stopCamera(); fail('카메라 연결이 끊겼습니다. 다시 연결한 뒤 눌러주세요.'); } };
    $('start').hidden = true; $('mirror').hidden = false; $('toggle').textContent = '카메라 끄기';
  } catch (e) {
    s?.getTracks().forEach(t => t.stop());
    if (mine === session) { console.error(e); stopCamera(); fail(WHY[e.name] || (/[가-힣]/.test(e.message) ? e.message : '손 인식을 시작하지 못했습니다. 크롬이나 엣지 최신 버전으로 열어주세요.')); }
  } finally {
    if (mine === session || !stream) { go.disabled = $('toggle').disabled = false; go.textContent = '카메라 켜고 시작'; }
  }
}
function fail(msg) { $('err').textContent = msg; $('err').hidden = false; $('start').hidden = false; }
function stopCamera() {
  session++;
  stream?.getTracks().forEach(t => t.stop());
  stream = null; video.srcObject = null; hands = []; grabs = []; vel = [0, 0]; dirty = true; tip('');
  $('go').disabled = $('toggle').disabled = false; $('go').textContent = '카메라 켜고 시작';
  video.classList.add('off'); $('mirror').hidden = true; $('mirror').textContent = '내 모습 보기'; $('mirror').setAttribute('aria-pressed', false);
  $('toggle').textContent = '카메라 켜기';
}

// ---------- 마우스, 터치, 키보드 ----------
const drag = new Map();
let press = null;
canvas.onpointerdown = e => { canvas.setPointerCapture(e.pointerId); drag.set(e.pointerId, [e.clientX, e.clientY]); press = [e.clientX, e.clientY]; vel = [0, 0]; glide = null; };
canvas.onpointermove = e => {
  const a = drag.get(e.pointerId); if (!a) return;
  const b = [e.clientX, e.clientY];
  if (drag.size === 1) { vel = [b[0] - a[0], b[1] - a[1]]; move(...vel); }
  else {
    const o = [...drag].find(([id]) => id !== e.pointerId)[1], gap = p => Math.max(20, Math.hypot(p[0] - o[0], p[1] - o[1]));
    grow(gap(b) / gap(a));
  }
  drag.set(e.pointerId, b);
};
canvas.onpointerup = canvas.onpointercancel = e => {
  if (e.type === 'pointerup' && press && Math.hypot(e.clientX - press[0], e.clientY - press[1]) < 8) {
    vel = [0, 0];
    const hit = p => Math.hypot(p[0] - e.clientX, p[1] - e.clientY) < 30;
    if (view) { const i = site.photo.spots.findIndex(s => hit(mark(s))); if (i >= 0) look(i); }
    else if (!site) { const p = PLACES.find(p => geoDistance(p.at, [-rot[0], -rot[1]]) < 1.45 && hit([proj(p.at)[0], proj(p.at)[1] - 12])); if (p) tour(p); }
  }
  drag.delete(e.pointerId); if (performance.now() - movedAt > 80) vel = [0, 0]; };
canvas.addEventListener('wheel', e => { e.preventDefault(); glide = null; grow(Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
addEventListener('keydown', e => {
  if (e.key === 'Escape') return $('list').hidden ? leave() : openList(false);
  const k = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key];
  if (!k || !$('start').hidden || !$('list').hidden) return;
  e.preventDefault(); glide = null; vel = [0, 0]; move(...k);
});
$('go').onclick = startCamera;
$('mouse').onclick = () => { stopCamera(); $('start').hidden = true; };
$('toggle').onclick = () => stream ? stopCamera() : startCamera();
$('mirror').onclick = e => {
  const shown = !video.classList.toggle('off');
  e.target.textContent = shown ? '내 모습 숨기기' : '내 모습 보기'; e.target.setAttribute('aria-pressed', shown);
};
$('home').onclick = () => flyTo([-HOME[0], -HOME[1]], 1);
const tour = p => flyTo(p.at, 2.4, () => visit(p));
const step = d => visit(site.place, (site.n + d + site.place.sites.length) % site.place.sites.length);
$('visit').onclick = () => near && tour(near);
$('prev').onclick = () => step(-1);
$('next').onclick = () => step(1);
$('back').onclick = leave;
$('pin').onclick = () => enlarge(1.3);
$('pout').onclick = () => enlarge(1 / 1.3);
function openList(on) { $('list').hidden = !on; (on ? $('places').firstChild : $('choose')).focus(); }
$('choose').onclick = () => openList(true);
$('shut').onclick = () => openList(false);
$('places').append(...PLACES.map(p => {
  const b = document.createElement('button'), s = document.createElement('strong');
  b.id = 'place' + p.id; b.dataset.hand = ''; s.textContent = p.city; b.append(p.country, s);
  b.onclick = () => { openList(false); tour(p); };
  return b;
}));
$('in').onclick = () => { glide = null; scale(1.25); };
$('out').onclick = () => { glide = null; scale(0.8); };
$('full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch(() => {});
addEventListener('resize', () => { size(); if (view) bound(); });
size(); showName(); loop(); $('go').focus();
