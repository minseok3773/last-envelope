// Sweep a soft, tapered ridge along a 3D path. The outward guide orients
// the flat side of each section. Model in millimetres in head-local space.
import * as T from '../assets/vendor/three.js';

export function ridge(art,parent,color,points,guide,depth=1,steps=12,sides=8) {
  const path=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)));
  const positions=[],indices=[],tint=[];
  const along=new T.Vector3(),side=new T.Vector3(),out=new T.Vector3();
  const anchor=new T.Vector3(...guide);
  const v=new T.Vector3(),tone=new T.Color(color);
  for(let i=0;i<=steps;i++){
    const t=i/steps,center=path.getPoint(t);
    const u=t*(points.length-1),k=Math.min(Math.floor(u),points.length-2);
    const radius=Math.max(.12,T.MathUtils.lerp(points[k][3],points[k+1][3],u-k));
    path.getTangent(t,along);
    side.crossVectors(along,anchor).normalize();
    out.crossVectors(side,along);
    for(let j=0;j<sides;j++){
      const a=j*2*Math.PI/sides;
      v.copy(center).addScaledVector(out,radius*depth*Math.cos(a))
        .addScaledVector(side,radius*Math.sin(a)).multiplyScalar(.001);
      positions.push(v.x,v.y,v.z);
      const value=.62+.38*Math.sin(Math.PI*t);
      tint.push(tone.r*value,tone.g*value,tone.b*value);
      if(i){
        const b=(i-1)*sides+j,c=(i-1)*sides+(j+1)%sides;
        indices.push(b,c,b+sides,c,c+sides,b+sides);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(tint,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return art.mesh(parent,geo,'#ffffff',0,0,0,1,1,1);
}
