// One audio graph for the whole game: music (music.js), effects and room sound (here), voices (voice.js).
// Effects and room sound are made in the browser, so they need no files and work offline.
const AC = window.AudioContext || window.webkitAudioContext;
export const ctx = AC ? new AC({ latencyHint: 'interactive' }) : null;
const listeners = [];
export const onSound = (fn) => listeners.push(fn); // called inside every tap until sound is running
export const running = () => ctx?.state === 'running';

const bus = (value) => { const g = ctx.createGain(); g.gain.value = value; g.connect(ctx.destination); return g; };
const read = (key, fallback) => { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(key, value); } catch {} };
const FX_KEY = 'last-envelope-effects-off';
let fxOn = read(FX_KEY, '0') !== '1';
// Music steps back while someone is speaking.
const ducking = ctx && bus(1);
export const musicBus = ctx && ctx.createGain();
musicBus?.connect(ducking);
export const duck = (on) => ducking.gain.setTargetAtTime(on ? .42 : 1, ctx.currentTime, on ? .12 : .45);
const VOICE_KEY = 'last-envelope-voice-off';
export const voicePref = { on: read(VOICE_KEY, '0') !== '1' };
export function setVoices(on) { voicePref.on = on; write(VOICE_KEY, on ? '0' : '1'); }
export const fxBus = ctx && bus(fxOn ? 1 : 0);
export const effectsOn = () => fxOn;
export function setEffects(on) {
  fxOn = on;
  write(FX_KEY, on ? '0' : '1');
  fxBus?.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, .05);
}

// iPhone: play like a video or music app, so the ring/silent switch does not mute the game.
try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}

// Phones allow sound when a finger is lifted, computers when a button goes down.
// Ask on each of them, and keep asking until sound has really started.
function unlock() {
  if (!ctx) return;
  if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {});
  for (const fn of listeners) fn();
}
for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(type, unlock, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) ctx.suspend().catch(() => {});
  else ctx.resume().catch(() => {});
});

/* ---------- building blocks ---------- */
let noiseBuffer;
function noise() {
  if (!noiseBuffer) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const d = noiseBuffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const n = ctx.createBufferSource();
  n.buffer = noiseBuffer;
  n.loop = true;
  return n;
}
function filter(type, frequency, Q = .7) {
  const f = ctx.createBiquadFilter();
  f.type = type; f.frequency.value = frequency; f.Q.value = Q;
  return f;
}
function envelope(t, peak, attack, length, to = fxBus) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(.0001, t + length);
  g.connect(to);
  return g;
}
function hiss(t, { type = 'bandpass', from, to = from, q = .8, peak, attack = .005, length }) {
  const n = noise(), f = filter(type, from, q);
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + length);
  n.connect(f).connect(envelope(t, peak, attack, length));
  n.start(t, Math.random() * 3); n.stop(t + length + .02);
}
function tone(t, { from, to = from, type = 'sine', peak, attack = .005, length }) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + length);
  o.connect(envelope(t, peak, attack, length));
  o.start(t); o.stop(t + length + .02);
}

/* ---------- effects ---------- */
const FX = {
  tap: (t) => { hiss(t, { from: 2600, to: 1500, q: 1.4, peak: .11, attack: .001, length: .035 }); tone(t, { from: 420, to: 260, peak: .05, length: .05 }); },
  page: (t) => { hiss(t, { from: 1800, to: 4200, peak: .15, attack: .05, length: .17 }); hiss(t + .13, { from: 3600, to: 1300, peak: .12, attack: .02, length: .16 }); },
  clue: (t) => [[0, 587.3], [.09, 880], [.2, 1174.7]].forEach(([d, f]) => { tone(t + d, { from: f, peak: .13, length: 1.1 }); tone(t + d, { from: f * 2, peak: .03, length: .5 }); }),
  solved: (t) => [[0, 293.7], [.1, 440], [.2, 587.3], [.34, 880]].forEach(([d, f]) => { tone(t + d, { from: f, type: 'triangle', peak: .13, length: 1.6 }); tone(t + d, { from: f * 2, peak: .03, length: .8 }); }),
  chapter: (t) => { tone(t, { from: 78, to: 42, peak: .5, attack: .02, length: 2.4 }); hiss(t, { type: 'lowpass', from: 420, to: 90, peak: .28, attack: .02, length: 1.8 }); },
  hold: (t) => { tone(t, { from: 196, peak: .1, attack: .03, length: .5 }); tone(t + .12, { from: 174.6, peak: .1, attack: .03, length: .7 }); },
  step: (t, soft = 1) => {
    const v = .85 + Math.random() * .3;
    tone(t, { from: 118 * v, to: 58, peak: .2 * soft, attack: .003, length: .09 });
    hiss(t, { from: 900 * v, to: 380, peak: .1 * soft, attack: .003, length: .07 });
  },
};
export function fx(name, ...args) {
  if (!fxOn || !running()) return;
  FX[name]?.(ctx.currentTime + .005, ...args);
}

