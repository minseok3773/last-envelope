import { cameraRig, advanceCamera, frameCamera, resetCamera, dragCamera, lens, basePitch } from './fieldCamera.js';
import { preparePortrait } from './fieldPortrait.js';
import * as T from '../assets/vendor/three.js';
import { fieldCPU } from './fieldCPU.js';
import { angleDiff, locomotion, move } from './fieldMotion.js';
import { buildField } from './fieldSets.js';
import { spot, reach, distance, start } from './fieldMap.js';
import { blocked } from './watch.js';

const $=s=>document.querySelector(s);
const stage=$('#stage'), area=$('#field'), surface=$('#world'), markers=$('#field-pins');
const view=$('#field-view'), list=$('#field-list');
const action=$('#field-action'), stick=$('#stick'), radar=$('#radar').getContext('2d');
const camera=new T.PerspectiveCamera(lens,16/9,.09,52);
const ray=new T.Raycaster(), floor=new T.Plane(new T.Vector3(0,1,0),0);
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const keys=new Set();
const clamp=T.MathUtils.clamp;
let frameCost=34, movingWidth, fullWidth, viewHeight=900, economy=false;
let focus, motion, inspection, tracking=false, recovering, lastDraw=0, idleInterval=64;
function resizeView() {
  if (!active || !view.clientHeight) return;
  viewHeight=view.clientHeight;
  camera.aspect=1600/viewHeight;
  camera.updateProjectionMatrix();
  dirty=true;
}
if (window.ResizeObserver) new ResizeObserver(resizeView).observe(view);
else addEventListener('resize',()=>requestAnimationFrame(resizeView));
let renderer, world, room, spots, frame, current, active=false, disabled=false;
let player, facing, travel, target, then, dirty;
document.addEventListener('fieldmaterialready',()=>{dirty=true;});
let pointer, analog, stickId, intro=[], introTime=0;
let savePosition, onFallback, inputTimer;
const running=()=>active && !inspection && !blocked();
const vec=new T.Vector3();
const look=(from,to)=>Math.atan2(to.x-from.x,to.z-from.z);
function stopInput() {
  keys.clear(); if(motion)motion.speed=0; analog=null; pointer=null; stickId=null;
  stick.firstElementChild.style.transform='';
}
function cancelTravel() {
  travel=[]; target=null; $('#walk-destination').hidden=true;
  for(const p of spots||[])p.button.classList.remove('enroute');
}
function closeField() {
  const wasActive=active;
  clearTimeout(inputTimer);inputTimer=null;
  active=false;inspection=null;cancelAnimationFrame(frame);stopInput();cancelTravel();
  area.hidden=true;stage.classList.remove('roaming');
  if(wasActive&&player)savePosition?.({...player,facing});
}
export function leaveField() {
  closeField();
  still.remove(); recovering=null;
  world?.dispose();world=null;room=null;player=null;
}
function fallback(error) {
  console.warn('Field renderer unavailable',error);
  disabled=true; leaveField(); onFallback?.();
}

