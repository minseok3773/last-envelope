// Shared locomotion for keyboard, stick, floor taps and investigations.
// Integrate steering in short steps so turns and braking also work at low FPS.
import { distance } from './fieldMap.js';
import { stepLength, actorScale } from './fieldActor.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const damp=(v,goal,k,dt)=>goal+(v-goal)*Math.exp(-k*dt);
export const angleDiff=(goal,from)=>Math.atan2(Math.sin(goal-from),Math.cos(goal-from));
const advance=(v,to,amount)=>v+clamp(to-v,-amount,amount);
// Walking tempo applies to both keyboard and stick. Navigation and sprint
// keep their original speeds, strides and timing.
const walkTempo=1.5;
export function manualMotion(length,angle,sprint=false) {
  const tempo=sprint?1:walkTempo;
  return {speed:Math.min(1,length)*(sprint?2.37:.98*tempo),angle,tempo};
}
export function locomotion(heading) {
  return {heading,tempo:1,speed:0,phase:Math.PI*.5,stride:0,run:0,lean:0,pivot:0,pivotPhase:0,spin:0,aim:heading};
}
export function move(m,pos,nav,path,input,dt) {
  const count=Math.ceil(dt*90);
  const h=dt/count;
  let dirty=false;
  for(let i=0;i<count;i++) {
    const point=path[0];
    const dist=point ? distance(pos,point) : 0;
    let requested=input.speed;
    if(point || requested)m.tempo=point?1:(input.tempo??1);
    if(point) {
      if(dist<.0001){path.shift();continue;}
      m.aim=Math.atan2(point.x-pos.x,point.z-pos.z);
      // Ease off before a tight corner, retain momentum along straight segments.
      const next=path[1];
      const bend=next ? Math.abs(angleDiff(Math.atan2(next.x-point.x,next.z-point.z),m.aim)) : Math.PI;
      const exit=next ? 1.87*Math.max(0,Math.cos(bend*.83)) : 0;
      requested=Math.min(1.87,Math.max(.22,Math.sqrt(13*dist+exit*exit)));
    } else if(input.angle!=null) m.aim=input.angle;

    let turn=angleDiff(m.aim,m.heading);
    if(Math.abs(turn)>3.11 && Math.abs(m.spin)>1 && turn*m.spin<0) {
      turn+=Math.sign(m.spin)*2*Math.PI;
    }
    // Ease into a pivot, then brake as the feet come into alignment.
    // A very fast reversal can change sign at pi, so keep the selected
    // turning side until the new direction is unambiguous.
    const desired=clamp(turn*9.5,-6.93,6.93);
    m.spin=advance(m.spin,desired,68*h);
    if(Math.abs(m.spin*h)>Math.abs(turn) || Math.abs(turn)<.001)m.spin=turn/h;
    const spin=m.spin;
    m.heading+=spin*h;
    // Lead with the head and shoulders. Plant and turn before a reversal.
    const alignment=Math.max(0,Math.cos(turn));
    const pace=requested*alignment;
    m.speed=advance(m.speed,pace,(pace>m.speed?6.5:11.9)*h*m.tempo);
    const step=Math.min(point?dist:Infinity,m.speed*h*(requested?alignment:1));
    // On manual turns, arc into the new bearing after planting the foot.
    // Navigation segments keep their pre-validated bearing around obstacles.
    const bearing=point?m.aim:requested?m.aim-.38*turn*alignment:m.heading;
    const x=pos.x,z=pos.z;
    if(step>0) {
      if(point) {
        pos.x+=(point.x-x)*step/dist;
        pos.z+=(point.z-z)*step/dist;
        if(step===dist) {
          path.shift();
          if(!path.length)m.speed=0;
        }
      } else {
        const nx=x+Math.sin(bearing)*step,nz=z+Math.cos(bearing)*step;
        if(nav.free(nx,z))pos.x=nx;
        if(nav.free(pos.x,nz))pos.z=nz;
      }
    }
    const delta=Math.hypot(pos.x-x,pos.z-z),speed=delta/h;
    // Select the pose from unscaled speed. Phase below follows actual
    // distance, so faster walking adds steps without blending into a run.
    const localSpeed=speed/(actorScale*m.tempo);
    const amount=speed<.001?0:clamp(localSpeed/1.48,0,1);
    const wasMoving=m.stride>0 || m.pivot>0 || Math.abs(m.lean)>.001;
    m.run=damp(m.run,clamp((localSpeed-1.76)/1.9,0,1),11,h);
    m.stride=advance(m.stride,amount,(amount>m.stride?7.5:5.2)*h);
    if(amount>0) {
      // A small step at low stick pressure should not take several seconds.
      m.phase=(m.phase+Math.PI*delta/(actorScale*stepLength(m.run)*Math.max(.23,amount)))%(2*Math.PI);
    }
    m.lean=damp(m.lean,clamp(turn*.76+spin*.047,-1,1),14,h);
    m.pivot=advance(m.pivot,Math.min(1,Math.abs(spin)*.16)*(1-amount),10*h);
    m.pivotPhase=(m.pivotPhase+Math.abs(spin)*h*2.45)%(2*Math.PI);
    if(amount || wasMoving || Math.abs(turn)>.0001 || m.stride || m.pivot)dirty=true;
    if(m.stride===0 && !amount) {m.run=0;m.phase=Math.PI*.5;}
  }
  return dirty;
}
