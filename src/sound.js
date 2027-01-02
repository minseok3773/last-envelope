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
export function duck(on) {
  const t = ctx.currentTime;
  ducking.gain.setTargetAtTime(on ? .42 : 1, t, on ? .12 : .45);
  ambience.gain.setTargetAtTime(on ? .64 : 1, t, on ? .08 : .35);
}
// Characters and the narrator are switched separately. Someone who turned the voices off
// before the narrator could speak does not want this one either.
const VOICE_KEY = 'last-envelope-voice-off', NARRATION_KEY = 'last-envelope-narration-off';
export const voicePref = { on: read(VOICE_KEY, '0') !== '1' };
voicePref.narration = read(NARRATION_KEY, voicePref.on ? '0' : '1') !== '1';
function setVoicePref(change) {
  Object.assign(voicePref, change);
  write(VOICE_KEY, voicePref.on ? '0' : '1');
  write(NARRATION_KEY, voicePref.narration ? '0' : '1');
}
export const setVoices = (on) => setVoicePref({ on });
export const setNarration = (narration) => setVoicePref({ narration });
export const fxBus = ctx && bus(fxOn ? 1 : 0);
const ambience = ctx?.createGain();
ambience?.connect(fxBus);
export const effectsOn = () => fxOn;
export function setEffects(on) {
  fxOn = on;
  write(FX_KEY, on ? '0' : '1');
  if (!on) stopCues();
  fxBus?.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, .012);
  syncRoom();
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
  if (document.hidden) { stopCues(); ctx.suspend().catch(() => {}); }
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
// Keep scheduled parts of a single effect together. A skipped line, mute or
// scene change must not leave a second ring or a delayed tick playing.
const cues = new Set();
export function stopCues() {
  for (const cue of cues) cue.stop();
}
// FX builders run synchronously and share the output of their parent effect.
let building;
function envelope(t, peak, attack, length, hold = 0) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  if (hold) g.gain.setValueAtTime(peak, t + attack + hold);
  g.gain.exponentialRampToValueAtTime(.0001, t + length);
  g.connect(building.out);
  return g;
}
function hiss(t, { type = 'bandpass', from, to = from, q = .8, peak, attack = .005, length }) {
  const n = noise(), f = filter(type, from, q);
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + length);
  n.connect(f).connect(envelope(t, peak, attack, length));
  building.sources.push(n);
  n.start(t, Math.random() * 3); n.stop(t + length + .02);
}
function tone(t, { from, to = from, type = 'sine', peak, attack = .005, length, hold }) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + length);
  o.connect(envelope(t, peak, attack, length, hold));
  building.sources.push(o);
  o.start(t); o.stop(t + length + .02);
}

