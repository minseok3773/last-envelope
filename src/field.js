import { localPoint } from './landscape.js';
import { cameraRig, advanceCamera, frameCamera, resetCamera, dragCamera, zoomCamera, lens, basePitch } from './fieldCamera.js';
import { preparePortrait } from './fieldPortrait.js';
import * as T from '../assets/vendor/three.js';
import { fieldCPU } from './fieldCPU.js';
import { cinema, cinemaWanted } from './fieldCinema.js';
import { angleDiff, locomotion, manualMotion, move } from './fieldMotion.js';
import { buildField } from './fieldSets.js';
import { spot, reach, distance, start } from './fieldMap.js';
import { blocked } from './watch.js';
import { fx, running as soundReady } from './sound.js';
import { speak, hush } from './voice.js';

const $=s=>document.querySelector(s);
const stage=$('#stage'), area=$('#field'), surface=$('#world'), markers=$('#field-pins');
const view=$('#field-view'), list=$('#field-list'), places=$('#field-places');
const pointIn=(e,el)=>localPoint(e,el,stage.classList.contains('turned'));
const action=$('#field-action'), stick=$('#stick'), radar=$('#radar').getContext('2d');
const camera=new T.PerspectiveCamera(lens,16/9,.09,52);
const ray=new T.Raycaster(), floor=new T.Plane(new T.Vector3(0,1,0),0);
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const keys=new Set(),contacts=new Map();
const clamp=T.MathUtils.clamp;
let frameCost=34, movingWidth, fullWidth, viewWidth=1600, viewHeight=900, economy=false;
let focus, motion, inspection, tracking=false, recovering, lastDraw=0, idleInterval=64;
function resizeView() {
  if (!active || !view.clientHeight) return;
  viewWidth=view.clientWidth;
  viewHeight=view.clientHeight;
  camera.aspect=viewWidth/viewHeight;
  if(!economy) {
    const rect=view.getBoundingClientRect();
    const display=Math.max(rect.width,rect.height)*devicePixelRatio;
    movingWidth=fullWidth=Math.round(clamp(display,1152,1920)/16)*16;
  }
  camera.updateProjectionMatrix();
  dirty=true;
}
if (window.ResizeObserver) new ResizeObserver(resizeView).observe(view);
else addEventListener('resize',()=>requestAnimationFrame(resizeView));
let lastFoot=0, surfaceSound;
let effects, effectsOn=false, effectsBroken=false;
let renderer, world, room, spots, frame, current, active=false, disabled=false;
let player, facing, travel, target, then, dirty;
document.addEventListener('fieldmaterialready',()=>{dirty=true;});
let pointer, analog, stickId, intro=[], introTime=0;
let savePosition, onFallback, inputTimer;
let introVoice = null;
function stopIntro() {
  intro = [];
  $('#field-caption').hidden = true;
  if (introVoice) hush();
  introVoice = null;
}
const running=()=>active && !inspection && !blocked();
export function fieldIdle() {
  return !active || (!inspection && !recovering && !intro.length && !introVoice && !travel.length &&
    !motion.speed && !focus.unsaved && !pointer && !analog && !keys.size && !places.open);
}
const vec=new T.Vector3();
const look=(from,to)=>Math.atan2(to.x-from.x,to.z-from.z);
function stopInput() {
  keys.clear();contacts.clear(); if(motion)motion.speed=0; analog=null; pointer=null; stickId=null;
  stick.firstElementChild.style.transform='';
}
function cancelTravel() {
  travel=[]; target=null; $('#walk-destination').hidden=true;
  for(const p of spots||[])p.button.classList.remove('enroute');
}
function closeField() {
  stopIntro();
  const wasActive=active;
  clearTimeout(inputTimer);inputTimer=null;
  active=false;inspection=null;cancelAnimationFrame(frame);stopInput();cancelTravel();
  places.open=false;
  area.hidden=true;stage.classList.remove('roaming');
  if(wasActive&&player)savePosition?.({...player,facing});
}
export function leaveField() {
  closeField();
  still.remove(); recovering=null;
  effects?.detach();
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
  c.translate(15*player.x,15*player.z);
  c.save();c.rotate(-focus.bearing);
  c.beginPath();c.moveTo(0,0);c.arc(0,0,38,-2.18,-.96);c.closePath();
  c.fillStyle='#76eaff4d';c.fill();c.restore();
  c.rotate(-facing);
  c.beginPath();c.moveTo(0,11);c.lineTo(7,-7);c.lineTo(0,-4);c.lineTo(-7,-7);c.closePath();
  c.strokeStyle='#0a1622';c.lineWidth=3;c.stroke();c.fillStyle='#69f9eb';c.fill();c.restore();
}
// Reserve the projected silhouette, even while the camera is orbiting or zoomed.
const silhouette={};
function locateActor() {
  vec.set(player.x,1.145,player.z).project(camera);
  silhouette.x=viewWidth*.5*(1+vec.x);
  silhouette.top=viewHeight*.5*(1-vec.y);
  vec.set(player.x,0,player.z).project(camera);
  silhouette.bottom=viewHeight*.5*(1-vec.y);
  silhouette.radius=clamp((silhouette.bottom-silhouette.top)*.21,60,155);
}
// Where the markers of this frame stand, so that none covers another.
const taken=[];
// The places list and the menu take up the top corners. This is the highest
// position that keeps a name tag between two edges clear of them.
const ceiling=(from,to,touch)=>from<390?(touch?296:250):to>viewWidth-870?(touch?208:180):149;
// Left end of a name tag that is centred (0) or extends to the right (1) or left (-1).
const tagStart=(x,w,side,touch)=>side===0?x-w/2:side>0?x-(touch?34:21):x+(touch?34:21)-w;
// Would a name tag, standing above its own marker, cover the marker at u,v?
const under=(from,w,y,u,v,room)=>u>from-room && u<from+w+room && v>y-85-room && v<y-20+room;
function project(point,btn) {
  vec.set(point.x,point.y||.04,point.z).project(camera);
  const x=viewWidth*.5*(1+vec.x), y=viewHeight/2*(1-vec.y);
  const touch=stage.classList.contains('touch');
  // A point behind the lens projects onto the opposite edge. Keep it on
  // the north-up map and in the places list until it returns to view.
  btn.hidden=vec.z>1 || vec.z< -1;
  if(btn.hidden)return;
  const outside=y>viewHeight-130 || x<74 || x>viewWidth-74 || y<130;
  if(btn.id==='walk-destination') {
    btn.hidden=outside;
    if(outside)return;
  }
  btn.classList.toggle('offscreen',outside);
  let xx=clamp(x,90,viewWidth-90);
  // Half of the name tag counts too: a long one would slide under the list.
  if(point.button && !point.tag)point.tag=btn.querySelector('span').offsetWidth;
  const tag=outside?0:(point.tag||0)/2;
  const min=ceiling(xx-tag,xx+tag,touch);
  // Leave room along the bottom edge for both thumbs and the minimap.
  const max=viewHeight-(xx<295?(touch?476:274):xx>viewWidth-310?344:189);
  let yy=clamp(y,min,max);
  let alignment=0;
  if(point.button && yy>silhouette.top-(touch?48:22) && yy<silhouette.bottom+70) {
    const dx=xx-silhouette.x;
    // Keep a little hysteresis as the marker crosses the actor's centreline.
    if(!point.side || Math.abs(dx)>30)point.side=dx<0?-1:1;
    const clearance=silhouette.radius+(touch?51:32);
    if(Math.abs(dx)<clearance) {
      xx=clamp(silhouette.x+point.side*clearance,90,viewWidth-90);
    }
    if(Math.abs(dx)<clearance+143)alignment=point.side;
  }
  if(point.button) {
    // Several markers held back by the same edge: line them up, do not stack them.
    const gap=touch?100:74, step=y<min?gap:-gap;
    point.outside=outside;
    point.held=outside?2:y<min || y>max?1:0;
    const busy=q=>Math.abs(q.x-xx)<gap && Math.abs(q.y-yy)<gap ||
      !q.point.outside && under(tagStart(q.x,q.point.tag,q.side,touch),q.point.tag,q.y,xx,yy,20);
    for(let n=0;point.held && n<9 && taken.some(busy);n++) {
      if(xx<410 || xx>viewWidth-410) {
        yy+=step;
        if(yy<min || yy>max) { yy=step>0?min:max; xx+=xx<viewWidth/2?gap:-gap; }
      } else xx+=xx<silhouette.x?-gap:gap;
    }
  }
  btn.style.left=xx+'px';
  btn.style.top=yy+'px';
  const right=xx<225 || (alignment===1 && xx<viewWidth-320);
  const left=xx>viewWidth-225 || (alignment===-1 && xx>320);
  btn.classList.toggle('left-edge',right);
  btn.classList.toggle('right-edge',left);
  if(point.button)taken.push({x:xx,y:yy,point,side:right?1:left?-1:0});
}
// A centred name tag moves to the left or right of its marker when it would
// cover a neighbour. It returns only with room to spare, so it does not flicker.
function asideFor({x,y,point}) {
  const touch=stage.classList.contains('touch'), w=point.tag, now=point.aside||0;
  const covers=(side,room)=>{
    const from=tagStart(x,w,side,touch);
    return from<24 || from+w>viewWidth-24 || y<ceiling(from,from+w,touch) ||
      taken.some(q=>q.point!==point && under(from,w,y,q.x,q.y,room));
  };
  point.aside=covers(0,now?34:20) ? [now,-1,1].find(side=>side && !covers(side,20))||0 : 0;
  point.button.classList.toggle('left-edge',point.aside>0);
  point.button.classList.toggle('right-edge',point.aside<0);
}
// Hold the same shot beneath dialogue. The photograph-based viewing mode
// stays independent and the original scene is only released on a room change.
function paint(now) {
  if(effectsOn && effects) {
    try {
      if(effects.world!==world)effects.attach(world);
      effects.render(world.scene,camera,reduce.matches?0:now);
      return;
    } catch(error) {
      console.warn('Extra effects unavailable',error);
      effectsOn=false;effectsBroken=true;
      effects.detach();renderer.setRenderTarget(null);renderer.shadowMap.enabled=false;
    }
  }
  renderer.render(world.scene,camera);
}
// The setting may change while a room is open. Its painted shadows suit one
// mode or the other, so they stay as they are until the next visit.
function chooseEffects() {
  if(!renderer || surface.dataset.renderer!=='webgl')return;
  if(!economy && !effects)effects=cinema(renderer);
  const on=!!effects && !effectsBroken && cinemaWanted();
  if(on===effectsOn)return;
  effectsOn=on;
  if(!on){effects.detach();renderer.setRenderTarget(null);renderer.shadowMap.enabled=false;}
  surface.dataset.effects=on?'on':'off';
  dirty=true;
}
document.addEventListener('fieldquality',chooseEffects);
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
  const width = Math.round(base * Math.min(1,Math.sqrt(camera.aspect*9/16)));
  const height = Math.round(width / camera.aspect);
  if(surface.width!==width || surface.height!==height)renderer.setSize(width,height,false);
  paint(now);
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
  taken.length=0;
  // Markers on their own object come first; those held at an edge make room.
  for(const p of [...spots].sort((a,b)=>(a.held||0)-(b.held||0))) {
    const r=distance(p,player);
    if(r<=reach && (!current || r<distance(current,player)))current=p;
    const distanceLabel=r.toFixed(1)+' m';
    if(distanceLabel!==p.label.textContent)p.label.textContent=distanceLabel;
    project(p,p.button);
  }
  for(const t of taken)if(!t.point.outside && !t.side)asideFor(t);
  for(const p of spots)p.button.classList.toggle('close',p===current);
  action.hidden=!current || !!travel.length || !!inspection;
  const p=current||target;
  const hint=p ? p.h.label : '';
  if(action.lastElementChild.textContent!==hint)action.lastElementChild.textContent=hint;
  if(travel.length)project(travel.at(-1),$('#walk-destination'));
  reset.hidden=!!inspection || (Math.abs(angleDiff(focus.goal.yaw,0))+Math.abs(focus.goal.pitch-basePitch)+Math.abs(focus.goal.zoom-1)<.001);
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
  stopIntro();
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
  if(effectsOn && now-lastDraw<70)effects.pace(now-then);
  then=now;
  if(blocked()) {stopInput();return;}
  const down=(a,b)=>+(keys.has(a)||keys.has(b));
  const dx=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')+(analog?.x||0);
  const dz=down('KeyS','ArrowDown')-down('KeyW','ArrowUp')+(analog?.z||0);
  const yaw=down('KeyL')-down('KeyJ'),tilt=down('KeyK')-down('KeyI');
  const zoom=down('KeyO')-down('KeyU');
  const orbiting=!inspection && (yaw || tilt || zoom);
  if(orbiting) {
    dragCamera(focus,focus.goal,yaw*.38*dt,tilt*.76*dt);
    zoomCamera(focus,focus.goal.zoom+zoom*.68*dt);
    dirty=true;
  }
  if(focus.tour && !reduce.matches && document.body.classList.contains('tour-running')) {
    focus.goal.yaw+=dt*.062;
    dirty=true;
  }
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
  const input=length>.1 && !inspection ?
    manualMotion(length,Math.atan2(dx,dz)+focus.bearing,sprint) : {speed:0};
  if(move(motion,player,world.nav,travel,input,dt))dirty=true;
  facing=motion.heading;
  const delta=distance(player,old);
  // A foot lands twice in each walking cycle.
  const foot=Math.floor(motion.phase/Math.PI);
  if(delta>0 && motion.stride>.3 && foot!==lastFoot)fx('step', motion.run>.5?1.15:.92, surfaceSound);
  lastFoot=foot;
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
    if(introTime>=0 && !introVoice) {
      const line=intro.shift();
      const caption=$('#field-caption');
      caption.hidden=!line;
      if(line) {
        caption.querySelector('b').textContent=Array.isArray(line)?line[0]:'';
        const text=Array.isArray(line)?line[1]:line;
        caption.querySelector('span').textContent=text;
        introTime=-Math.max(3,text.length*.073);
        if (Array.isArray(line) && soundReady()) {
          const voice = introVoice = speak(line[0], text);
          voice.finally(() => { if (introVoice === voice) introVoice = null; });
        }
      }
    }
  }
  if(dirty || (!reduce.matches && !pointer && now-lastDraw>=(effectsOn&&world.rain?30:idleInterval)))draw();
  if(inspection?.elapsed>=.96)return finishInspection(inspection.point);
  if(length>.1 || motion.speed || motion.stride || motion.pivot || travel.length ||
    inspection || recovering || tracking || orbiting)wakeInput();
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
      fullWidth=1280;
      movingWidth=low?(gl?864:800):fullWidth;
      surface.dataset.renderer=gl?'webgl':'cpu';
      renderer.setSize(fullWidth,fullWidth*9/16,false);
      chooseEffects();
    }
    if(room!==sc) {
      leaveField();
      world=buildField(sc,effectsOn);room=sc;
      focus=null;
    }
    savePosition=remember;
    const pos=position&&world.nav.free(position.x,position.z)?position:start;
    player={x:pos.x,z:pos.z}; facing=pos.facing??Math.PI;
    motion=locomotion(facing);inspection=null;
    lastFoot=Math.floor(motion.phase/Math.PI);
    surfaceSound=world.rain?'wet':world.outdoors?'asphalt':world.warm?'wood':'tile';
    still.remove();
    if(!recovering || !focus)focus=cameraRig(player,world.street);
    if(stage.inert) {
      focus.tour=true;
      Object.assign(focus.goal,{yaw:-.16,pitch:world.street?.314:.394,zoom:.948});
      Object.assign(focus,focus.goal);
    }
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
      item.onclick=()=>{ places.open=false;button.click(); };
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
  const p=pointIn(e,radar.canvas);
  const pos={x:(p.x*244/p.width-122)/15,z:(p.y*184/p.height-92)/15};
  const closest=spots.find(p=>distance(p,pos)<.78);
  go(closest||pos,closest);
};
document.addEventListener('pointerdown',e=>{
  if(places.open && !places.contains(e.target))places.open=false;
},true);
document.addEventListener('gameorientationchange',stopInput);
const motionCodes=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight',
  'KeyI','KeyK','KeyJ','KeyL','KeyU','KeyO'];
