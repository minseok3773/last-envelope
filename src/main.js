import { cinemaWanted, setCinema } from './fieldCinema.js';
import { showNotebook, closeNotebook } from './notebook.js';
import { envelopeOpened, leaveEnvelope } from './boot.js';
import { checkUpdates } from './updates.js';
import { landscapeLayout } from './landscape.js';
import { enterField, leaveField, fieldIdle } from './field.js';
import { atmosphere } from './atmosphere.js';
import { setLocation, inspect, overview } from './camera.js';
import { watch, showControls, blocked, wait, readingTime, nextQuestion, highlight } from './watch.js';
import { STORY } from './story.js';
import { BG } from './backgrounds.js';
import { CHARACTERS, portrait, dialoguePhoto, preloadCast } from './characters.js';
import { setMood, moodFor, musicOn, toggleMusic, setMusicOn, getVolume, setVolume } from './music.js';
import { fx, stopCues, setRoom, effectsOn, setEffects, voicePref, setVoices, setNarration } from './sound.js';
import { speak, hush, NARRATOR } from './voice.js';

const $ = (s) => document.querySelector(s);
const stage = $('#stage');
const gallery = new URLSearchParams(location.search).has('gallery');
const SAVE_KEY = 'last-envelope:save:v1';
const WATCH_KEY = 'last-envelope:watch:v1';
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

/* Landscape play, including browsers that cannot lock screen orientation. */
const root = document.documentElement;
const isTouch = matchMedia('(any-pointer: coarse)').matches || navigator.maxTouchPoints > 0;
stage.classList.toggle('touch', isTouch);
function fit() {
  const viewport = window.visualViewport;
  const visible = viewport?.scale === 1 ? viewport : null;
  const safe = getComputedStyle(document.body);
  const x = parseFloat(safe.paddingLeft), y = parseFloat(safe.paddingTop);
  const w = (visible?.width || document.documentElement.clientWidth || innerWidth) - x - parseFloat(safe.paddingRight);
  const h = (visible?.height || document.documentElement.clientHeight || innerHeight) - y - parseFloat(safe.paddingBottom);
  if (w <= 0 || h <= 0) return;
  const bar = document.querySelector('#gallery-nav');
  const rotate = isTouch && h > w;
  const band = bar ? Math.min(74, Math.max(44, Math.min(w,h)*.10)) : 0;
  const layout = landscapeLayout(w-(rotate?band:0), h-(rotate?0:band), isTouch);
  if (bar) {
    bar.style.width = layout.width+'px';
    bar.style.height = band+'px';
    bar.style.left = (x+(rotate?band:w)/2)+'px';
    bar.style.top = (y+(rotate?h/2:h-band/2))+'px';
    bar.style.transform = 'translate(-50%,-50%) rotate('+(rotate?90:0)+'deg)';
  }
  const turned = stage.classList.contains('turned');
  stage.classList.toggle('turned', layout.turned);
  stage.classList.toggle('compact', isTouch && layout.height < 540);
  stage.style.setProperty('--field-width', layout.fieldWidth + 'px');
  stage.style.setProperty('--field-height', layout.fieldHeight + 'px');
  stage.style.setProperty('--cover', Math.max(layout.fieldWidth / 1600, layout.fieldHeight / 900));
  stage.style.setProperty('--play-width', layout.width + 'px');
  stage.style.setProperty('--play-height', layout.height + 'px');
  stage.style.setProperty('--center-x', (x + (w+(rotate?band:0)) / 2) + 'px');
  stage.style.setProperty('--center-y', (y + (h-(rotate?0:band)) / 2) + 'px');
  stage.style.setProperty('--scale', layout.scale);
  if (turned !== layout.turned) document.dispatchEvent(new Event('gameorientationchange'));
}
addEventListener('resize', fit);
addEventListener('orientationchange', () => setTimeout(fit, 200));
function fullscreenChanged() {
  fit();
  updateFullBtn();
  if (!isTouch || isStandalone) return;
  // Orientation lock is optional, and often unavailable inside an iframe.
  // CSS already provides a playable layout if the browser declines.
  if (fsElement()) {
    try { screen.orientation?.lock?.('landscape')?.catch(() => {}); } catch {}
  } else {
    try { screen.orientation?.unlock?.(); } catch {}
  }
}
document.addEventListener('fullscreenchange', fullscreenChanged);
document.addEventListener('webkitfullscreenchange', fullscreenChanged);
if (window.visualViewport) visualViewport.addEventListener('resize', fit);
fit();