function drawMap() {
  const c=radar;
  c.clearRect(0,0,244,184);
  c.save();c.translate(122,92);
  c.strokeStyle='#81959e';c.strokeRect(-113,-83,226,166);
  c.fillStyle='#506372';
  for(const [x,z,w,d] of world.blocks)c.fillRect(15*(x-w/2),15*(z-d/2),w*15,d*15);
  for(const p of spots) {
    c.fillStyle=p.done?'#88a0a5':p===target?'#fff5cb':'#ffba54';
    c.beginPath();c.arc(15*p.x,15*p.z,5,0,2*Math.PI);c.fill();
  }
  c.translate(15*player.x,15*player.z);c.rotate(-facing);
  c.beginPath();c.moveTo(0,11);c.lineTo(7,-7);c.lineTo(0,-4);c.lineTo(-7,-7);c.closePath();
  c.strokeStyle='#0a1622';c.lineWidth=3;c.stroke();c.fillStyle='#69f9eb';c.fill();c.restore();
}
// Reserve the projected silhouette, even while the camera is orbiting or zoomed.
const silhouette={};
function locateActor() {
  vec.set(player.x,1.145,player.z).project(camera);
  silhouette.x=800*(1+vec.x);
  silhouette.top=viewHeight*.5*(1-vec.y);
  vec.set(player.x,0,player.z).project(camera);
  silhouette.bottom=viewHeight*.5*(1-vec.y);
  silhouette.radius=clamp((silhouette.bottom-silhouette.top)*.21,60,155);
}
function project(point,btn) {
  vec.set(point.x,point.y||.04,point.z).project(camera);
  const x=800*(1+vec.x), y=viewHeight/2*(1-vec.y);
  const upright=stage.classList.contains('upright');
  const margin=upright?90:130;
  const outside=vec.z>1 || y>viewHeight-margin || x<74 || x>1526 || y<margin;
  if(btn.id==='walk-destination') {
    btn.hidden=outside;
    if(outside)return;
  }
  btn.classList.toggle('offscreen',outside);
  let xx=clamp(x,90,1510);
  const min=upright?90:xx<332?245:xx>870?180:149;
  const max=upright?viewHeight-90:xx<295||xx>1290?626:711;
  const yy=clamp(y,min,max);
  let alignment=0;
  if(point.button && yy>silhouette.top-(upright?61:22) && yy<silhouette.bottom+70) {
    const dx=xx-silhouette.x;
    // Keep a little hysteresis as the marker crosses the actor's centreline.
    if(!point.side || Math.abs(dx)>30)point.side=dx<0?-1:1;
    const clearance=silhouette.radius+(upright?57:32);
    if(Math.abs(dx)<clearance) {
      xx=clamp(silhouette.x+point.side*clearance,90,1510);
    }
    if(!upright && Math.abs(dx)<clearance+143)alignment=point.side;
  }
  btn.style.left=xx+'px';
  btn.style.top=yy+'px';
  btn.classList.toggle('left-edge',xx<225 || (alignment===1 && xx<1280));
  btn.classList.toggle('right-edge',xx>1375 || (alignment===-1 && xx>320));
}
// Hold the same shot beneath dialogue. The photograph-based viewing mode
// stays independent and the original scene is only released on a room change.
const still=document.createElement('canvas');
still.id='field-still';
still.setAttribute('aria-hidden','true');
function draw() {
  const {phase,stride,run,lean,pivot,pivotPhase}=motion;
  const now=performance.now();
  lastDraw=now;
  const study=inspection?T.MathUtils.smoothstep(inspection.elapsed,.082,.865):
    recovering?1-T.MathUtils.smoothstep(recovering.elapsed,0,.73):0;
  const point=(inspection||recovering)?.point;
  const low=point?.y<1.23;
  frameCamera(camera,focus,reduce.matches?0:study,point);
  world.update(player,facing,phase,stride,reduce.matches?0:now*.001,run,lean,
    low?study:0,low?0:study*(1.55-(point?.y??1.55))*.38,pivot,pivotPhase,camera.position);
  // Preserve the pixel budget as the phone changes shape.
  const moving=inspection ? inspection.elapsed<.865 :
    tracking || stride>0 || pivot>0 || travel.length || recovering;
  const base=moving ? movingWidth : fullWidth;
  const width = Math.round(base * Math.min(1,Math.sqrt(900/viewHeight)));
  const height = Math.round(width / camera.aspect);
  if(surface.width!==width || surface.height!==height)renderer.setSize(width,height,false);
  renderer.render(world.scene,camera);
  if(economy && moving && surface.dataset.renderer==='cpu') {
    // Hysteresis avoids resizing the surface repeatedly during a single step.
    frameCost=.84*frameCost+.16*Math.min(140,performance.now()-now);
    if(frameCost>54) movingWidth=640;
    else if(frameCost<25) movingWidth=800;
  }
  if(economy && !moving) {
    // Software WebGL can queue frames faster than it can present them.
    idleInterval=surface.dataset.renderer==='webgl'?Infinity:clamp((performance.now()-now)*7,220,1100);
  }
  locateActor();
  current=null;
  for(const p of spots) {
    project(p,p.button);
    const r=distance(p,player);
    if(r<=reach && (!current || r<distance(current,player)))current=p;
    const distanceLabel=r.toFixed(1)+' m';
    if(distanceLabel!==p.label.textContent)p.label.textContent=distanceLabel;
  }
  for(const p of spots)p.button.classList.toggle('close',p===current);
  action.hidden=!current || !!travel.length || !!inspection;
  const p=current||target;
  const hint=p ? p.h.label : '';
  if(action.lastElementChild.textContent!==hint)action.lastElementChild.textContent=hint;
  if(travel.length)project(travel.at(-1),$('#walk-destination'));
  reset.hidden=!!inspection || (Math.abs(focus.goal.yaw)+Math.abs(focus.goal.pitch-basePitch)+Math.abs(focus.goal.zoom-1)<.001);
  drawMap();dirty=false;
}
function go(to,point=null) {
  if(!running())return;
  cancelTravel();
  if(point && distance(player,point)<=reach) { investigate(point);return; }
  travel=world.nav.route(player,to,point?1.13:0);
  wakeInput();
  target=point;
  point?.button.classList.add('enroute');
  $('#walk-destination').hidden=!travel.length;
  dirty=true;
}
function investigate(p) {
  if(!p || !running() || distance(player,p)>reach)return;
  cancelTravel();
  stopInput();
  motion.aim=look(player,p);
  recovering=null;
  if(reduce.matches) return finishInspection(p);
  // Keep the same side of the subject throughout the move and its return.
  const side=Math.sin(focus.bearing)*(p.z-player.z)-Math.cos(focus.bearing)*(p.x-player.x);
  inspection={point:{...p,orbit:side<0?-1:1},elapsed:0};
  wakeInput();
  area.classList.add('inspecting');
  dirty=true;
}
function finishInspection(p) {
  facing=motion.heading=motion.aim;
  if(reduce.matches) {
    motion=locomotion(facing);
    inspection={point:p,elapsed:.95};
    draw();
  }
  // Copy immediately after drawing so a WebGL drawing buffer can be discarded.
  still.width=surface.width;still.height=surface.height;
  still.getContext('2d').drawImage(surface,0,0);
  area.after(still);
  recovering=reduce.matches?null:{point:p,elapsed:0};
  closeField();
  p.select();
}

