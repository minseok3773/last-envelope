// Background music. One looping track per mood, crossfaded when the mood changes.
// Tracks: Kevin MacLeod (incompetech.com), CC BY 4.0 (credit line is in index.html: 설정 and 게임 방법).
// Loudness-matched to -18 LUFS, quiet endings trimmed for looping, 96 kbps MP3. Old ElevenLabs tracks: assets/raw/music_elevenlabs.

const TRACKS = {
  theme: 'assets/music/theme.mp3',             // 타이틀 · 엔딩
  investigate: 'assets/music/investigate.mp3', // 수사실 · 조사
  tension: 'assets/music/tension.mp3',         // 현장 · 긴장
  warm: 'assets/music/warm.mp3',               // 은하의집 · 책방
  rain: 'assets/music/rain.mp3',               // 비 오는 밤 · 여운
};

// Mood by background picture; scenes listed in BY_SCENE override it.
const BY_BG = {
  office: 'investigate', interview: 'investigate', car: 'investigate', broker: 'investigate',
  restaurant: 'investigate', store: 'investigate',
  gym: 'tension', river: 'tension', motel: 'tension', training: 'tension',
  home: 'warm', printshop: 'warm', bookshop: 'warm', eunha: 'warm', bookstore: 'warm',
  rainStation: 'rain',
};
const BY_SCENE = {
  ch12_room: 'tension',  // 은하의집 면담실: 서윤주의 고백
  ch13_room: 'tension',  // 경찰서 조사실
  ch14_hq: 'rain',       // 며칠 뒤
  ch14_meat: 'warm',     // 사건이 끝난 뒤의 식사
};

export function moodFor(id, sc) {
  return BY_SCENE[id] || sc.music || BY_BG[sc.bg] || 'investigate';
}

const KEY = 'last-envelope-music-off';
const VKEY = 'last-envelope-music-vol';
let level = 60; // 0-100, set in 설정
try { const v = localStorage.getItem(VKEY); if (v !== null && !isNaN(+v)) level = Math.max(0, Math.min(100, +v)); } catch {}
const gain = () => (level / 100) * 0.7;
const FADE = 1800;   // ms, mood change
const LOOP_X = 2.5;  // s, crossfade at the end of a track so the loop has no gap

let off = false;
try { off = localStorage.getItem(KEY) === '1'; } catch {}
let want = null;      // mood that should be playing
let unlocked = false; // browsers only allow sound after the first tap or key
const live = [];      // { mood, el, target, leaving }: leaving = fading out for good (volume 0 alone is not)

function fadeTo(item, target, ms) {
  item.target = target;
  const from = item.el.volume, t0 = performance.now();
  const step = (t) => {
    if (item.target !== target) return;
    const k = Math.min(1, (t - t0) / ms);
    item.el.volume = Math.max(0, Math.min(1, from + (target - from) * k));
    if (k < 1) requestAnimationFrame(step);
    else if (item.leaving) { item.el.pause(); const i = live.indexOf(item); if (i >= 0) live.splice(i, 1); }
  };
  requestAnimationFrame(step);
}

function leave(item, ms) { item.leaving = true; fadeTo(item, 0, ms); }

function start(mood, ms = FADE) {
  const el = new Audio(TRACKS[mood]);
  el.preload = 'auto';
  el.volume = 0;
  const item = { mood, el, target: gain(), looped: false, leaving: false }; // counts as playing while it loads
  el.addEventListener('timeupdate', () => {
    // near the end, start a fresh copy and crossfade so the loop is seamless
    if (!item.looped && el.duration && el.currentTime > el.duration - LOOP_X && want === mood && !off) {
      item.looped = true;
      start(mood, LOOP_X * 1000);
      leave(item, LOOP_X * 1000);
    }
  });
  el.addEventListener('ended', () => { const i = live.indexOf(item); if (i >= 0) live.splice(i, 1); });
  live.push(item);
  // if the mood changed while this track was still loading, it is already fading out: don't bring it back
  el.play().then(() => { if (!item.leaving) fadeTo(item, gain(), ms); }).catch(() => {
    const i = live.indexOf(item); if (i >= 0) live.splice(i, 1);
  });
}

function sync() {
  const playing = live.filter((x) => !x.leaving);
  if (off || !unlocked || !want) { playing.forEach((x) => leave(x, 600)); return; }
  if (playing.some((x) => x.mood === want)) return;
  playing.forEach((x) => leave(x, FADE));
  start(want);
}

export function setMood(mood) {
  if (!TRACKS[mood]) return;
  want = mood;
  sync();
}

export function musicOn() { return !off; }
export function setMusicOn(on) {
  off = !on;
  try { localStorage.setItem(KEY, off ? '1' : '0'); } catch {}
  sync();
}
export function getVolume() { return level; }
export function setVolume(v) {
  level = Math.max(0, Math.min(100, Math.round(v)));
  try { localStorage.setItem(VKEY, String(level)); } catch {}
  for (const x of live) if (!x.leaving) { x.target = gain(); x.el.volume = gain(); }
}
export function toggleMusic() {
  off = !off;
  try { localStorage.setItem(KEY, off ? '1' : '0'); } catch {}
  sync();
  return !off;
}

// for checking in the browser console: __music() lists what is playing, __music(56) jumps to 56s
window.__music = (seek) => (seek != null && live.forEach((x) => { if (!x.leaving) x.el.currentTime = seek; }), live).map((x) => ({ mood: x.mood, vol: +x.el.volume.toFixed(2), t: +x.el.currentTime.toFixed(1), paused: x.el.paused }));

// first tap / key anywhere unlocks sound
const unlock = () => {
  if (unlocked) return;
  unlocked = true;
  sync();
};
addEventListener('pointerdown', unlock, { capture: true });
addEventListener('keydown', unlock, { capture: true });

// pause while the app is in the background (phone home button, other tab)
document.addEventListener('visibilitychange', () => {
  for (const x of live) {
    if (document.hidden) x.el.pause();
    else if (!x.leaving) x.el.play().catch(() => {});
  }
});