/* ---------- mobile: fullscreen, home-screen app ---------- */
const canFull = root.requestFullscreen
  ? document.fullscreenEnabled !== false
  : !!root.webkitRequestFullscreen && document.webkitFullscreenEnabled !== false;
const isStandalone = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement;

async function enterFullscreen(manual = false) {
  if (!canFull || fsElement()) return;
  try {
    if (root.requestFullscreen) await root.requestFullscreen({ navigationUI: 'hide' });
    else await root.webkitRequestFullscreen();
  } catch {
    // Embedded browsers can expose the API but deny fullscreen requests.
    // The game stays playable in the same landscape layout.
    if (manual) toast('전체화면을 열 수 없어 현재 창에서 가로로 계속합니다.');
  }
}
function exitFullscreen() {
  if (!fsElement()) return;
  (document.exitFullscreen || document.webkitExitFullscreen).call(document);
}
// on phones and tablets, go fullscreen as soon as the player starts or continues
function mobileFullscreen() { if (isTouch && !isStandalone && navigator.userActivation?.isActive) enterFullscreen(); }
function updateFullBtn() {
  const b = $('#btn-full');
  b.hidden = !canFull || isStandalone;
  b.textContent = fsElement() ? '창 모드' : '전체화면';
}
$('#btn-full').onclick = () => (fsElement() ? exitFullscreen() : enterFullscreen(true));
updateFullBtn();

/* ---------- install as an app (QR code opens ?install) + offline play ---------- */
let installEvt = null;            // Chrome/Samsung Internet's one-tap install prompt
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
function openInstall() { refreshInstall(); inst.hidden = false; }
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

const startupUpdate = checkUpdates(() => {
  if (gallery || busy || watch.active || blocked() || !$('#confirm').hidden) return false;
  if (!$('#title').hidden) return true;
  const saved = loadSave();
  return fieldIdle() && !!saved && JSON.stringify(saved) === JSON.stringify(state);
});

/* ---------- save ---------- */
function save() { if (gallery) return; try { localStorage.setItem(watch.active ? WATCH_KEY : SAVE_KEY, JSON.stringify(state)); } catch {} }
function loadSave(key = SAVE_KEY) { try { const r = localStorage.getItem(key); return r ? JSON.parse(r) : null; } catch { return null; } }
function clearSave() { if (gallery) return; try { localStorage.removeItem(watch.active ? WATCH_KEY : SAVE_KEY); } catch {} }

/* ---------- input ---------- */
function doAdvance() { if (advance) { const a = advance; advance = null; a(); } }
stage.addEventListener('click', (e) => {
  if (watch.active || e.target.closest('#field, #playback, #notebook, .panel, #hud, #choices, #title, #help, #settings, #confirm, #btn-settings, .hotspot')) return;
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
      else closeNotebook($('#notebook'));
    }
    return;
  }
  if (e.target.closest?.('button, input, select, textarea')) return;
  if (watch.active && !$('#playback').hidden && e.key === ' ') {
    e.preventDefault();
    if (!e.repeat) $('#pause').click();
    return;
  }
  if (advance && (e.key === ' ' || e.key === 'Enter')) {
    e.preventDefault();
    if (!e.repeat) doAdvance();
  }
});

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
function hideDialog() { hush(); $('#dialog').hidden = true; $('#choices').hidden = true; }

