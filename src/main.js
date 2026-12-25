import { STORY } from './story.js';
import { BG } from './backgrounds.js';
import { CHARACTERS, portrait } from './characters.js';
import { setMood, moodFor, musicOn, toggleMusic, setMusicOn, getVolume, setVolume } from './music.js';

const $ = (s) => document.querySelector(s);
const stage = $('#stage');
const SAVE_KEY = 'last-envelope:save:v1';

let state = freshState();
let busy = false;       // a script is running; hotspots locked
let pending = null;     // scene id queued by {goto}
let advance = null;     // what a click / Space / Enter does right now

function freshState() { return { scene: null, flags: {}, clues: [], chapter: '' }; }

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
// Judgement questions list the right answer last in the story files, so mix the order on screen.
function shuffled(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// "Try again" questions are judgements; menus that grow or shrink (if/unless) keep their written order.
const isJudgement = (options) => options.some((o) => o.retry) && !options.some((o) => o.if || o.unless);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- layout: keep the 1600x900 stage fitted to the window ---------- */
function fit() {
  // clientWidth/Height = the real screen, even if something overflows on a phone
  const w = document.documentElement.clientWidth || innerWidth;
  const h = document.documentElement.clientHeight || innerHeight;
  const s = Math.min(w / 1600, h / 900);
  stage.style.transform = `translate(-50%, -50%) scale(${s})`;
}
addEventListener('resize', fit);
addEventListener('orientationchange', () => setTimeout(fit, 200));
document.addEventListener('fullscreenchange', () => { setTimeout(fit, 100); updateFullBtn(); });
document.addEventListener('webkitfullscreenchange', () => { setTimeout(fit, 100); updateFullBtn(); });
if (window.visualViewport) visualViewport.addEventListener('resize', fit);
fit();

/* ---------- mobile: fullscreen, landscape, home-screen app ---------- */
const root = document.documentElement;
const canFull = !!(root.requestFullscreen || root.webkitRequestFullscreen);
const isTouch = matchMedia('(pointer: coarse)').matches;
const isStandalone = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement;

async function enterFullscreen() {
  if (!canFull || fsElement()) return;
  try {
    if (root.requestFullscreen) await root.requestFullscreen({ navigationUI: 'hide' });
    else root.webkitRequestFullscreen();
    if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape').catch(() => {});
  } catch {}
}
function exitFullscreen() {
  if (!fsElement()) return;
  (document.exitFullscreen || document.webkitExitFullscreen).call(document);
}
// on phones and tablets, go fullscreen as soon as the player starts or continues
function mobileFullscreen() { if (isTouch && !isStandalone) enterFullscreen(); }
function updateFullBtn() {
  const b = $('#btn-full');
  b.hidden = !canFull || isStandalone;
  b.textContent = fsElement() ? '창 모드' : '전체화면';
}
$('#btn-full').onclick = () => (fsElement() ? exitFullscreen() : enterFullscreen());
updateFullBtn();

/* ---------- install as an app (QR code opens ?install) + offline play ---------- */
let installEvt = null;            // Chrome/Samsung Internet's one-tap install prompt
let offlineMsg = '';
const ua = navigator.userAgent;
const inApp = /KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV|Line\/|DaumApps|everytimeApp|; wv\)/i.test(ua);
const inst = $('#install');

