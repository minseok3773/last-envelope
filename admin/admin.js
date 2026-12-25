// Admin viewer: flip through every scene background and every portrait without playing.
// Open with admin.bat (http://localhost:5173/admin/). Arrow keys move back and forth.
import { STORY } from '../src/story.js';
import { BG } from '../src/backgrounds.js';
import { CHARACTERS, portrait } from '../src/characters.js';

const $ = (s) => document.querySelector(s);
const SAVE_KEY = 'last-envelope:save:v1';

/* ---------- scenes ---------- */
const ids = Object.keys(STORY.scenes);
const chapterOf = {};
let chap = '';
for (const id of ids) { if (STORY.scenes[id].chapter) chap = STORY.scenes[id].chapter; chapterOf[id] = chap; }

const pick = $('#scene-pick');
ids.forEach((id, i) => {
  const sc = STORY.scenes[id];
  const o = document.createElement('option');
  o.value = i;
  o.textContent = `${i + 1}. ${sc.name || id}`;
  pick.append(o);
});

let si = Math.max(0, ids.indexOf(new URLSearchParams(location.search).get('scene')));

function hotspotLayer(sc) {
  if (!sc.hotspots || !sc.hotspots.length) return '';
  const seen = {};
  const boxes = sc.hotspots.map((h, n) => {
    const [x, y0, w, hh] = h.rect;
    const k = (seen[h.rect.join()] = (seen[h.rect.join()] ?? -1) + 1);  // same spot used again: move the label down
    const y = y0 + k * 70;
    const when = [h.show && `조건: ${h.show}`, h.hide && `사라짐: ${h.hide}`].filter(Boolean).join(' · ');
    return `<rect x="${x}" y="${y0}" width="${w}" height="${hh}" fill="rgba(255,220,60,.14)" stroke="#ffd83c" stroke-width="4" stroke-dasharray="${h.show ? '14 8' : 'none'}"/>
      <text x="${x + 8}" y="${y + 34}" font-size="28" font-weight="700" fill="#ffd83c" stroke="#000" stroke-width="6" paint-order="stroke">${n + 1}. ${esc(h.label)}</text>
      ${when ? `<text x="${x + 8}" y="${y + 62}" font-size="18" fill="#fff" stroke="#000" stroke-width="5" paint-order="stroke">${esc(when)}</text>` : ''}`;
  }).join('');
  return `<svg class="hs" viewBox="0 0 1600 900">${boxes}</svg>`;
}
function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

let editMode = new URLSearchParams(location.search).has('edit');

function showScene() {
  const id = ids[si], sc = STORY.scenes[id];
  const bg = (BG[sc.bg] || BG.black || (() => ''))(sc.bgOpts || {});
  $('#view').innerHTML = `<div>${bg}</div>${editMode ? '<div class="edit-layer" id="edit-layer"></div>' : $('#show-hs').checked ? hotspotLayer(sc) : ''}`;
  const n = sc.hotspots ? sc.hotspots.length : 0;
  $('#info').innerHTML = `<b>${esc(sc.name || id)}</b><small>${si + 1} / ${ids.length} · ${esc(chapterOf[id] || '')} · 배경 ${esc(sc.bg || '-')}${sc.bgOpts ? ' ' + esc(JSON.stringify(sc.bgOpts)) : ''} · 조사 ${n}곳 · ${esc(id)}</small>`;
  pick.value = si;
  history.replaceState(null, '', `${location.pathname}?scene=${id}${editMode ? '&edit' : ''}`);
  $('#editor').hidden = !editMode;
  $('#edit-toggle').classList.toggle('on', editMode);
  if (editMode) buildEditor(sc);
}
function moveScene(d) { if (leaveOk()) { si = (si + d + ids.length) % ids.length; showScene(); } }
$('#prev').onclick = () => moveScene(-1);
$('#next').onclick = () => moveScene(1);
pick.onchange = () => { if (leaveOk()) si = Number(pick.value); showScene(); };
$('#edit-toggle').onclick = () => { if (leaveOk()) { editMode = !editMode; showScene(); } };

