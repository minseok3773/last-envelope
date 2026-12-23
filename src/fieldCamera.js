// A damped camera boom. Keep the orbit radius constant near walls, limiting
// the angle instead of abruptly shortening the arm or changing the lens.
import { MathUtils } from '../assets/vendor/three.js';
const {clamp,smoothstep}=MathUtils;
export const basePitch=.433;
export const lens=44;
export function cameraRig(player) {
  return {x:player.x,z:player.z,yaw:0,pitch:basePitch,zoom:1,pace:0,clearance:0,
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
  Object.assign(r.goal,{yaw:0,pitch:basePitch,zoom:1});
}
export function dragCamera(r,start,dx,dy) {
  r.goal.yaw=clamp(start.yaw-dx*3.55,-1.17,1.17);
  r.goal.pitch=clamp(start.pitch-dy*.94,.276,.71);
}
// Raise the boom smoothly when a prop crosses the sight line near the
// detective. Only nearby obstacles in front of the lens participate.
function requiredLift(r,blocks) {
  const u=Math.sin(r.bearing),v=Math.cos(r.bearing);
  let lift=0;
  for(const [x,z,w,h] of blocks) {
    const a=x-r.x,b=z-r.z;
    const along=a*u+b*v,side=Math.abs(a*v-b*u);
    const width=.5*(Math.abs(w*v)+Math.abs(h*u));
    const depth=.5*(Math.abs(w*u)+Math.abs(h*v));
    const edge=along-depth;
    const influence=(1-smoothstep(side,width-.07,width+.47))*
      smoothstep(along,.02,.44)*(1-smoothstep(edge,.5,2.35));
    lift=Math.max(lift,influence);
  }
  return lift;
}
export function advanceCamera(r,player,motion,blocks,dt,reduced) {
  if(reduced) {
    r.x=player.x;r.z=player.z;r.yaw=0;r.pitch=basePitch;
    r.zoom=1;r.pace=0;r.clearance=0;r.velocity={};
    resetCamera(r);
    return false;
  }
  let dirty=false;
  for(const key of ['yaw','pitch','zoom']) {
    if(follow(r,key,r.goal[key],key==='zoom'?14:18,dt))dirty=true;
  }
  // Ease into a small amount of lead along the actual direction of travel.
  const distance=Math.min(.36,motion.speed*.15)*motion.stride;
  if(follow(r,'x',player.x+Math.sin(motion.heading)*distance,14,dt))dirty=true;
  if(follow(r,'z',player.z+Math.cos(motion.heading)*distance,14,dt))dirty=true;
  if(follow(r,'pace',motion.run*motion.stride,6.2,dt))dirty=true;
  if(follow(r,'clearance',requiredLift(r,blocks),8,dt))dirty=true;
  return dirty;
}
function soften(angle,limit) {
  const blend=Math.min(.24,limit*.64),begin=limit-blend;
  if(angle<=begin)return angle;
  return begin+blend*Math.tanh((angle-begin)/Math.max(.0001,blend));
}
export function frameCamera(camera,r,study=0,point=null) {
  const low=point?.y<1.23;
  const x=clamp(r.x*.936,-6.03,6.03),z=clamp(r.z,-5.03,5.08);
  const dx=point?point.x-r.x:0,dz=point?point.z-r.z:0;
  const side=Math.sin(r.yaw)*dz-Math.cos(r.yaw)*dx;
  const orbit=point?.orbit??(side<0?-1:1);
  const pitch=clamp(r.pitch+.191*r.clearance+.036*r.pace+
    study*(low?.068:-.075),.252,.85);
  const radius=(7.02+.205*r.pace)*r.zoom*(1-.242*study);
  const arm=Math.cos(pitch)*radius;
  const arc=r.yaw+orbit*study*.32;
  // A higher shot needs extra clearance from the top of the side wall.
  const boundary=7.08-.91*smoothstep(radius*Math.sin(pitch),3.05,4.96);
  const limit=Math.asin(clamp((boundary-Math.sign(arc)*x)/arm,0,1));
  const yaw=Math.sign(arc)*soften(Math.abs(arc),limit);
  const s=Math.sin(yaw),c=Math.cos(yaw);
  const aim=1.16*(1-study),toward=.46*study/Math.max(1,Math.hypot(dx,dz));
  camera.position.set(x+arm*s,.59+Math.sin(pitch)*radius,z+arm*c);
  camera.lookAt(x-s*aim+dx*toward,.705-study*(low?.427:.156),z-c*aim+dz*toward);
  camera.updateMatrixWorld();
  // Use the view's actual heading for stick and keyboard after wall limits.
  r.bearing=Math.atan2(camera.matrixWorld.elements[8],camera.matrixWorld.elements[10]);
}
