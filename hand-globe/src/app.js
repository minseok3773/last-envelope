import { HandLandmarker } from '@mediapipe/tasks-vision';
import { geoOrthographic, geoPath, geoContains, geoGraticule10 } from 'd3-geo';
import { feature } from 'topojson-client';
import coarse from 'world-atlas/countries-110m.json';
import fine from 'world-atlas/countries-50m.json';
import names from 'korean-names';
import { isGrab, palm } from './gesture.js';

const $ = id => document.getElementById(id);
const canvas = $('c'), g = canvas.getContext('2d'), video = $('cam');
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
  g.setTransform(r, 0, 0, r, 0, 0);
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
  // 가운데 표시
  g.strokeStyle = '#e4472f'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 9, 0, 7); g.stroke();
}
function showName() {
  const at = [-rot[0], -rot[1]], f = high.find(f => geoContains(f, at));
  $('name').textContent = f ? names[f.id] || f.properties.name : '바다';
}

// ---------- 손 ----------
let hands = [], marker = null, stream = null, lastFrame = -1, seenAt = 0, grabs = [], raf = 0, session = 0;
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
  if (same && held.length === 1) {
    const dx = held[0].x - grabs[0].x, dy = held[0].y - grabs[0].y;
    glide = null; spin(dx, dy); vel = [dx, dy];
  } else if (same && held.length === 2) {
    const gap = b => Math.max(40, Math.hypot(b[0].x - b[1].x, b[0].y - b[1].y));
    glide = null; scale(gap(held) / gap(grabs)); vel = [0, 0];
  } else if (held.length) vel = [0, 0];
  grabs = held;
}
function drawHand(h) {
  const p = h.p, w = clamp(Math.hypot(p[5].x - p[17].x, p[5].y - p[17].y) * 0.3, 9, 60);
  const shape = (extra, c) => {
    g.strokeStyle = g.fillStyle = c; g.lineJoin = g.lineCap = 'round';
    const line = (ids, width, close) => {
      g.lineWidth = width + extra; g.beginPath();
      ids.forEach((i, k) => g[k ? 'lineTo' : 'moveTo'](p[i].x, p[i].y));
      if (close) { g.closePath(); g.fill(); }
      g.stroke();
    };
    line([0, 1, 2, 5, 9, 13, 17], w, true);
    FINGERS.forEach(f => line(f, w));
  };
  shape(8, INK);
  shape(0, h.grab ? '#ff7a5c' : '#fffaf0');
  g.strokeStyle = '#1d2a3a55'; g.lineWidth = 2;     // 손가락 사이 구분선
  FINGERS.slice(1).forEach(f => { g.beginPath(); f.forEach((i, k) => g[k ? 'lineTo' : 'moveTo'](p[i].x, p[i].y)); g.stroke(); });
}

// ---------- 화면 반복 ----------
function loop() {
  raf = requestAnimationFrame(loop);
  const now = performance.now();
  if (stream && marker && video.readyState >= 2 && video.currentTime !== lastFrame) {
    lastFrame = video.currentTime;
    track(marker.detectForVideo(video, now).landmarks);
    dirty = true;
  }
  if (!grabs.length && !drag.size && !glide && Math.hypot(...vel) > 0.3) {
    if (still) vel = [0, 0]; else { spin(...vel); vel = vel.map(v => v * 0.93); }
  }
  if (glide) {
    const k = still ? 1 : 0.12, left = glide.map((v, i) => v - rot[i]);
    rot = rot.map((v, i) => v + left[i] * k); zoom += (1 - zoom) * k; touch();
    if (Math.hypot(...left) < 0.05 && Math.abs(zoom - 1) < 0.01) { rot = [...HOME]; zoom = 1; glide = null; }
  }
  const rest = now - movedAt > 220;
  if (!named && (rest || now - namedAt > 400)) { namedAt = now; showName(); named = rest; dirty = true; }
  if (stream && marker) tip(now - seenAt > 1200 ? '카메라 앞에 손을 보여주세요' :
    grabs.length > 1 ? '두 손으로 잡았어요. 벌리거나 모아보세요' : grabs.length ? '잡았어요. 그대로 움직여보세요' : '주먹을 쥐면 지구본을 잡습니다');
  if (!dirty) return;
  dirty = false;
  g.clearRect(0, 0, W, H);
  drawGlobe(rest && !grabs.length);
  hands.forEach(drawHand);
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
canvas.onpointerdown = e => { canvas.setPointerCapture(e.pointerId); drag.set(e.pointerId, [e.clientX, e.clientY]); vel = [0, 0]; glide = null; };
canvas.onpointermove = e => {
  const a = drag.get(e.pointerId); if (!a) return;
  const b = [e.clientX, e.clientY];
  if (drag.size === 1) { vel = [b[0] - a[0], b[1] - a[1]]; spin(...vel); }
  else {
    const o = [...drag].find(([id]) => id !== e.pointerId)[1], gap = p => Math.max(20, Math.hypot(p[0] - o[0], p[1] - o[1]));
    scale(gap(b) / gap(a));
  }
  drag.set(e.pointerId, b);
};
canvas.onpointerup = canvas.onpointercancel = e => { drag.delete(e.pointerId); if (performance.now() - movedAt > 80) vel = [0, 0]; };
canvas.addEventListener('wheel', e => { e.preventDefault(); glide = null; scale(Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
addEventListener('keydown', e => {
  const k = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key];
  if (!k || !$('start').hidden) return;
  e.preventDefault(); glide = null; vel = [0, 0]; spin(...k);
});
$('go').onclick = startCamera;
$('mouse').onclick = () => { stopCamera(); $('start').hidden = true; };
$('toggle').onclick = () => stream ? stopCamera() : startCamera();
$('mirror').onclick = e => {
  const shown = !video.classList.toggle('off');
  e.target.textContent = shown ? '내 모습 숨기기' : '내 모습 보기'; e.target.setAttribute('aria-pressed', shown);
};
$('home').onclick = () => { vel = [0, 0]; rot[0] = HOME[0] + ((rot[0] - HOME[0] + 540) % 360 + 360) % 360 - 180; glide = [...HOME]; };
$('in').onclick = () => { glide = null; scale(1.25); };
$('out').onclick = () => { glide = null; scale(0.8); };
$('full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch(() => {});
addEventListener('resize', size);
size(); loop(); $('go').focus();