function showSpeaker(box, ch, expression) {
  const p = $('#d-portrait');
  const src = dialoguePhoto(ch, expression);
  function fallback() {
    p.classList.remove('cutout');
    p.hidden = !ch?.look;
    box.classList.toggle('no-portrait', !!ch && !ch.look);
    p.innerHTML = ch?.look ? portrait(ch.look) : '';
  }
  if (!src) return fallback();
  box.classList.remove('no-portrait');
  p.hidden = false;
  if (p.firstElementChild?.getAttribute('src') === src) return;
  const img = new Image();
  img.alt = ch.name;
  img.onerror = () => {
    if (img.parentNode !== p) return;
    if (ch.photo && src !== ch.photo) return showSpeaker(box, ch);
    fallback();
  };
  p.classList.add('cutout');
  p.replaceChildren(img);
  img.src = src;
}

function say(who, text, expression, after) {
  const box = $('#dialog');
  box.hidden = false;
  const ch = who ? (CHARACTERS[who] || { name: who }) : null;
  box.classList.toggle('narration', !ch);
  const name = $('#d-name');
  name.hidden = !ch;
  name.textContent = ch ? ch.name : '';
  showSpeaker(box, ch, expression);
  const t = $('#d-text');
  const next = $('#d-next');
  next.hidden = true;
  const chars = [...text];
  const spoken = gallery ? null : speak(who || NARRATOR, text, state.scene, after);
  if (watch.active) {
    t.textContent = '';
    return wait(chars.length * 26, elapsed => {
      t.textContent = chars.slice(0, Math.floor(elapsed / 26)).join('');
    }).then(() => Promise.all([wait(readingTime(text)), spoken]));
  }
  let i = 0;
  return new Promise((res) => {
    let timer;
    const finish = () => {
      clearTimeout(timer);
      t.textContent = text;
      next.hidden = false;
      advance = () => { hush(); res(); };
    };
    t.textContent = '';
    function typeNext() {
      t.textContent = chars.slice(0, ++i).join('');
      if (i >= chars.length) finish();
      else timer = setTimeout(typeNext, 26 / watch.speed);
    }
    timer = setTimeout(typeNext, 26 / watch.speed);
    advance = finish;
  });
}

function choose(options, prompt) {
  return new Promise((res) => {
    const box = $('#choices');
    box.innerHTML = '';
    if (prompt) box.append(el('div', 'choice-prompt', prompt));
    const buttons = new Map();
    for (const o of options) {
      if (o.if && !state.flags[o.if]) continue;
      if (o.unless && state.flags[o.unless]) continue;
      const b = el('button', 'choice', o.text);
      b.type = 'button';
      b.onclick = () => { box.hidden = true; res(o); };
      box.append(b);
      buttons.set(o, b);
    }
    box.hidden = false;
    if (watch.active) {
      const option = nextQuestion([...buttons.keys()]);
      const button = buttons.get(option);
      highlight(button, readingTime((prompt || '') + option.text)).then(() => button.click());
    } else box.querySelector('button')?.focus();
  });
}

/* ---------- clues & notebook ---------- */
function addClue(id) {
  if (state.clues.includes(id)) return;
  state.clues.push(id);
  updateClueCount();
  fx('clue');
  toast(`단서 획득 — ${STORY.clues[id].name}`);
  const b = $('#btn-notebook');
  b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
}
function updateClueCount() { $('#clue-count').textContent = state.clues.length; }

