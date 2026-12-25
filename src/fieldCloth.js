// Continuous fabric across the joint. Both renderers use the same deformed
// positions and normals. Each ring bends about the neighbouring bone, so
// the outer elbow stretches instead of opening a seam between two meshes.
import * as T from '../assets/vendor/three.js';
const {clamp,smoothstep}=T.MathUtils;

export function cloth(art,bone,hinge,side,base,sleeve) {
  const rings=sleeve?[
    [-.263,.050,.052],[-.243,.061,.060],[-.223,.057,.060],[-.204,.067,.065],
    [-.158,.072,.066],[-.122,.075,.071],[-.065,.075,.071],[-.037,.072,.070],
    [-.019,.071,.069],[0,.072,.072],[.018,.074,.069],[.043,.074,.071],
    [.071,.08,.073],[.118,.079,.079],[.18,.086,.089],[.247,.087,.097],
    [.28,.082,.086],[.314,.072,.074],[.337,.043,.053],[.349,.002,.002]
  ]:[
    [-.362,.060,.069],[-.346,.071,.070],[-.315,.065,.065],[-.29,.073,.071],
    [-.256,.068,.067],[-.217,.071,.071],[-.163,.076,.076],[-.114,.077,.083],
    [-.081,.075,.08],[-.053,.069,.070],[-.032,.073,.077],[-.013,.074,.076],
    [.008,.071,.074],[.029,.072,.076],[.056,.078,.075],[.085,.077,.085],
    [.119,.082,.087],[.173,.087,.097],[.265,.095,.103],[.341,.099,.113],
    [.411,.097,.108],[.467,.083,.086],[.49,.008,.008]
  ];
  const offset=hinge.position.y;
  const mesh=art.form(bone,base,rings.map(([y,w,d])=>[y+offset,w,d]),.91);
  const geo=mesh.geometry, pos=geo.attributes.position;
  const n=pos.count/rings.length;
  const tint=new Float32Array(pos.count*3);
  const unit=new T.Vector3();
  for(let k=0;k<rings.length;k++) {
    const [y]=rings[k];
    const stiffness=Math.min(1,Math.abs(y)/.07)*Math.min(1,(rings.at(-1)[0]-y)*15);
    for(let j=0;j<n;j++) {
      const a=Math.PI*2*j/n,i=k*n+j;
      unit.fromBufferAttribute(pos,i);
      const seam=Math.cos(2*a);
      const crease=Math.cos(3*a+.85*k+side)*Math.sin(1.73*k+side*a);
      const ripple=.0048*crease*stiffness;
      const shade=.88+.12*crease+(.06*Math.cos(2.8*a))-.12*(seam<-.99);
      unit.x+=Math.sin(a)*ripple;
      unit.z+=Math.cos(a)*ripple;
      unit.y+=stiffness*.012*Math.sin(1.88*k+2*a+side);
      pos.setXYZ(i,unit.x,unit.y,unit.z);
      tint.set([shade,shade,shade],3*i);
    }
  }
  geo.setAttribute('color',new T.BufferAttribute(tint,3));
  mesh.material=art.finishCloth(base);
  const rest=pos.array.slice(),sin=new Float32Array(rings.length),cos=new Float32Array(rings.length);
  mesh.frustumCulled=false;
  let prev=NaN;
  return ()=>{
    const bend=hinge.rotation.x;
    if(Math.abs(prev-bend)<.0002)return;
    prev=bend;
    for(let k=0;k<rings.length;k++) {
      const f=1-smoothstep(rings[k][0],-.09,.09);
      sin[k]=Math.sin(bend*f);cos[k]=Math.cos(bend*f);
      const fullness=1+Math.abs(bend)*.046*4*f*(1-f);
      for(let j=k*n;j<(k+1)*n;j++) {
        const x=rest[j*3],y=rest[j*3+1]-offset,z=rest[j*3+2];
        pos.setXYZ(j,x*fullness,y*cos[k]-z*sin[k]+offset,y*sin[k]+z*cos[k]);
      }
    }
    pos.needsUpdate=true;
    geo.computeVertexNormals();
  };
}

// A tailored rain jacket flares over the hips. Its hem responds to
// stride and bends out of the way of the high knee when the detective runs.
export function jacket(art,body) {
  const hem=art.form(body,'#24384a',[
    [-.182,.218,.167,-.009],[-.177,.22,.171,-.01],[-.165,.218,.172,-.009],
    [-.15,.219,.17,-.009],[-.128,.217,.169,-.008],[-.098,.214,.158,-.006],
    [-.055,.209,.155],[.018,.205,.148],[.062,.21,.15]
  ],.84);
  const geo=hem.geometry,p=geo.attributes.position,rest=p.array.slice();
  return (phase,walk,run,squat)=>{
    for(let i=0;i<p.count;i++) {
      const x=rest[3*i],y=rest[3*i+1],z=rest[3*i+2],tail=clamp(-y/.23,0,1)**2;
      const ahead=Math.max(0,Math.cos(phase+.2)*Math.sign(x))*walk;
      const open=smoothstep(z,.012,.158);
      const lift=open*(.038+.07*ahead+.11*squat);
      const wind=tail*(.014*walk+.021*run+.011*walk*Math.sin(phase*2-.55));
      p.setXYZ(i,x*(1+tail*.066*walk),y+tail*lift,z-wind*(1-open)+tail*open*(ahead*.097+.147*squat));
    }
    p.needsUpdate=true;
    geo.computeVertexNormals();
  };
}
