// Run with Node 22+ from the repo root: node tools/check-field.mjs
// Verify walkability using the actual scene builders. No browser or GPU is required.
import { cameraRig, advanceCamera, dragCamera, zoomCamera, resetCamera, frameCamera, lens, basePitch } from '../src/fieldCamera.js';
import assert from 'node:assert/strict';
import { STORY } from '../src/story.js';
import { character, stepLength, actorScale, heroHeight } from '../src/fieldActor.js';
import { move, locomotion, manualMotion, angleDiff } from '../src/fieldMotion.js';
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
  assert.ok(highest > .1*actorScale*heroHeight, 'foot must clear the ground during swing');
}
// Project the actual vertices, including shoes and hair, into the starting
// shot. The previous detective measured 127.67 px at 1088 x 612.
actor.root.position.set(0,.003,3.1);
actor.root.rotation.y=Math.PI;
const camera=new T.PerspectiveCamera(lens,16/9,.09,52);
frameCamera(camera,cameraRig(start));
function projectedHeight(study) {
  actor.pose(Math.PI*.5,0,1,0,0,study);
  actor.root.updateMatrixWorld(true);
  let top=-Infinity,bottom=Infinity;
  actor.root.traverse(o=>{
    if(!o.isMesh)return;
    const pos=o.geometry.attributes.position;
    for(let i=0;i<pos.count;i++) {
      sole.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld).project(camera);
      top=Math.max(top,sole.y);bottom=Math.min(bottom,sole.y);
    }
  });
  return 306*(top-bottom);
}
const standing=projectedHeight(0),kneeling=projectedHeight(1);
console.log('Projected height (px)', {standing,kneeling});
assert.ok(Math.abs(standing/127.67-.88)<.026,'detective screen height');
assert.ok(kneeling<standing,'inspect low objects');
const lowHead=actor.head.getWorldPosition(sole).y;
actor.pose();actor.root.updateMatrixWorld(true);
assert.ok(actor.head.getWorldPosition(sole).y-lowHead>.418*actorScale*heroHeight,'head drops toward the clue');
rigArt.dispose();

// Exercise a diagonal drag near both walls. The movement basis must follow
// the actual camera heading, and reset must settle without a sudden cut.
for(const x of [-7,-3,0,3,7])for(const direction of [-1,1]) {
  const pos={x,z:2.7},cam=cameraRig(pos),m=locomotion(0);
  dragCamera(cam,cam,direction*.68,-.46);
  for(let i=0;i<90;i++) {
    advanceCamera(cam,pos,m,[],1/60,false);
    frameCamera(camera,cam);
    assert.ok(Math.abs(camera.position.x)<=7.271,'camera crossed a wall');
    const actual=camera.getWorldDirection(sole);
    assert.ok(Math.abs(angleDiff(Math.atan2(-actual.x,-actual.z),cam.bearing))<1e-6);
    const screen=sole.set(x,.51,2.7).project(camera);
    assert.ok(Math.abs(screen.x)<.62 && Math.abs(screen.y)<.7,'lost the player');
  }
  assert.ok(cam.pitch>basePitch+.2);
  resetCamera(cam);
  for(let i=0;i<36;i++)advanceCamera(cam,pos,m,[],1/30,false);
  assert.equal(cam.pitch,basePitch);
  assert.equal(cam.yaw,0);
}

// Swipe twice through the wrap seam in each direction, at both zoom stops,
// including all corners. The player's feet and head must stay inside the lens.
for(const x of [-7.05,0,7.05])for(const z of [-5,3.1,5])for(const dir of [-1,1]) {
  const pos={x,z},cam=cameraRig(pos);
  zoomCamera(cam,dir===1?.1:2);
  assert.equal(cam.goal.zoom,dir===1?.57:1.36);
  const delta=dir*Math.PI/60;
  for(let i=0;i<247;i++) {
    const previous=cam.bearing;
    dragCamera(cam,cam.goal,-dir/120,Math.cos(i*Math.PI/60)*.035);
    advanceCamera(cam,pos,null,[],1/60,true);
    frameCamera(camera,cam);
    assert.ok(Math.abs(angleDiff(cam.bearing,previous)-delta)<1e-6,'rotation interrupted');
    assert.ok(Math.abs(camera.position.x)<=7.251 && camera.position.z>=-5.221 && camera.position.z<=10.181);
    for(const y of [0,.65,1.13]) {
      const projected=sole.set(x,y,z).project(camera);
      assert.ok(Math.abs(projected.x)<1 && Math.abs(projected.y)<1 && Math.abs(projected.z)<1,'camera clipped the player');
    }
  }
  assert.ok(Math.abs(cam.yaw)>4*Math.PI);
  const before=cam.bearing;
  resetCamera(cam);
  assert.ok(Math.abs(before-cam.yaw)<1e-6 && Math.abs(cam.yaw)<Math.PI,'long-way reset');
}
console.log('Continuous orbit and zoom OK');