// A visible embedded browser may throttle animation callbacks to a few per
// second, even when painting the canvas is fast. With the CPU renderer, let
// a timer pick up an overdue input frame. The first callback cancels the
// other, and there is no timer while idle, reading a panel, or off screen.
function wakeInput() {
  if(!active || inputTimer!=null || surface.dataset.renderer!=='cpu' || blocked())return;
  const due=Math.max(8,55-(performance.now()-then));
  inputTimer=setTimeout(()=>{
    inputTimer=null;
    if(!active || blocked())return;
    cancelAnimationFrame(frame);
    step(performance.now());
  },due);
}
function step(now) {
  if(!active)return;
  clearTimeout(inputTimer);inputTimer=null;
  frame=requestAnimationFrame(step);
  now=Math.max(then,now);
  const dt=clamp((now-then)*.001,0,.1);
  then=now;
  if(blocked()) {stopInput();return;}
  const down=(a,b)=>+(keys.has(a)||keys.has(b));
  const dx=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')+(analog?.x||0);
  const dz=down('KeyS','ArrowDown')-down('KeyW','ArrowUp')+(analog?.z||0);
  const old={...player};
  const length=Math.hypot(dx,dz);
  if(inspection) {
    inspection.elapsed+=dt;
    dirty=true;
  }
  if(recovering) {
    recovering.elapsed+=dt;
    if(length>.1 || travel.length)recovering.elapsed+=dt*.84;
    if(recovering.elapsed>.73)recovering=null;
    dirty=true;
  }
  if(length>.1 && travel.length)cancelTravel();
  const following=travel.length>0;
  const sprint=keys.has('ShiftLeft')||keys.has('ShiftRight')||analog?.sprint;
  const input=length>.1 && !inspection ? {
    speed:Math.min(1,length)*(sprint?2.37:.98),
    angle:Math.atan2(dx,dz)+focus.bearing,
  } : {speed:0};
  if(move(motion,player,world.nav,travel,input,dt))dirty=true;
  facing=motion.heading;
  const delta=distance(player,old);
  if(following && !travel.length) {
    $('#walk-destination').hidden=true;
    if(target && distance(player,target)<=reach) {investigate(target);return;}
    cancelTravel();dirty=true;
  }
  const wasTracking=tracking;
  tracking=advanceCamera(focus,player,motion,world.blocks,dt,reduce.matches);
  if(tracking||wasTracking)dirty=true;
  if(!motion.stride && !inspection && !travel.length && !delta && focus.unsaved && Math.abs(angleDiff(motion.aim,facing))<.005) {
    savePosition({...player,facing});focus.unsaved=false;
  }
  if(delta>0 || motion.pivot)focus.unsaved=true;
  if(intro.length && !current) {
    introTime+=dt;
    if(introTime>=0) {
      const line=intro.shift();
      const caption=$('#field-caption');
      caption.hidden=!line;
      if(line) {
        caption.querySelector('b').textContent=Array.isArray(line)?line[0]:'';
        const text=Array.isArray(line)?line[1]:line;
        caption.querySelector('span').textContent=text;
        introTime=-Math.max(3,text.length*.073);
      }
    }
  }
  if(dirty || (!reduce.matches && !pointer && now-lastDraw>=idleInterval))draw();
  if(inspection?.elapsed>=.96)return finishInspection(inspection.point);
  if(length>.1 || motion.speed || motion.stride || motion.pivot || travel.length ||
    inspection || recovering || tracking)wakeInput();
}

