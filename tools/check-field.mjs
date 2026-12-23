// Run with Node 22+ from the repo root: node tools/check-field.mjs
// Verify walkability using the actual scene builders. No browser or GPU is required.
import assert from 'node:assert/strict';
import { STORY } from '../src/story.js';
import { character, stepLength } from '../src/fieldActor.js';
import { studio } from '../src/fieldArt.js';
import * as T from '../assets/vendor/three.js';
import { buildField } from '../src/fieldSets.js';
import { start, spot, distance, reach } from '../src/fieldMap.js';

// Skip painting the artwork. The geometry and collisions still run normally.
const noop = () => {};
const ctx = {
  save: noop, restore: noop, translate: noop, scale: noop, transform: noop, fill: noop,
  arc: noop, rotate: noop, drawImage: noop, clearRect: noop, createLinearGradient: () => ({ addColorStop: noop }),
  fillRect: noop, fillText: noop, strokeRect: noop, beginPath: noop, closePath: noop,
  moveTo: noop, bezierCurveTo: noop, lineTo: noop, stroke: noop,
  createRadialGradient: () => ({ addColorStop: noop }),
};
globalThis.document = {
  createElement(tag) {
    assert.equal(tag, 'canvas');
    return { getContext: () => ctx };
  },
};

// Check the animated rig, including planted-foot height, during a full stride.
const rigScene = new T.Scene();
const rigArt = studio(rigScene);
const actor = character(rigArt, rigScene);
const sole = new T.Vector3();
assert.ok(stepLength(1) > stepLength(0));
for (const run of [0, .5, 1]) {
  let highest = 0;
  for (let frame = 0; frame < 120; frame++) {
    const phase = 2 * Math.PI * frame / 120;
    actor.pose(phase, 1, frame / 60, run, 0, 0, 0);
    actor.root.updateMatrixWorld(true);
    for (const leg of actor.limbs) {
      const centre = sole.set(0, -.088, 0).applyMatrix4(leg.foot.matrixWorld).y;
      assert.ok(Number.isFinite(centre) && centre >= -.01, 'foot below ground');
      highest = Math.max(highest, centre);
      const cycle = (frame / 120 + (leg.d === 1 ? 0 : .5)) % 1;
      if (cycle < .56 - .24 * run) assert.ok(centre < .04, 'foot floating in stance');
    }
  }
  assert.ok(highest > .1, 'foot must clear the ground during swing');
}
rigArt.dispose();

let scenes = 0, points = 0, routes = 0;
for (const [id, scene] of Object.entries(STORY.scenes)) {
  if (!scene.hotspots?.length) continue;
  const field = buildField(scene);
  field.update(start, Math.PI, .6, .9, 0, .5, .3, 0, 0);
  field.update(start, 0, 0, 0, 1, 0, 0, 1, 0);
  field.scene.traverse(o => assert.ok(o.matrixWorld.elements.every(Number.isFinite), id));
  const { free, route } = field.nav;
  assert.ok(free(start.x, start.z), id + ' spawn is blocked');
  const goals = scene.hotspots.map(h => ({ ...spot(scene, h.id), id: h.id }));
  const origins = [start, ...goals.map(g => route(start, g, 1.42).at(-1) || start)];
  for (const from of origins) {
    for (const goal of goals) {
      const context = id + ' > ' + goal.id;
      let p = from;
      for (const q of route(from, goal, 1.42)) {
        const samples = Math.ceil(distance(p, q) * 100);
        for (let i = 1; i <= samples; i++) {
          const t = i / samples;
          assert.ok(free(p.x + (q.x-p.x)*t, p.z + (q.z-p.z)*t), context + ' crosses an obstacle');
        }
        p = q;
      }
      assert.ok(distance(p, goal) <= reach, context + ' is unreachable');
      routes++;
    }
  }
  scenes++;
  points += goals.length;
  field.dispose();
}
console.log('Walkability OK', { scenes, points, routes });