function openNotebook() {
  stopCues();
  if (!gallery) fx('page');
  showNotebook($('#notebook'), state.clues.map(id => STORY.clues[id]));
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
    let showAnswer;
    if (d.options) {
      for (const o of d.options) {
        const b = el('button', 'choice', o.text);
        b.type = 'button';
        b.onclick = () => { m.hidden = true; res(o); };
        body.append(b);
        if (o.correct) showAnswer = async () => {
          await highlight(b, readingTime(o.text));
          b.click();
        };
      }
    } else {
      const count = d.count || 1;
      if (!watch.active) panel.append(el('div', 'deduce-sub', `수첩에서 단서 ${count}개를 골라 제시하세요.`));
      body.classList.add('clue-grid');
      const picked = new Set();
      const cards = new Map();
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
        cards.set(id, card);
      }
      go.onclick = () => { m.hidden = true; res([...picked]); };
      // On a phone the rows can end exactly at the edge. Say that the list goes on.
      const more = el('button', 'more-clues');
      more.type = 'button';
      more.onclick = () => body.scrollBy({ top: body.clientHeight * .8, behavior: 'smooth' });
      const countMore = () => {
        const edge = body.offsetTop + body.scrollTop + body.clientHeight;
        const below = [...cards.values()].filter((c) => c.offsetTop + c.offsetHeight / 2 > edge).length;
        more.textContent = `▼ 아래에 단서 ${below}개 더`;
        more.classList.toggle('none', !below);
      };
      body.onscroll = countMore;
      if (!watch.active) { new ResizeObserver(countMore).observe(body); actions.append(more); }
      actions.append(go);
      showAnswer = async () => {
        for (const id of d.answer) {
          const card = cards.get(id);
          body.scrollTop = card.offsetTop - body.offsetTop - (body.clientHeight - card.offsetHeight) / 2;
          card.click();
          await wait(readingTime(STORY.clues[id].short));
        }
        go.click();
      };
    }
    panel.append(body, actions);
    m.append(panel);
    m.hidden = false;
    if (watch.active) wait(readingTime(d.q)).then(showAnswer);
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
    fx(ok ? 'solved' : 'hold');
    if (ok) {
      toast('추리 성공');
      return run(d.right || []);
    }
    await run(hint || [['순용', '다시 생각해 보자.']]);
  }
}

/* ---------- full-screen cards ---------- */
async function card(build, cls, ...line) {
  const c = $('#card');
  c.className = 'overlay ' + (cls || '');
  c.innerHTML = '';
  build(c);
  const text = c.textContent;
  if (!watch.active) c.append(el('div', 'card-hint', isTouch ? '화면을 눌러 계속' : '클릭하여 계속'));
  c.hidden = false;
  hideDialog();
  void c.offsetWidth;
  c.classList.add('show');
  const spoken = gallery ? null : speak(...line);
  if (watch.active) await Promise.all([wait(1200 + readingTime(text)), spoken]);
  else await new Promise(resolve => { advance = resolve; });
  hush();
  c.classList.remove('show');
  await wait(500);
  c.hidden = true;
}
async function chapterCard(no, title) {
  const stop = gallery ? null : fx('chapter');
  await card((c) => c.append(el('div', 'card-chapter', no), el('div', 'card-title', title)),
    '', NARRATOR, `${no} ${title}`, state.scene, 800);
  stop?.();
}
// Read by the narrator, or by the person whose words they are (`who`).
const blackCard = (text, cls, who = NARRATOR) =>
  card((c) => c.append(el('div', 'card-line', text)), cls, who, text, state.scene, cls === 'letter' ? 450 : 0);