addEventListener('keydown',e=>{
  if(!running() || e.ctrlKey || e.metaKey || e.altKey)return;
  if(motionCodes.includes(e.code)) {keys.add(e.code);e.preventDefault();wakeInput();}
  if(e.code==='KeyR')resetView();
  if(e.code==='Escape') {places.open=false;cancelTravel();dirty=true;}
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
  resetCamera(focus);contacts.clear();pointer=null;reset.blur();dirty=true;wakeInput();
}
reset.onclick=resetView;
surface.onwheel=e=>{
  if(!running())return;
  e.preventDefault();
  const unit=e.deltaMode===1?16:e.deltaMode===2?surface.clientHeight:1;
  zoomCamera(focus,focus.goal.zoom+e.deltaY*unit*.00076);
  if(pointer)anchor(true);
  dirty=true;wakeInput();
};
// A pinch also rotates around its midpoint. Re-anchor on every change in
// finger count so releasing a finger never jumps or issues a walk command.
function gesture() {
  const [a,b]=contacts.values();
  if(!b)return a;
  return {...a,x:(a.x+b.x)/2,y:(a.y+b.y)/2,span:Math.max(12,Math.hypot(a.x-b.x,a.y-b.y))};
}
function anchor(drag) {
  pointer=contacts.size?{...gesture(),...focus.goal,drag}:null;
}
surface.onpointerdown=e=>{
  if(!running() || contacts.size>=2)return;
  surface.setPointerCapture(e.pointerId);
  contacts.set(e.pointerId,pointIn(e,surface));
  anchor(contacts.size===2);
};
surface.onpointermove=e=>{
  if(!contacts.has(e.pointerId) || !running())return;
  contacts.set(e.pointerId,pointIn(e,surface));
  const pos=gesture(),dx=pos.x-pointer.x,dy=pos.y-pointer.y;
  if(Math.hypot(dx,dy)>6 || pointer.drag) {
    pointer.drag=true;
    dragCamera(focus,pointer,dx/pos.width,dy/pos.height);
    if(pos.span)zoomCamera(focus,pointer.zoom*pointer.span/pos.span);
    dirty=true;wakeInput();
  }
};
surface.onpointercancel=surface.onlostpointercapture=e=>{
  if(contacts.delete(e.pointerId))anchor(true);
};
surface.onpointerup=e=>{
  if(!contacts.delete(e.pointerId))return;
  const click=!pointer.drag&&e.button===0;
  anchor(true);
  if(!click||!running())return;
  const p=pointIn(e,surface);
  ray.setFromCamera({x:2*p.x/p.width-1,y:1-2*p.y/p.height},camera);
  if(ray.ray.intersectPlane(floor,vec))go({x:clamp(vec.x,-7,7),z:clamp(vec.z,-5,5)});
};
function drag(e) {
  if(stickId!==e.pointerId)return;
  const r=pointIn(e,stick);
  const dx=r.x-r.width/2, dz=r.y-r.height/2;
  const scale=Math.max(r.width*.34,Math.hypot(dx,dz));
  analog={x:dx/scale,z:dz/scale,sprint:Math.hypot(dx,dz)>r.width*.53};
  wakeInput();
  const radius=stick.clientWidth*.33;
  stick.firstElementChild.style.transform='translate('+analog.x*radius+'px,'+analog.z*radius+'px)';
}
stick.onpointerdown=e=>{
  if(!running() || stickId!=null)return;
  stickId=e.pointerId;stick.setPointerCapture(stickId);drag(e);
};
stick.onpointermove=drag;
stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=e=>{
  if(e && e.pointerId!==stickId)return;
  analog=null;stickId=null;stick.firstElementChild.style.transform='';
};
