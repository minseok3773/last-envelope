// Run with Node 22+ from the repo root: node tools/check-field.mjs
// Verify walkability using the actual scene builders. No browser or GPU is required.
import assert from 'node:assert/strict';
import { STORY } from '../src/story.js';
import { buildField } from '../src/fieldSets.js';
import { start, spot, distance, reach } from '../src/fieldMap.js';

// Skip painting the artwork. The geometry and collisions still run normally.
const noop = () => {};
const ctx = {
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

let scenes = 0, points = 0, routes = 0;
for (const [id, scene] of Object.entries(STORY.scenes)) {
  if (!scene.hotspots?.length) continue;
  const field = buildField(scene);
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