export function enterField(sc,points,position,remember,failed,prologue=false) {
  if(disabled || !points.length)return false;
  onFallback=failed;
  try {
    if(!renderer) {
      const options={antialias:true,alpha:false,powerPreference:'high-performance',failIfMajorPerformanceCaveat:true};
      const gl=surface.getContext('webgl2',options)||surface.getContext('webgl',options);
      const ext=gl?.getExtension('WEBGL_debug_renderer_info');
      const low=!gl || /swiftshader|llvmpipe/i.test(gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL||gl.RENDERER));
      renderer=gl ? new T.WebGLRenderer({canvas:surface,context:gl,...options}) : fieldCPU(surface);
      economy=low;
      fullWidth=low?1280:Math.round(Math.min(1920,Math.max(1152,innerWidth*devicePixelRatio))/16)*16;
      movingWidth=low?(gl?864:800):fullWidth;
      surface.dataset.renderer=gl?'webgl':'cpu';
      renderer.setSize(fullWidth,fullWidth*9/16,false);
    }
    if(room!==sc) {
      leaveField();
      world=buildField(sc);room=sc;
      focus=null;
    }
    savePosition=remember;
    const pos=position&&world.nav.free(position.x,position.z)?position:start;
    player={x:pos.x,z:pos.z}; facing=pos.facing??Math.PI;
    motion=locomotion(facing);inspection=null;
    still.remove();
    if(!recovering || !focus)focus=cameraRig(player);
    tracking=false;
    area.classList.remove('inspecting');
    markers.replaceChildren();
    list.replaceChildren();
    spots=points.map(({h,select,done},index)=>{
      const button=document.createElement('button');
      button.type='button';
      button.className='pin'+(done?' checked':'');
      button.dataset.spot=h.id;
      button.setAttribute('aria-label',h.label);
      button.innerHTML='<i></i><span><b></b><small></small></span>';
      button.querySelector('i').dataset.number=index+1;
      button.querySelector('b').textContent=h.label;
      const item=document.createElement('button');
      item.type='button';
      item.dataset.number=done?'✓':index+1;
      item.classList.toggle('checked',done);
      item.textContent=h.label;
      if(done)item.setAttribute('aria-label',h.label+' 조사 완료');
      item.onclick=()=>button.click();
      list.append(item);
      const p={...spot(sc,h.id),h,select,done,button,label:button.querySelector('small')};
      button.onclick=()=>{button.blur();go(p,p);};
      markers.append(button);
      return p;
    });
    cancelTravel();
    intro=prologue?[...sc.onEnter.filter(c=>typeof c==='string'||Array.isArray(c)),null]:[];
    introTime=-.35;
    $('#field-caption').hidden=true;
    $('#field-total').textContent=spots.filter(p=>!p.done).length;
    area.hidden=false;stage.classList.add('roaming');
    active=true;resizeView();then=performance.now();
    try { preparePortrait(); } catch(error) {console.warn('Portrait unavailable',error);}
    draw();
    frame=requestAnimationFrame(step);
    if(recovering)wakeInput();
    return true;
  } catch(error) {fallback(error);return false;}
}

