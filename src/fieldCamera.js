// The goal and spring share an unwrapped yaw. Only the world-space bearing
// wraps, so dragging through north or reversing a swipe cannot flip the view.
import { MathUtils } from '../assets/vendor/three.js';
const {clamp,smoothstep}=MathUtils;
export const basePitch=.433;
export const lens=44;
export function cameraRig(player,street=false) {
  return {street,x:player.x,z:player.z,yaw:0,pitch:basePitch,zoom:1,pace:0,clearance:0,
    goal:{yaw:0,pitch:basePitch,zoom:1},velocity:{},bearing:0,unsaved:false};
}
// Exact solution of the critically damped spring for a constant target.
function follow(r,k,target,frequency,dt) {
  const v=r.velocity[k]||0,offset=r[k]-target;
  if(Math.abs(offset)<.00023 && Math.abs(v)<.001) {
    const changed=r[k]!==target;
    r[k]=target;r.velocity[k]=0;
    return changed;
  }
  const decay=Math.exp(-dt*frequency),c=v+offset*frequency;
  r[k]=target+(offset+c*dt)*decay;
  r.velocity[k]=(v-c*dt*frequency)*decay;
  return true;
}
export function resetCamera(r) {
  r.yaw=Math.atan2(Math.sin(r.yaw),Math.cos(r.yaw));
  r.velocity.yaw=0;
  Object.assign(r.goal,{yaw:0,pitch:basePitch,zoom:1});
}
export function dragCamera(r,start,dx,dy) {
  r.goal.yaw=start.yaw-dx*2*Math.PI;
  r.goal.pitch=clamp(start.pitch-dy*1.32,.20,1.22);
}
export function zoomCamera(r,zoom) {
  r.goal.zoom=clamp(zoom,.57,1.36);
}
// Raise the boom smoothly when a prop crosses the sight line near the
// detective. Only nearby obstacles in front of the lens participate.
function requiredLift(r,blocks) {
  const u=Math.sin(r.yaw),v=Math.cos(r.yaw);
  let lift=0;
  for(const [x,z,w,h,tall] of blocks) {
    const a=x-r.x,b=z-r.z;
    const along=a*u+b*v,side=Math.abs(a*v-b*u);
    const width=.5*(Math.abs(w*v)+Math.abs(h*u));
    const depth=.5*(Math.abs(w*u)+Math.abs(h*v));
    const edge=along-depth;
    const influence=(1-smoothstep(side,width-.07,width+.47))*
      smoothstep(along,.02,.44)*(1-smoothstep(edge,.5,2.35));
    // Broad, high obstacles (vans, shelters and shelving) need a steeper
    // line of sight than desks. Ease the correction out over several metres.
    const high=tall?(1-smoothstep(side,width-.18,width+.9))*
      smoothstep(along,0,.38)*(1-smoothstep(edge,0,4.4)):0;
    lift=Math.max(lift,.25*influence,.98*high);
  }
  return lift;
}
export function advanceCamera(r,player,motion,blocks,dt,reduced) {
  if(reduced) {
    const changed=r.x!==player.x || r.z!==player.z || r.pace!==0 ||
      r.yaw!==r.goal.yaw || r.pitch!==r.goal.pitch || r.zoom!==r.goal.zoom;
    Object.assign(r,r.goal,{x:player.x,z:player.z,pace:0,velocity:{}});
    r.clearance=requiredLift(r,blocks);
    return changed;
  }
  let dirty=false;
  for(const key of ['yaw','pitch','zoom']) {
    if(follow(r,key,r.goal[key],key==='zoom'?15:22,dt))dirty=true;
  }
  // Ease into a small amount of lead along the actual direction of travel.
  const distance=Math.min(.36,motion.speed*.15)*motion.stride;
  if(follow(r,'x',player.x+Math.sin(motion.heading)*distance,14,dt))dirty=true;
  if(follow(r,'z',player.z+Math.cos(motion.heading)*distance,14,dt))dirty=true;
  if(follow(r,'pace',motion.run*motion.stride,6.2,dt))dirty=true;
  if(follow(r,'clearance',requiredLift(r,blocks),8,dt))dirty=true;
  return dirty;
}
// Ease a little before the boom hits a wall. Round the intersection at
// corners, including near-parallel glancing angles along the room edges.
function softMin(a,b,k) {
  const d=Math.max(0,k-Math.abs(a-b));
  return Math.min(a,b)-d*d/(4*k);
}
function roomArm(x,z,s,c,wanted,street) {
  const side=street?12:7.25,back=street?13:10.18,front=street?10:5.22;
  const reach=(gap,d)=>{
    const margin=.09+.35*(1-smoothstep(gap,.2,2));
    return gap/Math.max(.001,-softMin(-d,0,margin));
  };
  const across=Math.min(reach(side-x,s),reach(side+x,-s));
  const along=Math.min(reach(back-z,c),reach(front+z,-c));
  const limit=softMin(across,along,Math.min(.94,across,along));
  return Math.max(.14,softMin(wanted,limit,Math.min(wanted*.62,2.35)));
}
export function frameCamera(camera,r,study=0,point=null) {
  const low=point?.y<1.23;
  const x=clamp(r.x,-7.05,7.05),z=clamp(r.z,-5,5);
  const dx=point?point.x-r.x:0,dz=point?point.z-r.z:0;
  const side=Math.sin(r.yaw)*dz-Math.cos(r.yaw)*dx;
  const orbit=point?.orbit??(side<0?-1:1);
  const pitch=clamp(r.pitch+r.clearance*(1-r.pitch*.48)+.036*r.pace+
    study*(low?.068:-.075),.18,1.32);
  const radius=(7.02+.205*r.pace)*r.zoom*(1-.242*study);
  const yaw=r.yaw+orbit*study*.32;
  const s=Math.sin(yaw),c=Math.cos(yaw);
  const wanted=Math.cos(pitch)*radius;
  const arm=roomArm(x,z,s,c,wanted,r.street);
  // Trade horizontal reach for height near the walls. Scale the look-ahead
  // with reach to keep the actor in frame even on a steep shot.
  const rise=Math.hypot(Math.sin(pitch)*radius,.62*(wanted-arm));
  const aim=Math.min(1.16,arm*.22)*(1-study);
  const toward=Math.min(.46,arm*.33)*study/Math.max(1,Math.hypot(dx,dz));
  camera.position.set(x+arm*s,.59+rise,z+arm*c);
  camera.lookAt(x-s*aim+dx*toward,.705-study*(low?.427:.156),z-c*aim+dz*toward);
  // On near-vertical views, cut away ceiling trim between the lens and
  // the player. Keep the floor, the head and the near side of the face.
  const tilt=rise/Math.hypot(arm,rise);
  const near=.23+Math.max(0,rise-1.21)*smoothstep(tilt,.70,.96);
  if(camera.near!==near) {
    camera.near=near;
    camera.updateProjectionMatrix();
  }
  camera.updateMatrixWorld();
  r.bearing=Math.atan2(camera.matrixWorld.elements[8],camera.matrixWorld.elements[10]);
}