function installWay() {
  if (isStandalone || inst.dataset.way === 'done') return 'done';
  if (inApp) return 'inapp';
  if (installEvt) return 'prompt';
  return isIOS ? 'ios' : 'menu';
}
function refreshInstall() {
  inst.dataset.way = installWay();
  inst.classList.toggle('ios', isIOS);
  $('#btn-install').hidden = isStandalone || !(isTouch || installEvt);
}
function openInstall() { refreshInstall(); $('#inst-offline').textContent = offlineMsg; inst.hidden = false; }
function closeInstall() {
  inst.hidden = true;
  if (location.search.includes('install')) history.replaceState(null, '', location.pathname);
}
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; refreshInstall(); });
addEventListener('appinstalled', () => { installEvt = null; inst.dataset.way = 'done'; refreshInstall(); });
$('#inst-go').onclick = async () => {
  if (!installEvt) return;
  installEvt.prompt();
  const { outcome } = await installEvt.userChoice;
  installEvt = null;
  if (outcome === 'accepted') inst.dataset.way = 'done';
  refreshInstall();
};
$('#inst-external').onclick = (e) => {
  e.preventDefault();
  const url = location.origin + location.pathname + '?install';
  if (/KAKAOTALK/i.test(ua)) location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(url);
  else location.href = 'intent://' + url.replace(/^https?:\/\//, '') + '#Intent;scheme=https;end';
};
$('#inst-close').onclick = closeInstall;
$('#btn-install').onclick = openInstall;
refreshInstall();
if (/[?&]install/.test(location.search) && !isStandalone) openInstall();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.addEventListener('message', (e) => {
    const d = e.data || {};
    if (d.type !== 'offline-progress') return;
    offlineMsg = d.error ? '' : d.done < d.total ? `인터넷 없이 할 수 있게 저장하는 중… ${d.done}/${d.total}` : '✓ 인터넷 없이도 할 수 있게 저장했어요';
    $('#inst-offline').textContent = offlineMsg;
  });
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready)
    .then((reg) => reg.active && reg.active.postMessage('precache')).catch(() => {});
}

/* ---------- save ---------- */
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch {} }
function loadSave() { try { const r = localStorage.getItem(SAVE_KEY); return r ? JSON.parse(r) : null; } catch { return null; } }
function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch {} }

/* ---------- input ---------- */
function doAdvance() { if (advance) { const a = advance; advance = null; a(); } }
stage.addEventListener('click', (e) => {
  if (e.target.closest('#notebook, .panel, #hud, #choices, #title, #help, #settings, #confirm, #btn-settings, .hotspot')) return;
  doAdvance();
});
addEventListener('keydown', (e) => {
  // Only the top panel should receive input while reading.
  if (!$('#settings').hidden) {
    if (e.key === 'Escape') closeSettings();
    return;
  }
  if (!$('#confirm').hidden) {
    if (e.key === 'Escape') $('#confirm').hidden = true;
    return;
  }
  if (!$('#help').hidden || !$('#notebook').hidden) {
    if (e.key === 'Escape') {
      if (!$('#help').hidden) closeHelp();
      else $('#notebook').hidden = true;
    }
    return;
  }
  if (e.target.closest?.('button, input, select, textarea')) return;
  if (advance && (e.key === ' ' || e.key === 'Enter')) {
    e.preventDefault();
    if (!e.repeat) doAdvance();
  }
});

/* ---------- rain ---------- */
const rainCtx = $('#rain').getContext('2d');
let raining = false;
const drops = Array.from({ length: 260 }, () => ({
  x: Math.random() * 1800, y: Math.random() * 900, l: 18 + Math.random() * 26, v: 14 + Math.random() * 10,
}));
function rainTick() {
  rainCtx.clearRect(0, 0, 1600, 900);
  if (raining) {
    rainCtx.strokeStyle = 'rgba(200,215,230,0.32)';
    rainCtx.lineWidth = 1.6;
    rainCtx.beginPath();
    for (const d of drops) {
      rainCtx.moveTo(d.x, d.y);
      rainCtx.lineTo(d.x - d.l * 0.18, d.y + d.l);
      d.y += d.v; d.x -= d.v * 0.18;
      if (d.y > 920) { d.y = -40; d.x = Math.random() * 1800; }
    }
    rainCtx.stroke();
  }
  requestAnimationFrame(rainTick);
}
rainTick();