/* ---------- effects ---------- */
const FX = {
  tap: (t) => { hiss(t, { from: 2600, to: 1500, q: 1.4, peak: .11, attack: .001, length: .035 }); tone(t, { from: 420, to: 260, peak: .05, length: .05 }); },
  page: (t) => { hiss(t, { from: 1800, to: 4200, peak: .15, attack: .05, length: .17 }); hiss(t + .13, { from: 3600, to: 1300, peak: .12, attack: .02, length: .16 }); },
  clue: (t) => [[0, 587.3], [.09, 880], [.2, 1174.7]].forEach(([d, f]) => { tone(t + d, { from: f, peak: .13, length: 1.1 }); tone(t + d, { from: f * 2, peak: .03, length: .5 }); }),
  solved: (t) => [[0, 293.7], [.1, 440], [.2, 587.3], [.34, 880]].forEach(([d, f]) => { tone(t + d, { from: f, type: 'triangle', peak: .13, length: 1.6 }); tone(t + d, { from: f * 2, peak: .03, length: .8 }); }),
  chapter: (t) => { tone(t, { from: 78, to: 42, peak: .21, attack: .027, length: 1.95 }); hiss(t, { type: 'lowpass', from: 420, to: 90, peak: .16, attack: .027, length: 1.55 }); },
  hold: (t) => { tone(t, { from: 196, peak: .1, attack: .03, length: .5 }); tone(t + .12, { from: 174.6, peak: .1, attack: .03, length: .7 }); },
  step(t, strength = 1, floor = 'tile') {
    const v = .91 + Math.random() * .18;
    const wood = floor === 'wood', wet = floor === 'wet';
    tone(t, { from: (wood ? 158 : 113) * v, to: wood ? 94 : 54, peak: .115 * strength, attack: .004, length: wood ? .14 : .095 });
    hiss(t, { from: 980 * v, to: 360, peak: .105 * strength, attack: .003, length: .09 });
    if (wet || floor === 'asphalt') {
      hiss(t + .018, { from: wet ? 3500 : 1800, to: 740, peak: (wet ? .14 : .08) * strength, attack: .014, length: wet ? .21 : .105 });
    }
  },
  // One short vibration for a message, a double buzz for a call.
  message(t) {
    tone(t, { from: 185, to: 162, type: 'triangle', peak: .14, attack: .025, length: .33 });
    hiss(t, { from: 700, q: 2, peak: .1, attack: .016, length: .25 });
    tone(t + .016, { from: 1140, to: 1125, peak: .047, length: .27 });
  },
  call(t) {
    for (const d of [0, .37]) {
      tone(t + d, { from: 154, to: 141, type: 'triangle', peak: .115, attack: .03, hold: .13, length: .36 });
      tone(t + d, { from: 882, to: 879, peak: .048, attack: .012, hold: .10, length: .29 });
      tone(t + d, { from: 895, to: 892, peak: .032, attack: .012, hold: .10, length: .29 });
    }
  },
  clock(t) {
    for (const d of [0, .95]) {
      hiss(t + d, { from: 3100, to: 1450, q: 1.6, peak: .2, attack: .001, length: .056 });
      tone(t + d, { from: d ? 780 : 950, to: d ? 620 : 783, peak: .079, attack: .001, length: .07 });
    }
  },
  glass(t) {
    hiss(t, { from: 1100, to: 520, peak: .09, attack: .022, length: .18 });
    tone(t + .09, { from: 1630, peak: .045, attack: .002, length: .28 });
    tone(t + .09, { from: 3267, peak: .021, attack: .002, length: .17 });
  },
  lid(t) {
    hiss(t, { from: 1450, to: 5100, peak: .17, attack: .08, length: .25 });
    hiss(t + .085, { from: 3700, to: 1750, peak: .115, attack: .032, length: .23 });
    tone(t + .16, { from: 340, to: 120, peak: .09, length: .09 });
  },
  press(t) {
    for (const d of [0, .066, .34, .46]) {
      tone(t + d, { from: 210, to: 75, peak: .14, length: .14 });
      hiss(t + d, { from: 1950, to: 450, peak: .23, length: .134 });
    }
    hiss(t + .065, { from: 330, to: 790, q: 3, peak: .23, attack: .16, length: .57 });
    FX.page(t + .42);
  },
  latch(t) {
    hiss(t, { from: 1400, to: 520, peak: .155, length: .095 });
    tone(t + .07, { from: 180, to: 65, peak: .136, length: .22 });
    hiss(t + .067, { from: 770, to: 260, peak: .15, length: .22 });
  },
  umbrella(t) {
    hiss(t, { from: 530, to: 3450, peak: .2, attack: .16, length: .5 });
    FX.latch(t + .17);
    hiss(t + .2, { from: 4400, to: 1300, peak: .1, attack: .012, length: .47 });
  },
  grill(t) {
    hiss(t, { type: 'highpass', from: 3200, to: 5400, peak: .082, attack: .095, length: 1.25 });
    for (let i = 0; i < 14; i++) {
      hiss(t + Math.random() * .58, { from: 1900 + Math.random() * 2400, peak: .105, attack: .002, length: .04 });
    }
  },
};
const notices = new Set(['clue', 'solved', 'hold', 'chapter', 'message', 'call']);
export function fx(name, ...args) {
  if (!fxOn || !running() || document.hidden || !Object.prototype.hasOwnProperty.call(FX, name)) return;
  // A chain of clues or an incoming call should have a single clear accent.
  const group = notices.has(name) ? 'notice' : name;
  for (const previous of cues) if (previous.group === group) previous.stop();
  const out = ctx.createGain(), sources = [];
  out.connect(fxBus);
  const cue = { group, out, sources, stop() {
    if (!cues.delete(cue)) return;
    const t = ctx.currentTime;
    out.gain.setTargetAtTime(0, t, .005);
    for (const source of sources) source.stop(t + .025);
  }};
  building = cue;
  try { FX[name](ctx.currentTime + .005, ...args); }
  finally { building = null; }
  cues.add(cue);
  let remaining = sources.length;
  for (const source of sources) source.onended = () => {
    if (!--remaining) { cues.delete(cue); out.disconnect(); }
  };
  return cue.stop;
}

