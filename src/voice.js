// Spoken lines and narration. A character's line without a recording gets a short murmur made in the browser,
// so the game never waits for a missing file. Narration without one stays silent.
// Recordings and src/voices.js are made by tools/build-voices.py.
import { ctx, onSound, duck, voicePref } from './sound.js';
import { VOICES } from './voices.js';
import { watch, blocked } from './watch.js';

// name of a recording: speaker and text, so a rewritten line never plays its old recording
export function voiceId(who, text) {
  let h = 0x811c9dc5, k = 0x1234567;
  for (const c of `${who}|${text}`) {
    h = Math.imul(h ^ c.codePointAt(0), 0x01000193) >>> 0;
    k = Math.imul(k ^ c.codePointAt(0), 0x5bd1e995) >>> 0;
  }
  return h.toString(16).padStart(8, '0') + k.toString(16).padStart(8, '0');
}
const have = new Set(VOICES);
export const NARRATOR = '해설';
const wanted = (who) => who === NARRATOR ? voicePref.narration : voicePref.on;
const ON_PHONE = new Set(['당직', '비서', '동료', '아내']);

let el, near, phone, ready = false, serial = 0, speaking = false;
if (ctx) {
  el = new Audio();
  el.preload = 'auto';
  const source = ctx.createMediaElementSource(el);
  near = ctx.createGain(); phone = ctx.createGain();
  const low = ctx.createBiquadFilter(), high = ctx.createBiquadFilter();
  low.type = 'highpass'; low.frequency.value = 420;
  high.type = 'lowpass'; high.frequency.value = 2900;
  phone.gain.value = 0;
  source.connect(near).connect(ctx.destination);
  source.connect(low).connect(high).connect(phone).connect(ctx.destination);
}

// A phone lets this player speak on its own only after it was first played inside a tap.
let warming = false;
onSound(() => {
  if (ready || warming || speaking || !(voicePref.on || voicePref.narration) || !VOICES.length) return;
  warming = true;
  el.src = `assets/voice/${VOICES[0]}.mp3`;
  el.muted = true;
  const mine = serial;
  el.play().then(() => {
    if (mine === serial) { ready = true; el.pause(); }
  }).catch(() => {}).finally(() => {
    warming = false;
    if (mine === serial) el.muted = false;
  });
});

// A single line owns the player. Stop polling immediately when it is replaced,
// and pause on visibility changes before a mobile browser throttles timers.
let finishLine = null;
function monitor(check, finish) {
  const timer = setInterval(check, 50);
  document.addEventListener('visibilitychange', check);
  finishLine = () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', check);
    finish();
  };
}

// One soft vowel per syllable, in a pitch that belongs to the speaker.
const HIGH = new Set(['유경', '윤주', '서윤주', '은별', '지연', '아내1', '아내2', '아내3', '비서', '아내']);
function murmur(who, text) {
  let h = 7;
  for (const c of who) h = (h * 31 + c.codePointAt(0)) % 997;
  const base = (HIGH.has(who) ? 205 : 108) * (1 + (h % 9) / 40);
  const out = ctx.createGain(), mouth = ctx.createBiquadFilter();
  mouth.type = 'bandpass'; mouth.Q.value = 1.1;
  mouth.connect(out).connect(ctx.destination);
  let t = ctx.currentTime + .05;
  for (const c of [...text].slice(0, 34)) {
    if (!/[가-힣0-9]/.test(c)) { t += c === ' ' ? .03 : .11; continue; }
    const code = c.codePointAt(0), o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(base * (1 + (code % 7 - 3) / 40), t);
    o.frequency.linearRampToValueAtTime(base * .95, t + .08);
    mouth.frequency.setValueAtTime(520 + code % 5 * 170, t);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(.09, t + .015);
    g.gain.linearRampToValueAtTime(0, t + .075);
    o.connect(g).connect(mouth);
    o.start(t); o.stop(t + .08);
    t += .085;
  }
  // This is a short, synthesized acknowledgement. Never replay a stale tail
  // after a pause or when returning from the notebook.
  monitor(() => {
    if (blocked() || !voicePref.on || ctx.currentTime >= t) hush();
  }, () => {
    out.gain.setTargetAtTime(0, ctx.currentTime, .01);
    setTimeout(() => out.disconnect(), 80);
  });
}

export function hush() {
  serial++;
  speaking = false;
  finishLine?.();
  finishLine = null;
  el?.pause();
  if (ctx) duck(false);
}

// Resolves when the line has been spoken, was replaced, or cannot be played.
// `after` (ms) lets a sound effect be heard before the voice begins.
export async function speak(who, text, scene, after = 0) {
  hush();
  if (!ctx || !wanted(who) || document.hidden) return;
  const id = voiceId(who, text);
  if (!have.has(id)) { if (who !== NARRATOR && !blocked() && ctx.state === 'running') murmur(who, text); return; }
  const mine = serial;
  speaking = true;
  const remote = ON_PHONE.has(who) || (who === '지연' && scene === 'ch11_hq');
  near.gain.value = remote ? 0 : 1;
  phone.gain.value = remote ? 1.5 : 0;
  el.muted = false;
  el.src = `assets/voice/${id}.mp3`;
  // Narration is read more slowly than people talk, so it can be hurried a little more.
  el.playbackRate = watch.active && watch.speed > 1 ? (who === NARRATOR ? 1.3 : 1.2) : 1;
  const begin = performance.now() + (ready ? after : 0);
  return new Promise((resolve) => {
    let still = 0, before = -1, attempt = 0, held = true;
    function check() {
      if (mine !== serial) return;
      if (el.ended || !wanted(who)) return hush();
      if (blocked()) {
        if (!held) {
          held = true;
          attempt++; // pause() may reject the previous play() asynchronously
          el.pause();
          duck(false);
        }
        return;
      }
      if (performance.now() < begin) return;
      if (held || el.paused) {
        held = false;
        duck(true);
        const request = ++attempt;
        el.play().then(() => {
          if (mine === serial && request === attempt) ready = true;
        }, () => {
          if (mine === serial && request === attempt) hush();
        });
      }
      // Count only unpaused time. Include files that stall before play() resolves.
      still = el.currentTime === before ? still + 1 : 0;
      before = el.currentTime;
      if (still >= 120) hush();
    }
    monitor(check, resolve);
    check();
  });
}

// for checking in the browser console
window.__voice = () => ({ id: el?.src.split('/').pop(), speaking, t: el?.currentTime, total: VOICES.length });
