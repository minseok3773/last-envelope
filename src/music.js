// Background music. One looping track per mood, crossfaded when the mood changes.
// Tracks: Kevin MacLeod (incompetech.com), CC BY 4.0 (credit line is in index.html: 설정 and 게임 방법).
// Loudness-matched to -18 LUFS, quiet endings trimmed for looping, 96 kbps MP3. Old ElevenLabs tracks: assets/raw/music_elevenlabs.

import { ctx, musicBus, onSound } from './sound.js';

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
const gain = () => level / 100;
const FADE = 1800;   // ms, mood change
const LOOP_X = 2.5;  // s, crossfade at the end of a track so the loop has no gap

let off = false;
try { off = localStorage.getItem(KEY) === '1'; } catch {}
let want = null;      // mood that should be playing

// Two players take turns. iPhones only let an <audio> element play later if it was
// first played inside a tap, and ignore its volume, so reuse them and fade in the graph.
const decks = ctx ? [0, 1].map(() => {
  const el = new Audio(), out = ctx.createGain();
  el.preload = 'auto';
  out.gain.value = 0;
  ctx.createMediaElementSource(el).connect(out).connect(musicBus);
  const deck = { el, out, mood: null, leaving: false, looped: false, waiting: false, timer: 0 };
  el.addEventListener('timeupdate', () => {
    // near the end, start the other player and crossfade so the loop is seamless
    if (!deck.looped && !deck.leaving && el.duration && el.currentTime > el.duration - LOOP_X && want === deck.mood && !off) {
      deck.looped = true;
      const next = decks.find((d) => d !== deck);
      leave(deck, LOOP_X * 1000);
      start(next, want, LOOP_X * 1000);
    }
  });
  return deck;
}) : [];

function fade(deck, target, ms) {
  const g = deck.out.gain, t = ctx.currentTime;
  const from = g.value;
  g.cancelScheduledValues(t);
  g.setValueAtTime(from, t);
  g.linearRampToValueAtTime(target, t + ms / 1000);
}
function leave(deck, ms) {
  deck.leaving = true;
  fade(deck, 0, ms);
  clearTimeout(deck.timer);
  deck.timer = setTimeout(() => { deck.el.pause(); deck.mood = null; deck.leaving = false; }, ms + 60);
}
function play(deck, ms) {
  deck.waiting = true;
  deck.el.play().then(() => {
    deck.waiting = false;
    if (!deck.leaving) fade(deck, 1, ms);
  }).catch(() => { deck.waiting = false; }); // refused: the next tap tries again
}
function start(deck, mood, ms = FADE) {
  clearTimeout(deck.timer);
  Object.assign(deck, { mood, leaving: false, looped: false });
  deck.out.gain.cancelScheduledValues(ctx.currentTime);
  deck.out.gain.setValueAtTime(0, ctx.currentTime);
  deck.el.src = TRACKS[mood];
  play(deck, ms);
}

function sync() {
  if (!ctx) return;
  musicBus.gain.setTargetAtTime(gain(), ctx.currentTime, .05);
  const playing = decks.filter((d) => d.mood && !d.leaving);
  if (off || !want) { playing.forEach((d) => leave(d, 600)); return; }
  const same = playing.find((d) => d.mood === want);
  if (same) { if (same.el.paused && !same.waiting && !document.hidden) play(same, FADE); return; }
  playing.forEach((d) => leave(d, FADE));
  // a player that is still fading out is taken over only when both are in use
  start(decks.find((d) => !d.mood) || decks.find((d) => !playing.includes(d)) || decks[0], want);
}

// Inside a tap: let the spare player start later without one, and retry anything refused.
let spareReady = false;
onSound(() => {
  if (off || !want) return;
  sync();
  const spare = decks.find((d) => !d.mood);
  if (!spareReady && spare) {
    spare.el.src = TRACKS[want];
    spare.el.play().then(() => { spareReady = true; if (!spare.mood) spare.el.pause(); }).catch(() => {});
  }
});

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
  if (ctx) musicBus.gain.setTargetAtTime(gain(), ctx.currentTime, .03);
}
export function toggleMusic() {
  off = !off;
  try { localStorage.setItem(KEY, off ? '1' : '0'); } catch {}
  sync();
  return !off;
}

// for checking in the browser console: __music() lists what is playing, __music(56) jumps to 56s
window.__music = (seek) => (seek != null && decks.forEach((d) => { if (d.mood && !d.leaving) d.el.currentTime = seek; }), decks).filter((d) => d.mood)
  .map((d) => ({ mood: d.mood, vol: +(d.out.gain.value * musicBus.gain.value).toFixed(2), t: +d.el.currentTime.toFixed(1), paused: d.el.paused, leaving: d.leaving }));

// pause while the app is in the background (phone home button, other tab)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) decks.forEach((d) => d.el.pause());
  else sync();
});