/* ---------- edit mode: click spots, scene name, dialogue ---------- */
let hsDraft = {};    // hotspot id -> { label, rect }
let textDraft = {};  // original text -> new text
let selected = null;
const changes = () => Object.keys(hsDraft).length + Object.keys(textDraft).length;
function leaveOk() {
  if (!editMode || !changes()) return true;
  if (!confirm('저장하지 않은 변경이 있어요. 버리고 이동할까요?')) return false;
  hsDraft = {}; textDraft = {};
  return true;
}
addEventListener('beforeunload', (e) => { if (editMode && changes()) e.preventDefault(); });

function toast(msg, err) {
  const t = $('#toast');
  t.textContent = msg; t.classList.toggle('err', !!err); t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2600);
}

const KEY_NAMES = { prompt: '질문', text: '선택지', q: '추리 질문', title: '제목', chapter: '장', hint: '힌트', wrong: '틀렸을 때', right: '맞았을 때', name: '이름', desc: '설명', short: '요약' };
const SKIP = new Set(['id', 'bg', 'bgOpts', 'goto', 'clue', 'show', 'hide', 'needs', 'flag', 'set', 'unless', 'if', 'rect', 'rain', 'answer', 'correct', 'need', 'clues', 'label']);
function collectText(sc) {
  const out = [], seen = new Set();
  const push = (where, who, text) => {
    if (typeof text !== 'string' || !text.trim() || /^[a-z0-9_:]+$/i.test(text) || seen.has(text)) return;
    seen.add(text); out.push({ where, who, text });
  };
  const walk = (node, where) => {
    if (typeof node === 'string') return push(where, '지문', node);
    if (Array.isArray(node)) {
      if ((node.length === 2 || (node.length === 3 && CHARACTERS[node[0]]?.expressions?.[node[2]])) && typeof node[0] === 'string' && typeof node[1] === 'string' && node[0].length <= 8) {
        return push(where, CHARACTERS[node[0]]?.name || node[0], node[1]);
      }
      return node.forEach((n) => walk(n, where));
    }
    if (node && typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) {
        if (SKIP.has(k)) continue;
        if (typeof v === 'string') push(where, KEY_NAMES[k] || k, v); else walk(v, where);
      }
    }
  };
  push('장면', '장면 이름', sc.name);
  if (sc.onEnter) walk(sc.onEnter, '들어갈 때');
  (sc.hotspots || []).forEach((h, i) => walk(h.script, `${i + 1}. ${h.label}`));
  if (sc.complete) walk(sc.complete, '조사를 마치면');
  return out;
}