/* ---------- room sound ---------- */
// [filter, frequency, Q, level, slow swell depth, swell speed in Hz]
const ROOMS = {
  rain: [['highpass', 2400, .4, .037, .15, .13], ['bandpass', 900, .5, .055, .2, .07], ['lowpass', 220, .5, .07, .3, .05]],
  indoorRain: [['bandpass', 1500, .5, .035, .2, .1], ['lowpass', 260, .5, .08, .3, .06]],
  river: [['bandpass', 520, .5, .075, .35, .17], ['bandpass', 1700, .8, .02, .5, .29], ['lowpass', 160, .5, .07, .3, .05]],
  night: [['bandpass', 420, .4, .035, .5, .06], ['bandpass', 4300, 14, .012, .9, 2.3]],
  car: [['lowpass', 95, 1.2, .24, .12, .4], ['bandpass', 340, .5, .018, .2, .1]],
  cellar: [['lowpass', 130, .8, .14, .25, .05], ['bandpass', 240, 9, .03, .1, .2]],
  office: [['lowpass', 210, .6, .075, .15, .06], ['bandpass', 1100, .6, .006, .3, .09]],
  room: [['lowpass', 170, .6, .055, .2, .05]],
  grill: [['highpass', 3400, .5, .022, .55, .9], ['bandpass', 2300, 1, .02, .5, 1.7], ['bandpass', 480, .6, .04, .4, .23]],
};
const ROOM_OF = {
  gym: 'cellar', store: 'indoorRain', river: 'river', office: 'office', restaurant: 'grill', motel: 'night',
  car: 'car', training: 'night', rainStation: 'rain',
};
let roomName = null, live = null;
export function setRoom(bg) {
  const name = bg ? ROOM_OF[bg] || 'room' : null;
  if (name === roomName) return;
  roomName = name;
  syncRoom();
}
function syncRoom() {
  if (!running() || live?.name === roomName) return;
  const t = ctx.currentTime;
  if (live) {
    const old = live;
    live = null;
    old.out.gain.setTargetAtTime(0, t, .5);
    old.sources.forEach((s) => s.stop(t + 3));
    setTimeout(() => old.out.disconnect(), 3300);
  }
  if (!roomName) return;
  const out = ctx.createGain(), sources = [];
  out.gain.value = 0;
  out.gain.setTargetAtTime(1, t, .8);
  out.connect(fxBus);
  for (const [type, frequency, q, level, depth, speed] of ROOMS[roomName]) {
    const n = noise(), g = ctx.createGain(), swell = ctx.createOscillator(), amount = ctx.createGain();
    g.gain.value = level;
    swell.frequency.value = speed;
    amount.gain.value = level * depth;
    swell.connect(amount).connect(g.gain);
    n.connect(filter(type, frequency, q)).connect(g).connect(out);
    n.start(t, Math.random() * 3); swell.start(t);
    sources.push(n, swell);
  }
  live = { name: roomName, out, sources };
}
ctx?.addEventListener('statechange', syncRoom);

// for checking in the browser console
window.__sound = () => ({ state: ctx?.state, room: live?.name, effects: fxOn });