function ending(e) {
  $('#playback').hidden = true;
  clearSave();
  if (!gallery) { setMood('theme'); setRoom('rainStation'); }
  return new Promise(() => {
    const c = $('#card');
    c.className = 'overlay';
    c.innerHTML = '';
    c.append(el('div', 'card-chapter', '마지막 봉투'), el('div', 'card-title', e.title));
    if (e.sub) c.append(el('div', 'card-line', e.sub));
    const btns = el('div', 'card-buttons');
    const b = el('button', 'primary', '타이틀로');
    b.type = 'button';
    b.onclick = () => location.replace('./?title');
    btns.append(b);
    c.append(btns, el('p', 'card-support', $('#support-lines').textContent));
    c.hidden = false;
    hideDialog();
    $('#hud').hidden = true;
    requestAnimationFrame(() => requestAnimationFrame(() => c.classList.add('show')));
    if (!gallery && e.sub) speak(NARRATOR, e.sub, state.scene, 900);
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
  if (Array.isArray(c)) return say(c[0], c[1], c[2]);
  if (c.sfx) {
    const stop = fx(c.sfx);
    try { await say(null, c.text, null, 600); }
    finally { stop?.(); }
    return;
  }
  if (c.clue) return addClue(c.clue);
  if (c.flag) {
    state.flags[c.flag] = true;
    // the question mark beside the suspect's photo appears once Minseok pins it there
    if (STORY.scenes[state.scene]?.bgOpts?.markFlag === c.flag) $('#bg .board-mark')?.removeAttribute('visibility');
    return;
  }
  if (c.toast) {
    if (!watch.active) toast(c.toast, 4200);
    return;
  }
  if (c.wait) return wait(c.wait);
  if (c.chapter) return chapterCard(c.chapter, c.title);
  if ('black' in c) {
    if (c.cls === 'letter') fx('page');
    return blackCard(c.black, c.cls, c.who);
  }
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
function renderHotspots(prologue = false) {
  const points = [];
  const wrap = $('#hotspots');
  wrap.innerHTML = '';
  wrap.classList.toggle('locked', busy);
  wrap.inert = busy || watch.active;
  let next;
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
      if (!$('#field-still')) {
        atmosphere(sc);
        inspect(h.rect);
      }
      state.flags[h.id] = true;
      play(h.script);
    };
    points.push({h, done: !!state.flags[h.id], select: () => b.click()});
    wrap.append(b);
    if (!next && !state.flags[h.id]) next = b;
  }
  if (!busy && !watch.active && points.length) {
    const saved = state.field?.scene === state.scene ? state.field : null;
    const ready = enterField(sc, points, saved, pos => {
      state.field = { scene: state.scene, ...pos };
      if (!busy) save();
    }, () => {
      wrap.inert = busy || watch.active;
      toast('3D 화면을 열 수 없어 사진에서 바로 조사할 수 있습니다.');
    }, prologue);
    if (ready) {
      atmosphere({});
      wrap.inert = true;
    }
  }
  return next;
}

async function enterScene(id, resume = false) {
  const sc = STORY.scenes[id];
  if (!sc) throw new Error('no scene ' + id);
  leaveField();
  state.scene = id;
  if (sc.chapter) state.chapter = sc.chapter;
  const bg = $('#bg');
  bg.innerHTML = (BG[sc.bg] || BG.black)({ ...sc.bgOpts, mark: !!state.flags[sc.bgOpts?.markFlag] });
  setLocation(sc);
  preloadCast(sc);
  const cool = sc.bgOpts?.night || ['gym', 'motel', 'river', 'car', 'rainStation'].includes(sc.bg);
  const warm = sc.bgOpts?.warm || ['bookstore', 'bookshop', 'home', 'restaurant'].includes(sc.bg);
  $('#d-portrait').dataset.light = cool ? 'cool' : warm ? 'warm' : 'day';
  bg.classList.remove('fade'); void bg.offsetWidth; bg.classList.add('fade');
  atmosphere(sc);
  if (!gallery) { setMood(moodFor(id, sc)); setRoom(sc.bg); }
  $('#chap').textContent = state.chapter;
  $('#loc').textContent = sc.name || '';
  $('#hud').hidden = false;
  $('#hotspots').innerHTML = '';
  hideDialog();
  if (resume && state.flags['entered:' + id]) return;
  // In direct play, let the player walk while the opening lines appear.
  if (!watch.active && id === STORY.start) {
    state.flags['entered:' + id] = true;
    return;
  }
  if (sc.onEnter) {
    const r = await run(sc.onEnter);
    if (r !== 'stop') state.flags['entered:' + id] = true;
  } else state.flags['entered:' + id] = true;
}

async function play(script, prologue = false) {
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
  await overview();
  busy = false;
  const next = renderHotspots(prologue);
  save();
  if (watch.active && next) {
    await highlight(next, 2400);
    next.click();
  }
}

/* ---------- title ---------- */
function showTitle() {
  $('#bg').innerHTML = BG.title();
  const title = { bg:'rainStation', rain:true, title:true };
  setLocation(title);
  atmosphere(title);
  if (!gallery) { setMood('theme'); setRoom('rainStation'); }
  $('#hud').hidden = true;
  $('#title').hidden = false;
  const viewed = loadSave(WATCH_KEY);
  if (viewed && STORY.scenes[viewed.scene]) $('#btn-watch').textContent = '감상 이어보기 · 2배속';
  const saved = loadSave();
  $('#btn-continue').hidden = !(saved && saved.scene && STORY.scenes[saved.scene]);
}

/* ---------- how to play ---------- */
function openHelp() {
  stopCues();
  $('#help').hidden = false;
  $('.help-panel').scrollTop = 0;
  $('#btn-help-close').focus({preventScroll:true});
}
function closeHelp() { $('#help').hidden = true; }
$('#btn-help').onclick = openHelp;
$('#btn-help-hud').onclick = openHelp;
$('#btn-help-close').onclick = closeHelp;
$('#help').onclick = (e) => { if (e.target.id === 'help') closeHelp(); };

$('#btn-gallery').onclick = () => location.assign('?gallery=all');
// A saved game would be erased, so ask first.
$('#btn-new').onclick = () => {
  if ($('#btn-continue').hidden) { startNew(false); return; }
  $('#confirm').hidden = false;
  $('#confirm-no').focus();
};
$('#confirm-yes').onclick = () => { $('#confirm').hidden = true; startNew(false); };
$('#confirm-no').onclick = () => { $('#confirm').hidden = true; };
$('#confirm').onclick = (e) => { if (e.target.id === 'confirm') $('#confirm').hidden = true; };
$('#btn-watch').onclick = () => {
  const saved = loadSave(WATCH_KEY);
  if (saved && STORY.scenes[saved.scene]) resume(saved, true);
  else startNew(true);
};

function startNew(viewing) {
  mobileFullscreen();
  showControls(viewing);
  clearSave();
  state = freshState();
  updateClueCount();
  $('#title').hidden = true;
  pending = STORY.start;
  play([], !viewing);
}
$('#btn-continue').onclick = () => resume(loadSave(), false);
async function resume(saved, viewing) {
  mobileFullscreen();
  showControls(viewing);
  state = saved;
  updateClueCount();
  $('#title').hidden = true;
  busy = true;
  await enterScene(state.scene, true);
  play([]);
}
$('#btn-menu').onclick = () => {
  if (watch.active) { location.replace('./?title'); return; }
  if (busy) { toast('대화가 끝난 뒤에 나갈 수 있어요.'); return; }
  save();
  location.replace('./?title');
};

// Let go of a top button after it is clicked, so Space / Enter go back to turning the dialogue.
$('#hud').addEventListener('click', (e) => e.target.closest('button')?.blur());

$('#pause').addEventListener('click', () => { if (watch.paused) stopCues(); });

// Field-list buttons forward their action to a pin. Only the original user
// gesture gets a click. Deductions and the notebook have their own cues.
document.addEventListener('click', (e) => {
  if (!e.isTrusted || gallery) return;
  const b = e.target.closest?.('button');
  if (!b || b.closest('#settings, #btn-settings, #btn-notebook, #deduce .choice, .deduce-actions')) return;
  fx(b.closest('#notebook') ? 'page' : 'tap');
});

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
  setSwitch($('#set-voice'), voicePref.on, '켜짐', '꺼짐');
  setSwitch($('#set-narration'), voicePref.narration, '켜짐', '꺼짐');
  setSwitch($('#set-effects'), effectsOn(), '켜짐', '꺼짐');
  setSwitch($('#set-vibe'), vibeOn && canVibe, '켜짐', '꺼짐');
  setSwitch($('#set-cinema'), cinemaWanted(), '켜짐', '꺼짐');
  $('#set-vibe').disabled = !canVibe;
  $('#set-vibe-note').hidden = canVibe;
}
function openSettings() { stopCues(); refreshSettings(); $('#settings').hidden = false; $('#set-close').focus(); }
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
$('#set-voice').onclick = () => { setVoices(!voicePref.on); refreshSettings(); };
$('#set-narration').onclick = () => { setNarration(!voicePref.narration); refreshSettings(); };
$('#set-effects').onclick = () => { setEffects(!effectsOn()); refreshSettings(); };
$('#set-cinema').onclick = () => { setCinema(!cinemaWanted()); refreshSettings(); };
$('#set-vibe').onclick = () => {
  vibeOn = !vibeOn;
  try { localStorage.setItem(VIBE_KEY, vibeOn ? '0' : '1'); } catch {}
  if (vibeOn) buzz(40);
  refreshSettings();
};

