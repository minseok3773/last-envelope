import { project } from './camera.js';
import { blocked, watch } from './watch.js';

const canvas = document.getElementById('rain');
const ctx = canvas.getContext('2d');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const rand = (min,max) => min + Math.random() * (max-min);
let frame;

// Each rain layer is at a different distance. The same physical drop
// covers fewer pixels per second as it recedes from the lens.
function shower(station, windowOnly) {
  const groups = [[10,170,.15,.7], [5,95,.18,1], [2.8,35,.18,1.5]].map(([d,n,alpha,width]) => ({
    d, alpha, width,
    drops:Array.from({length:n}, () => ({
      x:rand(0,1800), y:rand(-100,920), v:rand(5.5,7.5)*1180/d,
    })),
  }));
  // Behind the convenience store counter, only the glass is exposed.
  return dt => {
    ctx.save();
    if (windowOnly) {
      ctx.beginPath();
      for (const [x,y] of [[0,0],[975,0],[975,439],[0,660]]) {
        const [u,v]=project(x,y,4);
        ctx.lineTo(u,v);
      }
      ctx.clip();
    }
    for (const {d,alpha,width,drops} of groups) {
      const [x,y,s] = project(0,0,d);
      ctx.setTransform(s,0,0,s,x,y);
      ctx.strokeStyle = 'rgba(192,224,250,'+alpha+')';
      ctx.lineWidth=width;
      ctx.beginPath();
      for (const drop of drops) {
        drop.y += drop.v*dt;
        drop.x -= drop.v*.135*dt;
        if (drop.y>925) { drop.y=rand(-110,0); drop.x=rand(0,1780); }
        const l = drop.v*.015;
        if (station && d>3 && drop.x>300 && drop.x<800 && drop.y>240 && drop.y<700) continue;
        ctx.moveTo(drop.x,drop.y);
        ctx.lineTo(drop.x-.135*l,drop.y+l);
      }
      ctx.stroke();
    }
    ctx.restore();
  };
}

// Small illuminated particles at different distances in the light cones.
// Keep these near the lamps so the characters and evidence stay readable.
function lightDust(office) {
  const [u,v,z] = office ? [1455,430,2.35] : [706,492,3.28];
  const particles = Array.from({length:60}, () => ({
    x:rand(-235,215), y:rand(-150,170), d:rand(.65*z,1.09*z),
    phase:rand(0,6.28), speed:rand(4,13), size:rand(.5,1.6),
  }));
  return dt => {
    ctx.fillStyle='#ffe3b2';
    for (const p of particles) {
      p.y -= dt*p.speed;
      if (p.y < -150) { p.y=170; p.x=rand(-235,215); }
      p.phase+=dt*.76;
      const x = p.x+Math.sin(p.phase)*8;
      const light = 1-(x/236)**2-(p.y/173)**2;
      if (light<=0) continue;
      const [sx,sy,s]=project(u+x,v+p.y,p.d);
      ctx.globalAlpha=light*(.25+.15*Math.sin(p.phase));
      ctx.beginPath();
      ctx.arc(sx,sy,p.size*s*z/p.d,0,2*Math.PI);
      ctx.fill();
    }
    ctx.globalAlpha=1;
  };
}

export function atmosphere(scene) {
  cancelAnimationFrame(frame);
  ctx.clearRect(0,0,1600,900);
  if (reduced.matches) return;
  const {bg,rain,bgOpts}=scene;
  const wet = rain || bg==='river';
  const lit = bg==='gym' || (bg==='office' && bgOpts?.night);
  if (!wet && !lit) return;
  const render = wet ? shower(bg==='rainStation', bg==='store') : lightDust(bg==='office');
  canvas.dataset.scene=bg;
  let then=performance.now();
  function tick(now) {
    const elapsed=now-then;
    if (blocked()) then=now;
    else if (elapsed>=(wet ? 16 : 40)) {
      then=now;
      ctx.clearRect(0,0,1600,900);
      render(Math.min(80,elapsed)*.001*(scene.title ? 1 : watch.speed));
    }
    frame=requestAnimationFrame(tick);
  }
  frame=requestAnimationFrame(tick);
}
