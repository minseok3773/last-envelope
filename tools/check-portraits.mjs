// node tools/check-portraits.mjs
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { CHARACTERS, dialoguePhoto, preloadCast } from '../src/characters.js';
import { STORY } from '../src/story.js';

const root = new URL('../', import.meta.url);
const dir = 'assets/portraits/hd/';
const { files } = JSON.parse(readFileSync(new URL('precache.json', root)));
const pictures = new Set(readdirSync(new URL(dir, root)).filter(f => f.endsWith('.webp')).map(f => dir + f));
const cast = Object.entries(CHARACTERS).filter(([key, ch]) => key !== '서윤주' && ch.photo);
assert.equal(cast.length, 15);
assert.deepEqual(CHARACTERS.윤주.expressions, CHARACTERS.서윤주.expressions);
assert.equal(CHARACTERS.윤주.photo, CHARACTERS.서윤주.photo);
const all = cast.flatMap(([, ch]) => [ch.photo, ...Object.values(ch.expressions ?? {})]);
assert.equal(new Set(all).size, all.length, 'Different speakers or expressions share a portrait');
assert.deepEqual(new Set(all), pictures);

const hashes = new Set();
for (const path of pictures) {
  const img = readFileSync(new URL(path, root));
  const fingerprint = createHash('sha1').update(img).digest('hex').slice(0, 10);
  assert.equal(files[path], fingerprint, 'Run tools/build-offline.cjs for ' + path);
  hashes.add(fingerprint);
  assert.equal(img.toString('ascii', 8, 16), 'WEBPVP8X', path);
  assert.ok(img[20] & 16, 'Missing transparency in ' + path);
  const width = 1 + img.readUIntLE(24, 3), height = 1 + img.readUIntLE(27, 3);
  assert.ok(width >= 418 && height >= 534, 'Too small for the dialogue panel: ' + path);
}
assert.equal(hashes.size, pictures.size, 'Duplicate image data');

const used = new Set(), loaded = new Set();
globalThis.Image = class { set src(url) { loaded.add(url); } };
let lines = 0;
function checkLine(value) {
  if (!value || typeof value !== 'object') return;
  if (Array.isArray(value) && typeof value[0] === 'string' && Object.hasOwn(CHARACTERS, value[0])) {
    const [speaker, , expression] = value;
    const ch = CHARACTERS[speaker];
    if (expression) assert.ok(ch.expressions?.[expression], speaker + ' / ' + expression);
    const url = dialoguePhoto(ch, expression);
    if (url) {
      assert.ok(loaded.has(url), 'Not preloaded for this scene: ' + url);
      used.add(url);
      lines++;
    }
    return;
  }
  Object.values(value).forEach(checkLine);
}
for (const scene of Object.values(STORY.scenes)) {
  loaded.clear();
  preloadCast(scene);
  checkLine(scene);
}
assert.deepEqual(used, pictures);
console.log('Verified', cast.length, 'speakers,', pictures.size, 'portraits and', lines, 'dialogue lines.');