// A click on the map uses the same obstacle-aware path as a click on the floor.
radar.canvas.onclick=e=>{
  const r=radar.canvas.getBoundingClientRect();
  const pos={x:((e.clientX-r.left)*244/r.width-122)/15,z:((e.clientY-r.top)*184/r.height-92)/15};
  const closest=spots.find(p=>distance(p,pos)<.78);
  go(closest||pos,closest);
};
const motionCodes=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight'];
addEventListener('keydown',e=>{
  if(!running() || e.ctrlKey || e.metaKey || e.altKey)return;
  if(motionCodes.includes(e.code)) {keys.add(e.code);e.preventDefault();wakeInput();}
  if(e.code==='KeyR')resetView();
  if(e.code==='Escape') {cancelTravel();dirty=true;}
  if(e.code==='KeyE'||(e.code==='Space'&&!e.target.closest?.('button'))) {
    e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)investigate(current);
  }
});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('blur',stopInput);
document.addEventListener('visibilitychange',stopInput);
addEventListener('pagehide',()=>{if(active && (focus.unsaved || motion.stride>0))savePosition({...player,facing});});
action.onclick=()=>investigate(current);
surface.addEventListener('webglcontextlost',()=>fallback('WebGL context lost'));
surface.oncontextmenu=e=>e.preventDefault();
const reset=$('#reset-camera');
function resetView() {
  if(!running())return;
  resetCamera(focus);reset.blur();dirty=true;wakeInput();
}
reset.onclick=resetView;
surface.onwheel=e=>{
  if(!running() || reduce.matches)return;
  e.preventDefault();focus.goal.zoom=clamp(focus.goal.zoom+e.deltaY*.00076,.71,1.36);dirty=true;wakeInput();
};
surface.onpointerdown=e=>{
  if(!running())return;
  surface.setPointerCapture(e.pointerId);pointer={x:e.clientX,y:e.clientY,yaw:focus.bearing,pitch:focus.pitch,id:e.pointerId};
};
surface.onpointermove=e=>{
  if(pointer?.id!==e.pointerId || !running() || reduce.matches)return;
  const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
  if(Math.hypot(dx,dy)>6 || pointer.drag) {
    pointer.drag=true;
    const rect=surface.getBoundingClientRect();
    dragCamera(focus,pointer,dx/rect.width,dy/rect.height);dirty=true;wakeInput();
  }
};
surface.onpointercancel=()=>{pointer=null;};
surface.onpointerup=e=>{
  if(pointer?.id!==e.pointerId)return;
  const click=!pointer.drag&&e.button===0;pointer=null;
  if(!click||!running())return;
  const r=surface.getBoundingClientRect();
  ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},camera);
  if(ray.ray.intersectPlane(floor,vec))go({x:clamp(vec.x,-7,7),z:clamp(vec.z,-5,5)});
};
function drag(e) {
  if(stickId!==e.pointerId)return;
  const r=stick.getBoundingClientRect();
  const dx=e.clientX-r.left-r.width/2, dz=e.clientY-r.top-r.height/2;
  const scale=Math.max(r.width*.34,Math.hypot(dx,dz));
  analog={x:dx/scale,z:dz/scale,sprint:Math.hypot(dx,dz)>r.width*.53};
  wakeInput();
  const radius=stick.clientWidth*.33;
  stick.firstElementChild.style.transform='translate('+analog.x*radius+'px,'+analog.z*radius+'px)';
}
stick.onpointerdown=e=>{
  if(!running())return;
  stickId=e.pointerId;stick.setPointerCapture(stickId);drag(e);
};
stick.onpointermove=drag;
stick.onlostpointercapture=()=>{analog=null;stickId=null;stick.firstElementChild.style.transform='';};