/* ---------- toast ---------- */
let toastTimer;
function toast(text, ms = 2200) {
  const t = $('#toast');
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

/* ---------- dialog ---------- */
function hideDialog() { $('#dialog').hidden = true; $('#choices').hidden = true; }

function say(who, text) {
  const box = $('#dialog');
  box.hidden = false;
  const ch = who ? (CHARACTERS[who] || { name: who }) : null;
  box.classList.toggle('narration', !ch);
  box.classList.toggle('no-portrait', !!ch && !ch.look);
  const name = $('#d-name');
  name.hidden = !ch;
  name.textContent = ch ? ch.name : '';
  const p = $('#d-portrait');
  p.hidden = !(ch && ch.look);
  p.innerHTML = !(ch && ch.look) ? ''
    : ch.photo ? `<img src="${ch.photo}" alt="${ch.name}">`
    : portrait(ch.look);
  const t = $('#d-text');
  const next = $('#d-next');
  next.hidden = true;
  const chars = [...text];
  let i = 0;
  return new Promise((res) => {
    let timer;
    const finish = () => {
      clearInterval(timer);
      t.textContent = text;
      next.hidden = false;
      advance = res;
    };
    t.textContent = '';
    timer = setInterval(() => {
      i += 1;
      t.textContent = chars.slice(0, i).join('');
      if (i >= chars.length) finish();
    }, 26);
    advance = finish;
  });
}

function choose(options, prompt) {
  return new Promise((res) => {
    const box = $('#choices');
    box.innerHTML = '';
    if (prompt) box.append(el('div', 'choice-prompt', prompt));
    for (const o of options) {
      if (o.if && !state.flags[o.if]) continue;
      if (o.unless && state.flags[o.unless]) continue;
      const b = el('button', 'choice', o.text);
      b.type = 'button';
      b.onclick = () => { box.hidden = true; res(o); };
      box.append(b);
    }
    box.hidden = false;
    box.querySelector('button')?.focus();
  });
}

/* ---------- clues & notebook ---------- */
function addClue(id) {
  if (state.clues.includes(id)) return;
  state.clues.push(id);
  updateClueCount();
  toast(`단서 획득 — ${STORY.clues[id].name}`);
  const b = $('#btn-notebook');
  b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
}
function updateClueCount() { $('#clue-count').textContent = state.clues.length; }

function openNotebook() {
  const n = $('#notebook');
  n.innerHTML = '';
  const panel = el('div', 'panel nb-panel');
  panel.append(el('h2', null, '수사 수첩'));
  const list = el('div', 'nb-list');
  const detail = el('div', 'nb-detail');
  const show = (id, btn) => {
    list.querySelectorAll('.nb-item').forEach((x) => x.classList.remove('active'));
    btn.classList.add('active');
    const c = STORY.clues[id];
    detail.innerHTML = '';
    detail.append(el('h3', null, c.name), el('p', null, c.desc));
  };
  if (!state.clues.length) detail.append(el('p', 'nb-empty', '아직 모은 단서가 없습니다.'));
  state.clues.forEach((id, i) => {
    const b = el('button', 'nb-item', STORY.clues[id].name);
    b.type = 'button';
    b.onclick = () => show(id, b);
    list.append(b);
    if (i === state.clues.length - 1) show(id, b);
  });
  const close = el('button', 'secondary nb-close', '닫기 (Esc)');
  close.type = 'button';
  close.onclick = () => { n.hidden = true; };
  panel.append(list, detail, close);
  n.append(panel);
  n.onclick = (e) => { if (e.target === n) n.hidden = true; };
  n.hidden = false;
  list.querySelector('.active')?.scrollIntoView({ block: 'nearest' });
  close.focus();
}
$('#btn-notebook').onclick = openNotebook;

/* ---------- deduction ---------- */
function openDeduce(d) {
  return new Promise((res) => {
    hideDialog();
    const m = $('#deduce');
    m.innerHTML = '';
    const panel = el('div', 'panel deduce-panel');
    panel.append(el('div', 'deduce-tag', '추리'), el('h2', null, d.q));
    const body = el('div', 'deduce-body');
    const actions = el('div', 'deduce-actions');
    if (d.options) {
      for (const o of d.options) {
        const b = el('button', 'choice', o.text);
        b.type = 'button';
        b.onclick = () => { m.hidden = true; res(o); };
        body.append(b);
      }
    } else {
      const count = d.count || 1;
      panel.append(el('div', 'deduce-sub', `수첩에서 단서 ${count}개를 골라 제시하세요.`));
      body.classList.add('clue-grid');
      const picked = new Set();
      const go = el('button', 'primary', '제시하기');
      go.type = 'button';
      go.disabled = true;
      for (const id of state.clues) {
        const c = STORY.clues[id];
        const card = el('button', 'clue-card');
        card.type = 'button';
        card.append(el('b', null, c.name), el('span', null, c.short));
        card.onclick = () => {
          if (picked.has(id)) { picked.delete(id); card.classList.remove('sel'); }
          else {
            if (count === 1) { picked.clear(); body.querySelectorAll('.sel').forEach((x) => x.classList.remove('sel')); }
            else if (picked.size >= count) return;
            picked.add(id); card.classList.add('sel');
          }
          go.disabled = picked.size !== count;
        };
        body.append(card);
      }
      go.onclick = () => { m.hidden = true; res([...picked]); };
      actions.append(go);
    }
    panel.append(body, actions);
    m.append(panel);
    m.hidden = false;
  });
}

async function deduce(d) {
  if (d.options) d = { ...d, options: shuffled(d.options) };
  for (;;) {
    const ans = await openDeduce(d);
    let ok;
    let hint;
    if (d.options) { ok = !!ans.correct; hint = ans.reply; }
    else {
      ok = [...ans].sort().join() === [...d.answer].sort().join();
      hint = (d.wrongFor && d.wrongFor[ans.find((id) => d.wrongFor[id])]) || d.wrong;
    }
    if (ok) {
      toast('추리 성공');
      return run(d.right || []);
    }
    await run(hint || [['순용', '다시 생각해 보자.']]);
  }
}

/* ---------- full-screen cards ---------- */
function card(build, cls = '') {
  return new Promise((res) => {
    const c = $('#card');
    c.className = 'overlay ' + cls;
    c.innerHTML = '';
    build(c);
    c.append(el('div', 'card-hint', '클릭하여 계속'));
    c.hidden = false;
    hideDialog();
    requestAnimationFrame(() => requestAnimationFrame(() => c.classList.add('show')));
    setTimeout(() => {
      advance = () => {
        c.classList.remove('show');
        setTimeout(() => { c.hidden = true; res(); }, 450);
      };
    }, 500);
  });
}
const chapterCard = (no, title) => card((c) => c.append(el('div', 'card-chapter', no), el('div', 'card-title', title)));
const blackCard = (text, cls) => card((c) => c.append(el('div', 'card-line', text)), cls);

function ending(e) {
  clearSave();
  setMood('theme');
  return new Promise(() => {
    const c = $('#card');
    c.className = 'overlay';
    c.innerHTML = '';
    c.append(el('div', 'card-chapter', '마지막 봉투'), el('div', 'card-title', e.title));
    if (e.sub) c.append(el('div', 'card-line', e.sub));
    const btns = el('div', 'card-buttons');
    const b = el('button', 'primary', '타이틀로');
    b.type = 'button';
    b.onclick = () => location.reload();
    btns.append(b);
    c.append(btns);
    c.hidden = false;
    hideDialog();
    $('#hud').hidden = true;
    requestAnimationFrame(() => requestAnimationFrame(() => c.classList.add('show')));
  });
}

/* ---------- script runner ---------- */
async function run(script) {
  for (const cmd of script) {
    const r = await exec(cmd);
    if (r === 'stop') return 'stop';
  }
}

async function exec(c) {
  if (typeof c === 'string') return say(null, c);
  if (Array.isArray(c)) return say(c[0], c[1]);
  if (c.clue) return addClue(c.clue);
  if (c.flag) {
    state.flags[c.flag] = true;
    if (STORY.scenes[state.scene]?.bgOpts?.markFlag === c.flag) drawBg();
    return;
  }
  if (c.toast) return toast(c.toast, 4200);
  if (c.wait) return sleep(c.wait);
  if (c.chapter) return chapterCard(c.chapter, c.title);
  if ('black' in c) return blackCard(c.black, c.cls);
  if (c.deduce) return deduce(c.deduce);
  if (c.end) return ending(c.end);
  if (c.if) return run(state.flags[c.if] ? c.then || [] : c.else || []);
  if (c.goto) { pending = c.goto; return 'stop'; }
  if (c.choice) {
    const options = isJudgement(c.choice) ? shuffled(c.choice) : c.choice;
    for (;;) {
      const o = await choose(options, c.prompt);
      const r = await run(o.then || []);
      if (r === 'stop') return r;
      if (!o.retry) return;
    }
  }
  console.warn('unknown command', c);
}

/* ---------- scenes ---------- */
function renderHotspots() {
  const wrap = $('#hotspots');
  wrap.innerHTML = '';
  wrap.classList.toggle('locked', busy);
  const sc = STORY.scenes[state.scene];
  if (!sc || !sc.hotspots) return;
  for (const h of sc.hotspots) {
    if (h.show && !state.flags[h.show]) continue;
    if (h.hide && state.flags[h.hide]) continue;
    const [x, y, w, hh] = h.rect;
    const b = el('button', 'hotspot' + (state.flags[h.id] ? ' seen' : ''));
    b.type = 'button';
    b.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${hh}px`;
    b.setAttribute('aria-label', h.label);
    b.append(el('span', 'dot'), el('span', 'hs-label', h.label));
    b.onclick = (e) => {
      e.stopPropagation();
      if (busy) return;
      state.flags[h.id] = true;
      play(h.script);
    };
    wrap.append(b);
  }
}

// bgOpts.markFlag: the question mark on the suspect's photo appears once that flag is set
function drawBg() {
  const sc = STORY.scenes[state.scene];
  const o = { ...sc.bgOpts };
  if (o.markFlag) o.mark = !!state.flags[o.markFlag];
  $('#bg').innerHTML = (BG[sc.bg] || BG.black)(o);
}

async function enterScene(id, resume = false) {
  const sc = STORY.scenes[id];
  if (!sc) throw new Error('no scene ' + id);
  state.scene = id;
  if (sc.chapter) state.chapter = sc.chapter;
  const bg = $('#bg');
  drawBg();
  bg.classList.remove('fade'); void bg.offsetWidth; bg.classList.add('fade');
  raining = !!sc.rain;
  setMood(moodFor(id, sc));
  $('#chap').textContent = state.chapter;
  $('#loc').textContent = sc.name || '';
  $('#hud').hidden = false;
  $('#hotspots').innerHTML = '';
  hideDialog();
  if (resume && state.flags['entered:' + id]) return;
  if (sc.onEnter) {
    const r = await run(sc.onEnter);
    if (r !== 'stop') state.flags['entered:' + id] = true;
  } else state.flags['entered:' + id] = true;
}

async function play(script) {
  busy = true;
  renderHotspots();
  await run(script || []);
  while (pending) {
    const id = pending;
    pending = null;
    await enterScene(id);
  }
  hideDialog();
  const sc = STORY.scenes[state.scene];
  const done = 'done:' + state.scene;
  if (sc.complete && !state.flags[done] && sc.complete.needs.every((f) => state.flags[f])) {
    state.flags[done] = true;
    return play(sc.complete.script);
  }
  busy = false;
  renderHotspots();
  save();
}

/* ---------- title ---------- */
function showTitle() {
  $('#bg').innerHTML = BG.title();
  raining = true;
  setMood('theme');
  $('#hud').hidden = true;
  $('#title').hidden = false;
  const saved = loadSave();
  $('#btn-continue').hidden = !(saved && saved.scene && STORY.scenes[saved.scene]);
}

/* ---------- how to play ---------- */
const HELP_KEY = 'last-envelope-help-seen';
let afterHelp = null;
function openHelp(then = null) {
  afterHelp = then;
  $('#help').hidden = false;
  $('#btn-help-close').focus();
}
function closeHelp() {
  $('#help').hidden = true;
  try { localStorage.setItem(HELP_KEY, '1'); } catch {}
  const then = afterHelp;
  afterHelp = null;
  if (then) then();
}
$('#btn-help').onclick = () => openHelp();
$('#btn-help-hud').onclick = () => openHelp();
$('#btn-help-close').onclick = closeHelp;
$('#help').onclick = (e) => { if (e.target.id === 'help') closeHelp(); };

function helpSeen() { try { return !!localStorage.getItem(HELP_KEY); } catch { return true; } }

// First game on this device: show how to play before the story starts.
function newGame() { mobileFullscreen(); if (helpSeen()) startNew(); else openHelp(startNew); }
// A saved game would be erased, so ask first.
$('#btn-new').onclick = () => {
  if ($('#btn-continue').hidden) { newGame(); return; }
  $('#confirm').hidden = false;
  $('#confirm-no').focus();
};
$('#confirm-yes').onclick = () => { $('#confirm').hidden = true; newGame(); };
$('#confirm-no').onclick = () => { $('#confirm').hidden = true; };
$('#confirm').onclick = (e) => { if (e.target.id === 'confirm') $('#confirm').hidden = true; };

function startNew() {
  clearSave();
  state = freshState();
  updateClueCount();
  $('#title').hidden = true;
  pending = STORY.start;
  play([]);
};
$('#btn-continue').onclick = async () => {
  mobileFullscreen();
  state = loadSave();
  updateClueCount();
  $('#title').hidden = true;
  busy = true;
  await enterScene(state.scene, true);
  play([]);
};
$('#btn-menu').onclick = () => {
  if (busy) { toast('대화가 끝난 뒤에 나갈 수 있어요.'); return; }
  save();
  location.reload();
};

// Let go of a top button after it is clicked, so Space / Enter go back to turning the dialogue.
$('#hud').addEventListener('click', (e) => e.target.closest('button')?.blur());

/* ---------- touch vibration ---------- */
const VIBE_KEY = 'last-envelope-vibe-off';
const hasVibrate = typeof navigator.vibrate === 'function';           // Android
const touchDevice = navigator.maxTouchPoints > 0 || 'ontouchstart' in window;
const useIosTick = !hasVibrate && touchDevice;                            // iPhone/iPad: no vibrate API
const canVibe = hasVibrate || useIosTick;
let vibeOn = true;
try { vibeOn = localStorage.getItem(VIBE_KEY) !== '1'; } catch {}
// iPhone (iOS 18+): tapping a hidden "switch" checkbox plays the system haptic tick
let tickLabel = null, ticking = false;
function iosTick() {
  if (!tickLabel) {
    tickLabel = document.createElement('label');
    tickLabel.setAttribute('aria-hidden', 'true');
    tickLabel.style.display = 'none';
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.setAttribute('switch', '');
    tickLabel.appendChild(box);
    document.head.appendChild(tickLabel);
  }
  ticking = true;
  try { tickLabel.click(); } finally { ticking = false; }
}
function buzz(ms = 30) {
  if (!vibeOn) return;
  try { if (hasVibrate) navigator.vibrate(ms); else if (useIosTick) iosTick(); } catch {}
}
// every tap on the game screen gives a short buzz
// Android: on touch-down (a buzz under 25ms is too short for many phone motors)
addEventListener('pointerdown', (e) => { if (hasVibrate && e.pointerType !== 'mouse') buzz(); }, { capture: true, passive: true });
// iPhone: the tick only works inside a tap, so it runs on the tap itself
addEventListener('click', (e) => { if (useIosTick && !ticking && e.isTrusted) buzz(); }, { capture: true });

/* ---------- settings (gear, top right) ---------- */
function setSwitch(b, on, onText, offText) {
  b.setAttribute('aria-pressed', on ? 'true' : 'false');
  b.querySelector('b').textContent = on ? onText : offText;
}
function refreshSettings() {
  const v = getVolume();
  $('#set-volume').value = v;
  $('#set-volume-val').textContent = v;
  setSwitch($('#set-mute'), musicOn(), '켜짐', '음소거');
  setSwitch($('#set-vibe'), vibeOn && canVibe, '켜짐', '꺼짐');
  $('#set-vibe').disabled = !canVibe;
  $('#set-vibe-note').hidden = canVibe;
}
function openSettings() { refreshSettings(); $('#settings').hidden = false; $('#set-close').focus(); }
function closeSettings() { $('#settings').hidden = true; }
$('#btn-settings').onclick = () => ($('#settings').hidden ? openSettings() : closeSettings());
$('#set-close').onclick = closeSettings;
$('#settings').onclick = (e) => { if (e.target.id === 'settings') closeSettings(); };
$('#set-volume').oninput = (e) => {
  setVolume(+e.target.value);
  // moving the slider up while muted turns the music back on
  if (!musicOn() && +e.target.value > 0) setMusicOn(true);
  refreshSettings();
};
$('#set-mute').onclick = () => { toggleMusic(); refreshSettings(); };
$('#set-vibe').onclick = () => {
  vibeOn = !vibeOn;
  try { localStorage.setItem(VIBE_KEY, vibeOn ? '0' : '1'); } catch {}
  if (vibeOn) buzz(40);
  refreshSettings();
};

showTitle();