// Reuse the actual game screens without running a story command, advancing
// an investigation, or writing to either the player or automatic-view slot.
function displaySlide({id, room, field, chapter, script}, photo) {
  const viewer=$('#hero-viewer');
  const characterView=id==='face'||id==='body';
  const adjustPortrait=()=>{
    const zoom=viewer.querySelector('.zoom');
    if ((zoom.textContent==='전신 보기')===(id==='body'))zoom.click();
  };
  // Keep the dialog open across adjacent portrait slides. A delayed close
  // event would otherwise hide the new portrait after it has been drawn.
  if (viewer.open && characterView) {adjustPortrait();return;}
  if (viewer.open) viewer.close();
  leaveField();
  advance=null;
  for (const sel of ['#card','#help','#settings','#confirm','#notebook','#deduce','#title','#dialog','#choices','#playback']) {
    $(sel).hidden=true;
  }
  $('#card').classList.remove('show');
  watch.active=false;
  if (!room) {
    showTitle();
    if (id==='help') openHelp();
    if (id==='settings') openSettings();
    return;
  }
  const scene=STORY.scenes[room];
  state=freshState();
  state.flags['entered:'+room]=true;
  state.chapter=chapter||scene.chapter||'제1장 비가 지운 것';
  if (['notebook','evidence','deduction'].includes(id)) {
    state.clues=[...new Set([...Object.keys(STORY.clues).slice(0,4),...(script?.deduce?.answer||[])])];
  }
  updateClueCount();
  showControls(id==='watch');
  enterScene(room,true);
  if ((field&&!photo)||['face','body','places'].includes(id)) {
    renderHotspots();
    if (id==='places') $('#field-places').open=true;
    if (characterView) {
      $('#hero-badge').click();
      adjustPortrait();
    }
  } else if (id==='chapter') {
    const {chapter,title}=scene.onEnter[0];
    chapterCard(chapter,title);
  } else if (id==='intro') {
    say(null,scene.onEnter[1]);doAdvance();
  } else if (id==='talk'||id==='watch') {
    const line=scene.onEnter.find(c=>Array.isArray(c)&&c[0]==='순용');
    watch.active=false;say(...line);doAdvance();watch.active=id==='watch';
  } else if (id==='notebook') openNotebook();
  else if (id==='choice') choose(script.choice,script.prompt);
  else if (script?.deduce) openDeduce(script.deduce);
  else if (id==='letter') blackCard(script.black,'letter');
  else if (id==='end') ending(script.end);
}

// Let the envelope open before the first scene starts talking underneath it.
await Promise.all([envelopeOpened(gallery), startupUpdate]);

// Preserve the installed app's original URL and resume its existing save.
const entry = new URL(location.href);
if (gallery) {
  stage.inert=true;
  document.body.classList.add('gallery');
  import('./gallery.js').then(({openGallery})=>openGallery(displaySlide,fit));
} else if (!entry.searchParams.has('title') && !entry.searchParams.has('install')) {
  entry.searchParams.delete('solo');
  history.replaceState(null, '', entry);
  const existing = loadSave();
  if (existing && STORY.scenes[existing.scene]) resume(existing, false);
  else if (!existing) startNew(false);
  else showTitle();
} else showTitle();
leaveEnvelope();
