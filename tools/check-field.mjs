// Run with Node 22+ from the repo root: node tools/check-field.mjs
// Verify walkability using the actual scene builders. No browser or GPU is required.
import assert from 'node:assert/strict';
import { STORY } from '../src/story.js';
import { character, stepLength } from '../src/fieldActor.js';
import { move, locomotion, angleDiff } from '../src/fieldMotion.js';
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
for (const run of Array.from({length:11},(_,i)=>i/10)) {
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
      // The ankle rises at toe-off. Test the actual points contacting the floor.
      const soleY = Math.min(...[-.092,.185].map(z =>
        sole.set(0,-.088,z).applyMatrix4(leg.foot.matrixWorld).y));
      assert.ok(soleY >= -.002,'heel or toe below ground');
      if (cycle < .56 - .24 * run) assert.ok(soleY < .002, 'heel and toe floating in stance');
    }
  }
  assert.ok(highest > .1, 'foot must clear the ground during swing');
}
rigArt.dispose();

for(const fps of [12,30,60,120]) {
  const m=locomotion(0), p={x:0,z:0}, nav={free:()=>true};
  const advance=(input,frames)=>{
    for(let i=0;i<frames;i++)move(m,p,nav,[],input,1/fps);
  };
  advance({speed:1.62,angle:0},fps);
  assert.ok(Math.abs(p.z-1.47)<.02,'frame rate changed walk distance');
  const z=p.z;
  advance({speed:4.03,angle:Math.PI},Math.floor(fps*.175));
  assert.ok(Math.abs(z-p.z)<.01,'slid backwards before pivot');
  advance({speed:4.03,angle:Math.PI},fps);
  assert.ok(Math.abs(angleDiff(Math.PI,m.heading))<.001);
  assert.ok(m.run>.97 && p.z<z-2,'sprint');
  const end=p.z;
  advance({speed:0},fps);
  assert.ok(m.speed===0 && m.stride===0 && end-p.z<.56,'braking');
}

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
      const path=route(from,goal,1.42),m=locomotion(Math.PI),walk={...from};
      let n=0;
      while(path.length && ++n<500) {
        move(m,walk,field.nav,path,{speed:0},1/24);
        assert.ok(free(walk.x,walk.z),context+' moving through furniture');
      }
      assert.ok(!path.length && distance(walk,goal)<=reach,context+' did not arrive');
      routes++;
    }
  }
  scenes++;
  points += goals.length;
  field.dispose();
}
console.log('Walkability OK', { scenes, points, routes });
