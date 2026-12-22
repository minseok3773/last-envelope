// Rasterize the same world, rig and camera on systems without hardware 3D.
// Simpler diffuse light, texture sampling and a smaller moving frame keep input responsive.
import * as T from '../assets/vendor/three.js';

export function fieldCPU(canvas) {
  const ctx=canvas.getContext('2d',{alpha:false});
  const cache=new WeakMap();
  const view=new T.Matrix4(), m=new T.Matrix4(), normal=new T.Matrix3();
  const v=new T.Vector3(), color=new T.Color();
  const light=new T.Vector3(-.34,.9,.23).normalize();
  let width,height,depth,frame,pixels;
  const setSize=w=>{
    width=canvas.width=w;
    height=canvas.height=w*9/16;
    depth=new Float32Array(width*height);
    frame=ctx.createImageData(width,height);
    pixels=frame.data;
  };
  function texture(map) {
    if(!cache.has(map)) {
      const c=map.image;
      cache.set(map,c.getContext('2d').getImageData(0,0,c.width,c.height));
    }
    return cache.get(map);
  }
  function triangle(a,b,c,mat,tex) {
    // Evaluate barycentric coordinates at pixel centres, interpolating 1/z and uv/z.
    const ux=b.x-a.x,uy=b.y-a.y,vx=c.x-a.x,vy=c.y-a.y,det=ux*vy-uy*vx;
    if(det>=-.001)return;
    const x0=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x))), x1=Math.min(width,Math.ceil(Math.max(a.x,b.x,c.x)));
    const y0=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y))), y1=Math.min(height,Math.ceil(Math.max(a.y,b.y,c.y)));
    if(x0>=x1||y0>=y1)return;
    const da=vy/det,db=-uy/det;
    for(let y=y0;y<y1;y++) {
      const fy=y+.5-a.y,fx=x0+.5-a.x;
      let u=da*fx-vx*fy/det,vv=db*fx+ux*fy/det;
      for(let x=x0,i=y*width+x0;x<x1;x++,i++,u+=da,vv+=db) {
        const t=1-u-vv;
        if(t<0||u<0||vv<0)continue;
        const z=a.i*t+b.i*u+c.i*vv;
        if(z<=depth[i])continue;
        let r=a.r*t+b.r*u+c.r*vv, g=a.g*t+b.g*u+c.g*vv, bch=a.b*t+b.b*u+c.b*vv;
        let alpha=mat.opacity;
        if(tex) {
          const ix=Math.min(tex.width-1,Math.floor((a.u*t+b.u*u+c.u*vv)*tex.width/z));
          const iy=Math.min(tex.height-1,Math.floor((a.v*t+b.v*u+c.v*vv)*tex.height/z));
          const j=(iy*tex.width+ix)*4;
          r*=tex.data[j]/255;g*=tex.data[j+1]/255;bch*=tex.data[j+2]/255;
          alpha*=tex.data[j+3]/255;
          if(alpha<.01)continue;
        }
        if(mat.depthWrite)depth[i]=z;
        const k=i*4,keep=mat.blending===T.AdditiveBlending?1:1-alpha;
        pixels[k]=r*alpha+pixels[k]*keep;
        pixels[k+1]=g*alpha+pixels[k+1]*keep;
        pixels[k+2]=bch*alpha+pixels[k+2]*keep;
        pixels[k+3]=255;
      }
    }
  }
  function project(p) {
    const i=1/p.z;
    p.x=width*(.5+p.x*i*.5);
    p.y=height*(.5-p.y*i*.5);
    p.i=i;p.u*=i;p.v*=i;
    return p;
  }
  function drawMesh(obj,brightness) {
    const {material:mat,geometry:geo}=obj;
    const {position,normal:n,uv,color:cols}=geo.attributes;
    const tex=mat.map?texture(mat.map):null;
    m.multiplyMatrices(view,obj.matrixWorld);
    normal.getNormalMatrix(obj.matrixWorld);
    const e=m.elements,indices=geo.index.array, verts=[];
    for(let j=0;j<position.count;j++) {
      const x=position.getX(j),y=position.getY(j),z=position.getZ(j);
      const w=e[3]*x+e[7]*y+e[11]*z+e[15];
      const dx=e[0]*x+e[4]*y+e[8]*z+e[12];
      const dy=e[1]*x+e[5]*y+e[9]*z+e[13];
      const k=mat.isMeshBasicMaterial?1:brightness*(.69+.47*Math.max(0,v.fromBufferAttribute(n,j).applyNormalMatrix(normal).dot(light)));
      if(cols)color.fromBufferAttribute(cols,j);else color.copy(mat.color);
      color.convertLinearToSRGB().multiplyScalar(k*255);
      const p={x:dx,y:dy,z:w,u:tex?uv.getX(j):0,v:tex?1-uv.getY(j):0,r:color.r,g:color.g,b:color.b};
      if(w>=.09)project(p);
      verts.push(p);
    }
    for(let j=0;j<indices.length;j+=3) {
      const a=verts[indices[j]],b=verts[indices[j+1]],c=verts[indices[j+2]];
      if(a.i&&b.i&&c.i) {triangle(a,b,c,mat,tex);continue;}
      if(!a.i&&!b.i&&!c.i)continue;
      // Clip floors and long walls crossing the near plane before division.
      const poly=[];
      let p=c;
      for(const q of [a,b,c]) {
        if(!!p.i!==!!q.i) {
          const front=p.i?p:q, far=p.i?q:p;
          const k=(.09-far.z)/(front.z-far.z);
          const mix=(back,fwd)=>back+(fwd-back)*k;
          poly.push(project({x:mix(far.x,(front.x*2/width-1)*front.z),y:mix(far.y,(1-front.y*2/height)*front.z),
            z:.09,u:mix(far.u,front.u*front.z),v:mix(far.v,front.v*front.z),r:front.r,g:front.g,b:front.b}));
        }
        if(q.i)poly.push(q);
        p=q;
      }
      for(let k=2;k<poly.length;k++)triangle(poly[0],poly[k-1],poly[k],mat,tex);
    }
  }
  return {setSize,render(scene,camera) {
    scene.updateMatrixWorld();
    view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    depth.fill(0);
    const fog=scene.background.getHex();
    new Uint32Array(pixels.buffer).fill(0xff000000|(fog&255)<<16|(fog&0xff00)|(fog>>>16));
    const opaque=[],decals=[];
    scene.traverseVisible(o=>{if(o.isMesh)(o.material.transparent?decals:opaque).push(o);});
    const bright=scene.background.r<.05?.94:1.12;
    for(const list of [opaque,decals])for(const o of list)drawMesh(o,bright);
    ctx.putImageData(frame,0,0);
  }};
}
