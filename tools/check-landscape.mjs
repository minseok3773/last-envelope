// node tools/check-landscape.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { landscapeLayout, localPoint } from '../src/landscape.js';

const manifest=JSON.parse(readFileSync(new URL('../manifest.webmanifest',import.meta.url)));
assert.equal(manifest.orientation,'landscape');
const near=(actual,expected,epsilon=1e-6)=>assert.ok(Math.abs(actual-expected)<epsilon,`${actual} != ${expected}`);

// Use dimensions after subtracting the browser bars and safe edges.
for(const [w,h] of [[568,320],[667,375],[844,390],[750,369],[915,412],[780,305],[1024,768],[1366,1024]]) {
  const wide=landscapeLayout(w,h,true);
  const locked=landscapeLayout(h,w,true);
  assert.equal(wide.turned,false);
  assert.deepEqual(locked,{...wide,turned:true});
  near(wide.fieldWidth*wide.scale,w,.6);
  near(wide.fieldHeight*wide.scale,h,.6);
  assert.ok(wide.fieldWidth>=1600 && wide.fieldHeight>=900);
  // A touch in the same logical position should hit the same point with
  // either screen orientation, even during a drag outside the joystick.
  for(const [width,height] of [[w,h],[218*wide.scale,218*wide.scale],[237*wide.scale,179*wide.scale]]) {
    for(const [u,v] of [[0,0],[1,1],[.5,.5],[.13,.76],[-.3,.5],[.5,1.2]]) {
      const x=width*u,y=height*v;
      const rect=(a,b)=>({getBoundingClientRect:()=>({left:27,top:63,width:a,height:b})});
      const flat=localPoint({clientX:27+x,clientY:63+y},rect(width,height),false);
      const rotated=localPoint({clientX:27+height-y,clientY:63+x},rect(height,width),true);
      for(const k of ['x','y','width','height'])near(flat[k],rotated[k]);
      near(rotated.x/rotated.width,u);
      near(rotated.y/rotated.height,v);
    }
  }
}
// A narrow desktop window keeps upright text and a landscape game frame.
const desk=landscapeLayout(680,900,false);
assert.equal(desk.turned,false);
near(desk.fieldWidth/desk.fieldHeight,16/9);
console.log('Landscape, orientation fallback and touch coordinates OK');
