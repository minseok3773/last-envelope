// node tools/check-sound.mjs — exercise the actual cue scheduling without speakers or network access.
import assert from 'node:assert/strict';
import { STORY } from '../src/story.js';
import { VOICES } from '../src/voices.js';

const sources = [];
function node() {
  const param = () => ({
    value: 1, setValueAtTime() {}, setTargetAtTime() {},
    linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {},
  });
  return {
    gain: param(), frequency: param(), Q: param(),
    connect(dest) { return dest; }, disconnect() {},
    start(t) { this.startAt = t; sources.push(this); },
    stop(t) { this.stopAt = t; },
  };
}
class Context extends EventTarget {
  currentTime = 0;
  sampleRate = 22050;
  state = 'running';
  createGain = node;
  createBiquadFilter = node;
  createOscillator = node;
  createBufferSource = node;
  createMediaElementSource = node;
  createBuffer(channels, size) { return {getChannelData: () => new Float32Array(size)}; }
  async suspend() { this.state = 'suspended'; }
  async resume() { this.state = 'running'; }
}
const panel = {hidden: true};
globalThis.document = Object.assign(new EventTarget(), {
  hidden: false, querySelector: () => ({}), querySelectorAll: () => [panel],
});
globalThis.window = {AudioContext: Context};
globalThis.addEventListener = () => {};
let player;
globalThis.Audio = class {
  constructor() { player = this; }
  currentTime = 0;
  async play() { this.paused = false; }
  pause() { this.paused = true; }
};
const {fx, setEffects, setRoom, stopCues} = await import('../src/sound.js');
const {hush, speak, voiceId} = await import('../src/voice.js');
const {watch} = await import('../src/watch.js');

const cues = [], letters = [];
function scan(value) {
  if (!value || typeof value !== 'object') return;
  if (value.sfx) {
    assert.ok(value.text?.length);
    cues.push(value.sfx);
  }
  if (value.cls === 'letter') letters.push(value);
  Object.values(value).forEach(scan);
}
scan(STORY.scenes);
assert.equal(cues.length, 22);
assert.equal(letters.length, 5);
for (const key of new Set([...cues, 'chapter', 'solved', 'hold', 'tap', 'clue'])) {
  const before = sources.length;
  const stop = fx(key);
  assert.ok(sources.length > before, key);
  stop();
  assert.ok(sources.slice(before).every(s => s.stopAt < .03), key + ' cannot be skipped');
}
for (const floor of ['tile','wood','wet','asphalt']) {
  const before = sources.length;
  fx('step', 1, floor);
  const foot = sources.slice(before);
  assert.equal(foot.length, floor === 'wet' || floor === 'asphalt' ? 3 : 2);
}
for (const [bg, room] of Object.entries({
  gym:'cellar', store:'indoorRain', car:'garage', office:'office', restaurant:'grill',
  rainStation:'rain', river:'river', home:'room',
})) {
  setRoom(bg);
  assert.equal(window.__sound().room, room);
}
fx('clock');
const tick = sources.at(-1);
assert.ok(tick.startAt > .9);
stopCues();
assert.ok(tick.stopAt < tick.startAt);
fx('call');
const ring = sources.at(-1);
setEffects(false);
assert.ok(ring.stopAt < ring.startAt);
assert.equal(window.__sound().room, undefined);
assert.equal(fx('call'), undefined);
setRoom('gym');
setEffects(true);
assert.equal(window.__sound().room, 'cellar');

// Trigger the same check that the voice player runs on its 50 ms interval.
const check = () => document.dispatchEvent(new Event('visibilitychange'));
const opening = STORY.scenes.ch1_gym.onEnter.filter(Array.isArray);
for (const line of opening) assert.ok(VOICES.includes(voiceId(...line)));
for (watch.active of [false, true]) {
  const first = speak(...opening[0]);
  player.currentTime = .7;
  panel.hidden = false; check();
  assert.equal(player.paused, true);
  panel.hidden = true; check();
  assert.equal(player.paused, false);
  assert.equal(player.currentTime, .7);
  const second = speak(...opening[1]);
  await first;
  assert.equal(player.paused, false);
  watch.paused = true; check();
  assert.equal(player.paused, true);
  watch.paused = false; check();
  assert.equal(player.paused, false);
  hush();
  await second;
  assert.equal(player.paused, true);
}
console.log('Scene effects, letters, steps, ambience, mute, skip and dialogue pause/resume OK');