for(const fps of [12,30,60,120]) {
  const m=locomotion(0), p={x:0,z:0}, nav={free:()=>true};
  const advance=(input,frames)=>{
    for(let i=0;i<frames;i++)move(m,p,nav,[],input,1/fps);
  };
  // Check real travel after acceleration, including partial joystick input.
  // The previous version walked at 1.47, sprinted at 2.37 and routed at 1.87.
  for(const [sprint,previous] of [[false,1.47],[true,2.37]]) {
    for(const pressure of [.31,.65,1]) {
      const state=locomotion(0),pos={x:0,z:0};
      const input=manualMotion(pressure,0,sprint);
      const expected=2*previous*pressure;
      for(let i=0;i<fps;i++)move(state,pos,nav,[],input,1/fps);
      const startZ=pos.z;
      let radians=0;
      for(let i=0;i<fps;i++) {
        const prev=state.phase;
        move(state,pos,nav,[],input,1/fps);
        radians+=angleDiff(state.phase,prev);
      }
      assert.ok(Math.abs(pos.z-startZ-expected)<1e-6,'manual movement speed');
      assert.ok(radians>0,'moving without stepping');
      if(pressure===1) {
        const stride=Math.PI*expected/(actorScale*stepLength(state.run));
        assert.ok(Math.abs(radians-stride)<1e-5,'foot phase lost distance');
      }
    }
  }
  const auto=locomotion(0),dest={x:0,z:9},walk={x:0,z:0},path=[dest];
  for(let i=0;i<fps;i++)move(auto,walk,nav,path,{speed:0},1/fps);
  const atOne=walk.z;
  for(let i=0;i<fps;i++)move(auto,walk,nav,path,{speed:0},1/fps);
  assert.ok(Math.abs(walk.z-atOne-2*1.87)<1e-6,'route speed');
  for(let i=0;i<fps;i++)move(auto,walk,nav,path,{speed:0},1/fps);
  assert.deepEqual(walk,dest);
  assert.equal(auto.speed,0);
  advance(manualMotion(1,0),fps);
  assert.ok(Math.abs(p.z-2.837)<.01,'frame rate changed walk distance');
  const z=p.z;
  advance(manualMotion(1,Math.PI,true),Math.floor(fps*.0875));
  assert.ok(Math.abs(z-p.z)<.01,'slid backwards before pivot');
  advance(manualMotion(1,Math.PI,true),fps);
  assert.ok(Math.abs(angleDiff(Math.PI,m.heading))<.001);
  assert.ok(m.run>.97 && p.z<z-3.85,'sprint');
  const end=p.z;
  advance({speed:0},fps);
  assert.ok(m.speed===0 && m.stride===0 && end-p.z<.25,'braking');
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
  const origins = [start, ...goals.map(g => route(start, g, 1.13).at(-1) || start)];
  for (const from of origins) {
    for (const goal of goals) {
      const context = id + ' > ' + goal.id;
      let p = from;
      for (const q of route(from, goal, 1.13)) {
        const samples = Math.ceil(distance(p, q) * 100);
        for (let i = 1; i <= samples; i++) {
          const t = i / samples;
          assert.ok(free(p.x + (q.x-p.x)*t, p.z + (q.z-p.z)*t), context + ' crosses an obstacle');
        }
        p = q;
      }
      assert.ok(distance(p, goal) <= reach, context + ' is unreachable');
      assert.ok(!field.nav.hidden(p, goal), context + ' ends behind the object, out of sight');
      const path=route(from,goal,1.13),m=locomotion(Math.PI),walk={...from};
      let n=0;
      while(path.length && ++n<600) {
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