function buildEditor(sc) {
  selected = null;
  // boxes on the picture
  const layer = $('#edit-layer');
  (sc.hotspots || []).forEach((h, n) => {
    const d = hsDraft[h.id] || { label: h.label, rect: [...h.rect] };
    const b = document.createElement('div');
    b.className = 'ebox'; b.dataset.id = h.id;
    b.innerHTML = `<span>${n + 1}. ${esc(d.label)}</span><i class="grip"></i>`;
    place(b, d.rect);
    b.onpointerdown = (e) => startDrag(e, h, b, e.target.classList.contains('grip'));
    layer.append(b);
  });
  renderHsForm(sc);
  // text list
  const list = $('#text-list');
  list.innerHTML = '';
  const save = document.createElement('button');
  save.className = 'save'; save.type = 'button'; save.id = 'save-all';
  save.onclick = saveAll;
  list.append(save);
  let lastWhere = '';
  for (const t of collectText(sc)) {
    if (t.where !== lastWhere) { const h = document.createElement('div'); h.className = 'hint'; h.style.marginTop = '6px'; h.textContent = t.where; list.append(h); lastWhere = t.where; }
    const box = document.createElement('div'); box.className = 'tline';
    const who = document.createElement('div'); who.className = 'who'; who.textContent = t.who;
    const ta = document.createElement('textarea'); ta.value = textDraft[t.text] ?? t.text;
    ta.rows = Math.min(6, Math.ceil(t.text.length / 26) + (t.text.split('\n').length - 1));
    ta.oninput = () => {
      if (ta.value === t.text) delete textDraft[t.text]; else textDraft[t.text] = ta.value;
      box.classList.toggle('dirty', ta.value !== t.text); updateSave();
    };
    box.classList.toggle('dirty', t.text in textDraft);
    box.append(who, ta); list.append(box);
  }
  updateSave();
}
function updateSave() {
  const n = changes(), b = $('#save-all');
  if (!b) return;
  b.disabled = !n;
  b.textContent = n ? `바뀐 내용 저장 (${n}개)` : '바뀐 내용 없음';
}
function place(b, r) {
  b.style.left = (r[0] / 16) + '%'; b.style.top = (r[1] / 9) + '%';
  b.style.width = (r[2] / 16) + '%'; b.style.height = (r[3] / 9) + '%';
}
function draftOf(h) { return hsDraft[h.id] || (hsDraft[h.id] = { label: h.label, rect: [...h.rect] }); }
function cleanDraft(h) {
  const d = hsDraft[h.id];
  if (d && d.label === h.label && d.rect.join() === h.rect.join()) delete hsDraft[h.id];
}
function startDrag(e, h, b, resize) {
  e.preventDefault();
  select(h);
  const k = 1600 / $('#view').clientWidth;
  const sx = e.clientX, sy = e.clientY, d = draftOf(h), r0 = [...d.rect];
  b.setPointerCapture(e.pointerId);
  b.onpointermove = (ev) => {
    const dx = Math.round((ev.clientX - sx) * k), dy = Math.round((ev.clientY - sy) * k);
    if (resize) { d.rect[2] = Math.max(30, r0[2] + dx); d.rect[3] = Math.max(30, r0[3] + dy); }
    else { d.rect[0] = Math.min(1600 - r0[2], Math.max(0, r0[0] + dx)); d.rect[1] = Math.min(900 - r0[3], Math.max(0, r0[1] + dy)); }
    place(b, d.rect); syncNums(d);
  };
  b.onpointerup = () => { b.onpointermove = null; cleanDraft(h); updateSave(); };
}
function select(h) {
  selected = h;
  document.querySelectorAll('.ebox').forEach((x) => x.classList.toggle('sel', x.dataset.id === h.id));
  renderHsForm(STORY.scenes[ids[si]]);
}
function syncNums(d) {
  ['x', 'y', 'w', 'h'].forEach((k, i) => { const el = $(`#hs-${k}`); if (el) el.value = d.rect[i]; });
}
function renderHsForm(sc) {
  const f = $('#hs-form');
  if (!sc.hotspots || !sc.hotspots.length) { f.innerHTML = '<p class="hint">이 장면에는 클릭 위치가 없어요.</p>'; return; }
  if (!selected) { f.innerHTML = '<p class="hint">그림에서 상자를 하나 눌러 보세요.</p>'; return; }
  const h = selected, d = hsDraft[h.id] || { label: h.label, rect: h.rect };
  f.innerHTML = `<label style="flex-direction:column;align-items:stretch;gap:3px">이름<input type="text" id="hs-label"></label>
    <div class="nums">${['x', 'y', 'w', 'h'].map((k, i) => `<label>${['가로 위치', '세로 위치', '너비', '높이'][i]}<input type="number" id="hs-${k}" value="${d.rect[i]}"></label>`).join('')}</div>
    <p class="hint">${esc(h.id)}${h.show ? ` · 나타나는 조건: ${esc(h.show)}` : ''}${h.hide ? ` · 사라지는 조건: ${esc(h.hide)}` : ''}</p>`;
  $('#hs-label').value = d.label;
  const box = () => document.querySelector(`.ebox[data-id="${h.id}"]`);
  $('#hs-label').oninput = (e) => { const dd = draftOf(h); dd.label = e.target.value; box().querySelector('span').textContent = `${sc.hotspots.indexOf(h) + 1}. ${dd.label}`; cleanDraft(h); updateSave(); };
  ['x', 'y', 'w', 'h'].forEach((k, i) => {
    $(`#hs-${k}`).oninput = (e) => { const dd = draftOf(h); dd.rect[i] = Math.max(0, Math.round(Number(e.target.value) || 0)); place(box(), dd.rect); cleanDraft(h); updateSave(); };
  });
}
async function post(name, body) {
  const r = await fetch(`__admin/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({ error: '서버 응답이 이상해요' }));
  if (!r.ok) throw new Error(j.error || r.status);
  return j;
}
async function saveAll() {
  const scene = ids[si];
  const errors = [];
  for (const [id, d] of Object.entries(hsDraft)) {
    try { await post('hotspot', { id, label: d.label, rect: d.rect }); delete hsDraft[id]; } catch (e) { errors.push(`클릭 위치 ${id}: ${e.message}`); }
  }
  for (const [old, next] of Object.entries(textDraft)) {
    try { await post('text', { scene, old, new: next }); delete textDraft[old]; } catch (e) { errors.push(`"${old.slice(0, 20)}…": ${e.message}`); }
  }
  if (errors.length) {
    toast(location.hostname === 'localhost' || location.hostname === '127.0.0.1' ? '일부를 저장하지 못했어요' : 'admin.bat으로 연 관리자 모드에서만 저장돼요', true);
    alert(errors.join('\n'));
    updateSave();
    return;
  }
  toast('저장했어요');
  setTimeout(() => location.reload(), 600);
}
$('#show-hs').onchange = showScene;
$('#play-here').onclick = () => {
  const id = ids[si];
  const state = { scene: id, flags: {}, clues: Object.keys(STORY.clues), chapter: chapterOf[id] || '' };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch {}
  alert('이 장면으로 저장했어요. 게임 타이틀에서 "이어하기"를 누르세요.\n(단서는 전부 가진 상태로 시작해요)');
  location.href = './';
};

/* ---------- people ---------- */
const expressionNames = { smile: '미소', thought: '생각', soft: '온화', sad: '슬픔', protest: '항의' };
const people = Object.entries(CHARACTERS).flatMap(([key, c]) => {
  if (!c.photo && !c.look) return [];
  const variants = Object.entries(c.expressions || {}).map(([expression, photo]) =>
    [key, { name: c.name + ' · ' + expressionNames[expression], photo }]);
  return [[key, c], ...variants];
});
const noPortrait = Object.values(CHARACTERS).filter((c) => !c.photo && !c.look).map((c) => c.name);
let pi = 0;
function showPerson() {
  const [key, c] = people[pi];
  $('#pcard').innerHTML = c.photo
    ? `<img src="${c.photo}" alt="${esc(c.name)}">`
    : c.look ? portrait(c.look) : '<div class="none">초상화 없음</div>';
  $('#pinfo').innerHTML = `<b>${esc(c.name)}</b><small>${pi + 1} / ${people.length} · ${esc(key)} · ${c.photo ? esc(c.photo) : '그림 초상화'}</small>`
    + (noPortrait.length ? `<small>초상화 없이 이름만 나오는 인물: ${esc(noPortrait.join(', '))}</small>` : '');
  [...$('#pthumbs').children].forEach((b, i) => b.classList.toggle('on', i === pi));
}
people.forEach(([, c], i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = c.name;
  b.onclick = () => { pi = i; showPerson(); };
  $('#pthumbs').append(b);
});
function movePerson(d) { pi = (pi + d + people.length) % people.length; showPerson(); }
$('#pprev').onclick = () => movePerson(-1);
$('#pnext').onclick = () => movePerson(1);

/* ---------- tabs + keys ---------- */
let tab = 'scenes';
function setTab(t) {
  tab = t;
  $('#scenes').hidden = t !== 'scenes';
  $('#people').hidden = t !== 'people';
  $('#scene-tools').hidden = t !== 'scenes';
  $('#tab-scenes').classList.toggle('on', t === 'scenes');
  $('#tab-people').classList.toggle('on', t === 'people');
}
$('#tab-scenes').onclick = () => setTab('scenes');
$('#tab-people').onclick = () => setTab('people');
addEventListener('keydown', (e) => {
  if (['SELECT', 'INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
  const d = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : 0;
  if (!d) return;
  e.preventDefault();
  tab === 'scenes' ? moveScene(d) : movePerson(d);
});

showScene();
showPerson();
