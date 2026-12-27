// Spoken lines. A line without a recording gets a short murmur made in the browser, so the game never waits for a missing file.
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
onSound(() => {
  if (ready || speaking || !VOICES.length) return;
  el.src = `assets/voice/${VOICES[0]}.mp3`;
  el.muted = true;
  const mine = serial;
  el.play().then(() => { ready = true; if (mine === serial) el.pause(); }).catch(() => {}).finally(() => { if (mine === serial) el.muted = false; });
});

// One soft vowel per syllable, in a pitch that belongs to the speaker.
const HIGH = new Set(['유경', '윤주', '서윤주', '은별', '지연', '아내1', '아내2', '아내3', '비서', '아내']);
let murmuring = null;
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
  murmuring = out;
  setTimeout(() => out.disconnect(), (t - ctx.currentTime + .5) * 1000);
}

export function hush() {
  serial++;
  speaking = false;
  murmuring?.gain.setTargetAtTime(0, ctx.currentTime, .02);
  murmuring = null;
  el?.pause();
  if (ctx) duck(false);
}

// Resolves when the line has been spoken, was replaced, or cannot be played.
export async function speak(who, text) {
  hush();
  if (!ctx || !who || !voicePref.on || document.hidden) return;
  const id = voiceId(who, text);
  if (!have.has(id)) { if (ctx.state === 'running') murmur(who, text); return; }
  const mine = serial;
  speaking = true;
  near.gain.value = ON_PHONE.has(who) ? 0 : 1;
  phone.gain.value = ON_PHONE.has(who) ? 1.5 : 0;
  el.muted = false;
  el.src = `assets/voice/${id}.mp3`;
  el.playbackRate = watch.active && watch.speed > 1 ? 1.2 : 1;
  duck(true);
  try { await el.play(); } catch { if (mine === serial) hush(); return; }
  await new Promise((resolve) => {
    let still = 0, before = -1;
    const timer = setInterval(() => {
      const hold = watch.active ? blocked() : document.hidden;
      if (mine !== serial || el.ended || !voicePref.on) { clearInterval(timer); resolve(); return; }
      if (hold) { if (!el.paused) el.pause(); return; }
      if (el.paused) el.play().catch(() => {});
      // a file that stopped arriving must not stop the story
      still = el.currentTime === before ? still + 1 : 0;
      before = el.currentTime;
      if (still > 60) { clearInterval(timer); resolve(); }
    }, 100);
  });
  if (mine === serial) hush();
}

// for checking in the browser console
window.__voice = () => ({ id: el?.src.split('/').pop(), speaking, t: el?.currentTime, total: VOICES.length });
