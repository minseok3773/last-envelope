import * as T from '../assets/vendor/three.js';
import { fieldCPU } from './fieldCPU.js';
import { stepLength } from './fieldActor.js';
import { buildField } from './fieldSets.js';
import { spot, reach, distance, start } from './fieldMap.js';
import { blocked } from './watch.js';

const $=s=>document.querySelector(s);
const stage=$('#stage'), area=$('#field'), surface=$('#world'), markers=$('#field-pins');
const view=$('#field-view'), list=$('#field-list');
const action=$('#field-action'), stick=$('#stick'), radar=$('#radar').getContext('2d');
const camera=new T.PerspectiveCamera(48,16/9,.09,52);
const ray=new T.Raycaster(), floor=new T.Plane(new T.Vector3(0,1,0),0);
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const keys=new Set();
const clamp=T.MathUtils.clamp;
let movingWidth, fullWidth, viewHeight=900, economy=false;
let focus, velocity, aim, run, lean, inspection, lastDraw=0, idleInterval=64;
const damp=(v,goal,k,dt)=>goal+(v-goal)*Math.exp(-k*dt);
const angleDiff=(goal,from)=>Math.atan2(Math.sin(goal-from),Math.cos(goal-from));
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
let player, facing, travel, target, phase, stride, then, dirty, yaw=0, zoom=1;
let pointer, analog, stickId, intro=[], introTime=0;
let savePosition, onFallback;
const running=()=>active && !inspection && !blocked();
const vec=new T.Vector3();
const look=(from,to)=>Math.atan2(to.x-from.x,to.z-from.z);
function stopInput() {
  keys.clear(); velocity={x:0,z:0}; analog=null; pointer=null; stickId=null;
  stick.firstElementChild.style.transform='';
}
function cancelTravel() {
  travel=[]; target=null; $('#walk-destination').hidden=true;
  for(const p of spots||[])p.button.classList.remove('enroute');
}
function closeField() {
  const wasActive=active;
  active=false;inspection=null;cancelAnimationFrame(frame);stopInput();cancelTravel();
  area.hidden=true;stage.classList.remove('roaming');
  if(wasActive&&player)savePosition?.({...player,facing});
}
export function leaveField() {
  closeField();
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
  vec.set(player.x,1.88,player.z).project(camera);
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
  if(outside&&btn.id==='walk-destination') {btn.hidden=true;return;}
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
function draw() {
  const now=performance.now();
  lastDraw=now;
  const study=inspection?T.MathUtils.smoothstep(inspection.elapsed,.08,.49):0;
  const low=inspection?.point.y<1.23;
  const depth=reduce.matches?1:zoom*(1+.045*run-.115*study);
  const toward=study*.24;
  const cx=focus.x+Math.sin(facing)*toward,cz=focus.z+Math.cos(facing)*toward;
  const dist=6.81*depth;
  // A lagged dolly follows the actor, staying inside the two side walls.
  camera.position.set(clamp(cx+Math.sin(yaw)*dist,-7.26,7.26),.62+3.05*depth,cz+Math.cos(yaw)*dist);
  camera.lookAt(cx,.955-.21*study*(low?1:0),cz);
  camera.updateMatrixWorld();
  world.update(player,facing,phase,stride,reduce.matches?0:now*.001,run,lean,
    low?study:0,low?0:study*(1.55-(inspection?.point.y??1.55))*.38);
  // Preserve the pixel budget as the phone changes shape.
  const base = stride>0 || inspection ? movingWidth : fullWidth;
  const width = Math.round(base * Math.min(1,Math.sqrt(900/viewHeight)));
  const height = Math.round(width / camera.aspect);
  if(surface.width!==width || surface.height!==height)renderer.setSize(width,height,false);
  renderer.render(world.scene,camera);
  if(economy && !stride) {
    // Software WebGL can queue frames faster than it can present them.
    idleInterval=surface.dataset.renderer==='webgl'?Infinity:clamp((performance.now()-now)*7,220,1100);
  }
  locateActor();
  current=null;
  for(const p of spots) {
    project(p,p.button);
    const r=distance(p,player);
    if(r<=reach && (!current || r<distance(current,player)))current=p;
    p.button.querySelector('small').textContent=r.toFixed(1)+' m';
  }
  for(const p of spots)p.button.classList.toggle('close',p===current);
  action.hidden=!current || !!travel.length || !!inspection;
  const p=current||target;
  const hint=p ? p.h.label : '';
  if(action.lastElementChild.textContent!==hint)action.lastElementChild.textContent=hint;
  if(travel.length)project(travel.at(-1),$('#walk-destination'));
  drawMap();dirty=false;
}
function go(to,point=null) {
  if(!running())return;
  cancelTravel();
  if(point && distance(player,point)<=reach) { investigate(point);return; }
  velocity={x:0,z:0};
  travel=world.nav.route(player,to,point?1.42:0);
  target=point;
  point?.button.classList.add('enroute');
  $('#walk-destination').hidden=!travel.length;
  dirty=true;
}
function investigate(p) {
  if(!p || !running() || distance(player,p)>reach)return;
  cancelTravel();
  stopInput();
  aim=look(player,p);
  if(reduce.matches) return finishInspection(p);
  inspection={point:p,elapsed:0};
  area.classList.add('inspecting');
  dirty=true;
}
function finishInspection(p) {
  if(!reduce.matches && !document.hidden) {
    // The transition is decorative and never blocks tapping through dialogue.
    const bg=$('#bg');
    bg.animate?.([{filter:'brightness(.28)'},{filter:'brightness(1)'}],{duration:230,easing:'ease-out'});
  }
  facing=aim;
  closeField();
  p.select();
}

function step(now) {
  if(!active)return;
  frame=requestAnimationFrame(step);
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
    if(inspection.elapsed>.62)return finishInspection(inspection.point);
    dirty=true;
  } else if(length>.1 || !travel.length) {
    let x=0,z=0;
    if(length>.1) {
      if(travel.length)cancelTravel();
      const sprint=keys.has('ShiftLeft')||keys.has('ShiftRight')||analog?.sprint;
      const scale=(sprint?4.6:2.12)/Math.max(length,1);
      x=(dx*Math.cos(yaw)+dz*Math.sin(yaw))*scale;
      z=(dz*Math.cos(yaw)-dx*Math.sin(yaw))*scale;
    }
    // Ease in, brake promptly and sweep the collision shell in small increments.
    const rate=length>.1?15:24;
    velocity.x=damp(velocity.x,x,rate,dt);
    velocity.z=damp(velocity.z,z,rate,dt);
    const speed=Math.hypot(velocity.x,velocity.z);
    if(speed>.025) {
      const steps=Math.max(1,Math.ceil(speed*dt/.07)), stepTime=dt/steps;
      for(let i=0;i<steps;i++) {
        const x=player.x+velocity.x*stepTime, z=player.z+velocity.z*stepTime;
        if(world.nav.free(x,player.z))player.x=x;
        if(world.nav.free(player.x,z))player.z=z;
      }
    }
  } else {
    const point=travel[0], d=distance(point,player);
    const speed=travel.length===1?clamp(Math.sqrt(15*d),.86,3.64):3.64;
    const fraction=Math.min(1,dt*speed/Math.max(d,.001));
    player.x+=(point.x-player.x)*fraction; player.z+=(point.z-player.z)*fraction;
    if(d<.001 || fraction>=1)travel.shift();
    if(!travel.length) {
      $('#walk-destination').hidden=true;
      if(target && distance(player,target)<=reach) {investigate(target);return;}
      cancelTravel();dirty=true;
    }
  }
  const delta=distance(player,old);
  const speed=delta/Math.max(.001,dt);
  if(delta>.0001) {
    aim=look(old,player);
    run=damp(run,T.MathUtils.smoothstep(speed,2.18,4),12,dt);
    phase=(phase+Math.PI*delta/stepLength(run))%(Math.PI*2);
    stride=damp(stride,clamp(speed/1.55,.25,1),23,dt);
    dirty=true;
  } else if(stride>0) {
    stride=Math.max(0,stride-dt*6.5);
    run=Math.max(0,run-dt*7);
    dirty=true;
  }
  const turn=angleDiff(aim,facing);
  const prevLean=lean;
  lean=damp(lean,clamp(turn,-1,1),14,dt);
  if(Math.abs(turn)>.0001 || Math.abs(prevLean)>.003) {
    facing+=clamp(turn*(1-Math.exp(-18*dt)),-13*dt,13*dt);
    if(Math.abs(angleDiff(aim,facing))<.004)facing=aim;
    dirty=true;
  }
  const cx=player.x*.85,cz=clamp(player.z-1.25,-3.84,3.45);
  if(Math.hypot(focus.x-cx,focus.z-cz)>.001) {
    focus.x=reduce.matches?cx:damp(focus.x,cx,13,dt);
    focus.z=reduce.matches?cz:damp(focus.z,cz,13,dt);
    dirty=true;
  }
  if(!stride && !inspection && !travel.length && !delta && focus.unsaved && Math.abs(turn)<.005) {
    savePosition({...player,facing});focus.unsaved=false;
  }
  if(delta>0)focus.unsaved=true;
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
      yaw=0; zoom=1;
    }
    savePosition=remember;
    const pos=position&&world.nav.free(position.x,position.z)?position:start;
    player={x:pos.x,z:pos.z}; facing=pos.facing??Math.PI;phase=0;stride=0;
    aim=facing;lean=0;run=0;inspection=null;
    velocity={x:0,z:0};
    focus={x:player.x*.85,z:clamp(player.z-1.25,-3.84,3.45)};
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
      const p={...spot(sc,h.id),h,select,done,button};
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
    draw();
    frame=requestAnimationFrame(step);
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
  if(motionCodes.includes(e.code)) {keys.add(e.code);e.preventDefault();}
  if(e.code==='Escape') {cancelTravel();dirty=true;}
  if(e.code==='KeyE'||(e.code==='Space'&&!e.target.closest?.('button'))) {
    e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)investigate(current);
  }
});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('blur',stopInput);
document.addEventListener('visibilitychange',stopInput);
addEventListener('pagehide',()=>{if(active && (focus.unsaved || stride>0))savePosition({...player,facing});});
action.onclick=()=>investigate(current);
surface.addEventListener('webglcontextlost',()=>fallback('WebGL context lost'));
surface.oncontextmenu=e=>e.preventDefault();
surface.onwheel=e=>{
  if(!running() || reduce.matches)return;
  e.preventDefault();zoom=clamp(zoom+e.deltaY*.00084,.76,1.42);dirty=true;
};
surface.onpointerdown=e=>{
  if(!running())return;
  surface.setPointerCapture(e.pointerId);pointer={x:e.clientX,y:e.clientY,yaw,id:e.pointerId};
};
surface.onpointermove=e=>{
  if(pointer?.id!==e.pointerId || !running() || reduce.matches)return;
  const delta=e.clientX-pointer.x;
  if(Math.abs(delta)>6 || pointer.drag) {
    pointer.drag=true;
    yaw=clamp(pointer.yaw-delta*.004,-.65,.65);dirty=true;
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
  const radius=stick.clientWidth*.33;
  stick.firstElementChild.style.transform='translate('+analog.x*radius+'px,'+analog.z*radius+'px)';
}
stick.onpointerdown=e=>{
  if(!running())return;
  stickId=e.pointerId;stick.setPointerCapture(stickId);drag(e);
};
stick.onpointermove=drag;
stick.onlostpointercapture=()=>{analog=null;stickId=null;stick.firstElementChild.style.transform='';};