/* ---------- room sound ---------- */
// [filter, frequency, Q, level, slow swell depth, swell speed in Hz]
const ROOMS = {
  rain: [['highpass', 2400, .4, .037, .15, .13], ['bandpass', 900, .5, .055, .2, .07], ['lowpass', 220, .5, .07, .3, .05]],
  indoorRain: [['bandpass', 1500, .5, .035, .2, .1], ['lowpass', 260, .5, .08, .3, .06]],
  river: [['bandpass', 520, .5, .075, .35, .17], ['bandpass', 1700, .8, .02, .5, .29], ['lowpass', 160, .5, .07, .3, .05]],
  night: [['bandpass', 420, .4, .035, .5, .06], ['bandpass', 4300, 14, .012, .9, 2.3]],
  // The investigators have not started the car in the underground garage.
  garage: [['bandpass', 385, .55, .022, .12, .06], ['lowpass', 220, .5, .056, .18, .08]],
  cellar: [['lowpass', 130, .8, .082, .17, .05], ['bandpass', 1250, .5, .035, .2, .11]],
  office: [['lowpass', 210, .6, .075, .15, .06], ['bandpass', 1100, .6, .006, .3, .09]],
  room: [['lowpass', 170, .6, .055, .2, .05]],
  grill: [['highpass', 3400, .5, .022, .55, .9], ['bandpass', 2300, 1, .02, .5, 1.7], ['bandpass', 480, .6, .04, .4, .23]],
};
const ROOM_OF = {
  gym: 'cellar', store: 'indoorRain', river: 'river', office: 'office', restaurant: 'grill', motel: 'night',
  car: 'garage', training: 'night', rainStation: 'rain',
};
// Scattered drops give the rain a surface. Under the gym's tin awning the
// lower metal resonances carry inside. Elsewhere only the impacts carry.
const RAIN = {
  cellar: [6, .033, 738], indoorRain: [8, .022, 1550],
  river: [18, .032, 1850], rain: [26, .04, 1640],
};
function rainDrops([density, level, pitch]) {
  const rate = 22050, seconds = 13;
  const buffer = ctx.createBuffer(1, rate * seconds, rate);
  const data = buffer.getChannelData(0);
  // Synthesize a small palette once instead of computing harmonics for
  // hundreds of individual drops on the frame that loads a new scene.
  const palette = Array.from({length: 16}, (_, k) => {
    const f = pitch * (.68 + k * .74 / 15);
    const drop = new Float32Array(rate * .105);
    for (let i = 0; i < drop.length; i++) {
      const time = i / rate, phase = time * f * 2 * Math.PI;
      const ring = .66 * Math.sin(phase) + .37 * Math.sin(phase * 2.41) + .28 * Math.sin(phase * 3.53);
      const splash = (Math.random() * 2 - 1) * Math.exp(-time * 200);
      drop[i] = ring * Math.exp(-time * (pitch < 900 ? 55 : 127)) + splash;
    }
    return drop;
  });
  for (let k = 0; k < density * seconds; k++) {
    const start = Math.floor(Math.random() * data.length);
    const drop = palette[Math.floor(Math.random() * palette.length)];
    const volume = level * (.28 + Math.random() * .72);
    for (let i = 0; i < drop.length; i++) data[(start + i) % data.length] += volume * drop[i];
  }
  const n = ctx.createBufferSource();
  n.buffer = buffer;
  n.loop = true;
  return n;
}

let roomName = null, live = null;
export function setRoom(bg) {
  const name = bg ? ROOM_OF[bg] || 'room' : null;
  if (name === roomName) return;
  roomName = name;
  syncRoom();
}
function syncRoom() {
  const next = fxOn ? roomName : null;
  if (!ctx || live?.name === next) return;
  const t = ctx.currentTime;
  if (live) {
    const old = live;
    live = null;
    const fade = fxOn && running() ? .26 : .005;
    old.out.gain.setTargetAtTime(0, t, fade);
    old.sources.forEach(s => s.stop(t + fade * 7));
    old.sources[0].onended = () => old.out.disconnect();
  }
  if (!next || !running()) return;
  const out = ctx.createGain(), sources = [];
  out.gain.value = 0;
  out.gain.setTargetAtTime(1, t, .8);
  out.connect(ambience);
  if (RAIN[roomName]) {
    const drops = rainDrops(RAIN[roomName]);
    drops.connect(out);
    drops.start(t);
    sources.push(drops);
  }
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
