import * as T from '../assets/vendor/three.js';
import { fieldCPU } from './fieldCPU.js';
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
let movingWidth, fullWidth, viewHeight=900;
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
const running=()=>active && !blocked();
const vec=new T.Vector3();
const look=(from,to)=>Math.atan2(to.x-from.x,to.z-from.z);
function stopInput() {
  keys.clear(); analog=null; pointer=null; stickId=null;
  stick.firstElementChild.style.transform='';
}
function cancelTravel() {
  travel=[]; target=null; $('#walk-destination').hidden=true;
  for(const p of spots||[])p.button.classList.remove('enroute');
}
function closeField() {
  const wasActive=active;
  active=false;cancelAnimationFrame(frame);stopInput();cancelTravel();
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
function project(point,btn) {
  vec.set(point.x,point.y||.04,point.z).project(camera);
  const x=800*(1+vec.x), y=viewHeight/2*(1-vec.y);
  const upright=stage.classList.contains('upright');
  const margin=upright?90:130;
  const outside=vec.z>1 || y>viewHeight-margin || x<74 || x>1526 || y<margin;
  if(outside&&btn.id==='walk-destination') {btn.hidden=true;return;}
  btn.classList.toggle('offscreen',outside);
  const xx=clamp(x,90,1510);
  const min=upright?90:xx<332?245:xx>870?180:149;
  const max=upright?viewHeight-90:xx<295||xx>1290?626:711;
  btn.style.left=xx+'px';
  btn.style.top=clamp(y,min,max)+'px';
  btn.classList.toggle('left-edge',xx<236);
  btn.classList.toggle('right-edge',xx>1364);
}
function draw() {
  const depth=reduce.matches?1:zoom;
  const cx=player.x*.78, cz=clamp(player.z-1.6,-3.55,2.7);
  const dist=7.64*depth;
  // Keep the lens inside the side walls so a drag near a corner cannot hide the room.
  camera.position.set(clamp(cx+Math.sin(yaw)*dist,-7.26,7.26),4.44*depth,cz+Math.cos(yaw)*dist);
  camera.lookAt(cx,.71,cz);
  camera.updateMatrixWorld();
  world.update(player,facing,phase,stride,performance.now()*.001);
  // Preserve the pixel budget as the phone changes shape.
  const base = stride > 0 && !reduce.matches ? movingWidth : fullWidth;
  const width = Math.round(base * Math.min(1,Math.sqrt(900/viewHeight)));
  const height = Math.round(width / camera.aspect);
  if(surface.width!==width || surface.height!==height)renderer.setSize(width,height,false);
  renderer.render(world.scene,camera);
  current=null;
  for(const p of spots) {
    project(p,p.button);
    const r=distance(p,player);
    if(r<=reach && (!current || r<distance(current,player)))current=p;
    p.button.querySelector('small').textContent=r.toFixed(1)+' m';
  }
  for(const p of spots)p.button.classList.toggle('close',p===current);
  action.hidden=!current || !!travel.length;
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
  travel=world.nav.route(player,to,point?1.42:0);
  target=point;
  point?.button.classList.add('enroute');
  $('#walk-destination').hidden=!travel.length;
  dirty=true;
}
function investigate(p) {
  if(!p || !running() || distance(player,p)>reach)return;
  facing=look(player,p);
  closeField();
  p.select();
}

function step(now) {
  if(!active)return;
  frame=requestAnimationFrame(step);
  const dt=Math.min(.1,(now-then)*.001);
  then=now;
  if(blocked()) {stopInput();return;}
  const down=(a,b)=>+(keys.has(a)||keys.has(b));
  let dx=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')+(analog?.x||0);
  let dz=down('KeyS','ArrowDown')-down('KeyW','ArrowUp')+(analog?.z||0);
  const old={...player};
  const length=Math.hypot(dx,dz);
  if(length>.1) {
    cancelTravel();
    const speed=keys.has('ShiftLeft')||keys.has('ShiftRight')?5.45:3.37;
    const k=speed*dt/Math.max(length,1);
    const x=(dx*Math.cos(yaw)+dz*Math.sin(yaw))*k, z=(dz*Math.cos(yaw)-dx*Math.sin(yaw))*k;
    const substeps=Math.max(1,Math.ceil(speed*dt/.08));
    for(let j=0;j<substeps;j++) {
      if(world.nav.free(player.x+x/substeps,player.z))player.x+=x/substeps;
      if(world.nav.free(player.x,player.z+z/substeps))player.z+=z/substeps;
    }
  } else if(travel.length) {
    const point=travel[0], d=distance(point,player);
    const t=Math.min(1,dt*3.96/Math.max(d,.001));
    player.x+=(point.x-player.x)*t; player.z+=(point.z-player.z)*t;
    if(d<.001||t>=1)travel.shift();
    if(!travel.length) {
      $('#walk-destination').hidden=true;
      if(target && distance(player,target)<=reach) {investigate(target);return;}
      cancelTravel();dirty=true;
    }
  }
  const delta=distance(player,old);
  if(delta>.0001) {
    const angle=look(old,player)-facing;
    facing+=Math.atan2(Math.sin(angle),Math.cos(angle))*Math.min(1,dt*18);
    phase+=delta*4.46;
    stride=Math.min(1,stride+dt*11);
    dirty=true;
  } else if(stride>0) {
    stride=Math.max(0,stride-dt*10);
    if(stride===0)savePosition({...player,facing});
    dirty=true;
  }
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
  if(dirty)draw();
}

export function enterField(sc,points,position,remember,failed,prologue=false) {
  if(disabled || !points.length)return false;
  onFallback=failed;
  try {
    if(!renderer) {
      const options={antialias:true,alpha:false,powerPreference:'high-performance'};
      const gl=surface.getContext('webgl2',options)||surface.getContext('webgl',options);
      const ext=gl?.getExtension('WEBGL_debug_renderer_info');
      const low=!gl || /swiftshader|llvmpipe/i.test(gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL||gl.RENDERER));
      renderer=gl ? new T.WebGLRenderer({canvas:surface,context:gl,...options}) : fieldCPU(surface);
      fullWidth=low?1152:Math.round(Math.min(1920,Math.max(1152,innerWidth*devicePixelRatio))/16)*16;
      movingWidth=low?576:fullWidth;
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
addEventListener('pagehide',()=>{if(active && stride>0)savePosition({...player,facing});});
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
  analog={x:dx/scale,z:dz/scale};
  const radius=stick.clientWidth*.33;
  stick.firstElementChild.style.transform='translate('+analog.x*radius+'px,'+analog.z*radius+'px)';
}
stick.onpointerdown=e=>{
  if(!running())return;
  stickId=e.pointerId;stick.setPointerCapture(stickId);drag(e);
};
stick.onpointermove=drag;
stick.onlostpointercapture=()=>{analog=null;stickId=null;stick.firstElementChild.style.transform='';};
