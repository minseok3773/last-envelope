// The portrait, turntable and field share the same mesh and rig. Use a small
// transparent software pass to avoid reserving another WebGL context on phones.
import { localPoint } from './landscape.js';
import * as T from '../assets/vendor/three.js';
import { studio } from './fieldArt.js';
import { character, heroHeight } from './fieldActor.js';
import { fieldCPU } from './fieldCPU.js';

export function preparePortrait() {
  const button=document.querySelector('#hero-badge');
  const viewer=document.querySelector('#hero-viewer');
  if(!viewer.showModal || button.dataset.ready)return;
  const panel=viewer.querySelector('canvas'),icon=button.querySelector('canvas');
  const close=viewer.querySelector('.back'),switchMode=viewer.querySelector('.zoom');
  const scene=new T.Scene(),hero=character(studio(scene),scene);
  scene.background=new T.Color('#92bdd0');
  const camera=new T.PerspectiveCamera(30,1,.025,10);
  const renderer=fieldCPU(panel,true);
  hero.root.scale.set(1,heroHeight,1);
  let yaw=.27,full=false,drag,frame,last=0,openedAt=0;
  function paint(now) {
    // The little greeting plays once when opening the viewer, never in a case scene.
    const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const elapsed=(now-openedAt)*.001;
    const time=still?1:elapsed;
    const greeting=still||!viewer.open?0:T.MathUtils.smoothstep(elapsed,.34,.62)
      * (1-T.MathUtils.smoothstep(elapsed,.94,1.26));
    camera.position.set(0,full?1.15:1.57,full?4.2:3.05);
    camera.lookAt(0,full?.98:1.4,0);
    camera.updateMatrixWorld();
    hero.pose(0,0,time,0,0,0,0,0,0,greeting);
    hero.root.rotation.y=yaw;
    renderer.render(scene,camera);
  }
  renderer.setSize(560,560);
  paint(1000);
  const ctx=icon.getContext('2d');
  ctx.drawImage(panel,12,12,536,536,0,0,icon.width,icon.height);
  button.dataset.ready='true';
  button.hidden=false;
  function tick(now) {
    if(!viewer.open)return;
    if(!document.hidden && now-last>(drag?16:66)) {
      paint(now);last=now;
    }
    frame=requestAnimationFrame(tick);
  }
  button.onclick=()=>{
    if(viewer.open)return;
    yaw=.28;
    viewer.hidden=false;
    if(stage.inert)viewer.show();else viewer.showModal();
    openedAt=performance.now();
    paint(openedAt);cancelAnimationFrame(frame);frame=requestAnimationFrame(tick);
  };
  close.onclick=()=>viewer.close();
  switchMode.onclick=()=>{
    full=!full;
    switchMode.textContent=full?'얼굴 보기':'전신 보기';
    paint(performance.now());
  };
  viewer.onclose=()=>{
    if(viewer.open)return;
    viewer.hidden=true;
    cancelAnimationFrame(frame);drag=null;button.blur();
  };
  viewer.onclick=e=>{if(e.target===viewer)viewer.close();};
  viewer.onkeydown=e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();
      yaw+=e.key==='ArrowRight'?.23:-.23;
    }
    e.stopPropagation();
  };
  const stage=document.querySelector('#stage');
  const point=e=>localPoint(e,panel,stage.classList.contains('turned'));
  document.addEventListener('gameorientationchange',()=>{drag=null;});
  panel.onpointerdown=e=>{
    panel.setPointerCapture(e.pointerId);
    drag={...point(e),yaw,id:e.pointerId};
  };
  panel.onpointermove=e=>{
    if(drag?.id===e.pointerId)yaw=drag.yaw+(point(e).x-drag.x)*6/drag.width;
  };
  panel.onlostpointercapture=()=>{drag=null;};
}
