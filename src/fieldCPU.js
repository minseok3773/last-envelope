// Rasterize the same world, rig and camera on systems without hardware 3D.
// Simpler diffuse light, texture sampling and a smaller moving frame keep input responsive.
import * as T from '../assets/vendor/three.js';

export function fieldCPU(canvas,portrait=false) {
  const ctx=canvas.getContext('2d',{alpha:portrait});
  const cache=new WeakMap(), vertexCache=new WeakMap();
  const view=new T.Matrix4(), m=new T.Matrix4(), normal=new T.Matrix3();
  const v=new T.Vector3(), color=new T.Color();
  const light=new T.Vector3(-.49,1,-.32).normalize();
  let width,height,depth,frame,pixels,near;
  const setSize=(w,h)=>{
    width=canvas.width=w;
    height=canvas.height=h;
    depth=new Float32Array(width*height);
    frame=ctx.createImageData(width,height);
    pixels=frame.data;
  };
  function texture(map,e) {
    let stored=cache.get(map);
    if(stored?.version!==map.version) {
      stored={version:map.version,levels:[]};
      cache.set(map,stored);
    }
    const c=map.image;
    let level=0;
    if(map.generateMipmaps && c.width>=128 && e[15]>.09) {
      // Pre-filter small details (chalk lines, signs, cloth patches and
      // concrete grain) over the footprint of a screen pixel. Quantise
      // the chosen level so most moving frames need no new bitmap.
      const projected=Math.hypot(e[0]*width,e[1]*height,e[3]*height*.62)*.5/e[15];
      const ratio=c.width*map.repeat.x/Math.max(1,projected);
      level=Math.min(4,Math.max(0,Math.floor(Math.log2(ratio)+.26)));
    }
    if(!stored.levels[level]) {
      let bitmap=c;
      if(level) {
        bitmap=document.createElement('canvas');
        bitmap.width=Math.max(1,c.width>>level);
        bitmap.height=Math.max(1,c.height>>level);
        const layer=bitmap.getContext('2d',{willReadFrequently:true});
        layer.imageSmoothingQuality='high';
        layer.drawImage(c,0,0,bitmap.width,bitmap.height);
      }
      const data=bitmap.getContext('2d').getImageData(0,0,bitmap.width,bitmap.height).data;
      stored.levels[level]={data,width:bitmap.width,height:bitmap.height};
    }
    return stored.levels[level];
  }
  function triangle(a,b,c,mat,tex) {
    // Evaluate barycentric coordinates at pixel centres, interpolating 1/z and uv/z.
    const ux=b.x-a.x,uy=b.y-a.y,vx=c.x-a.x,vy=c.y-a.y,det=ux*vy-uy*vx;
    if(det>=-.001)return;
    const x0=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x))), x1=Math.min(width,Math.ceil(Math.max(a.x,b.x,c.x)));
    const y0=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y))), y1=Math.min(height,Math.ceil(Math.max(a.y,b.y,c.y)));
    if(x0>=x1||y0>=y1)return;
    const da=vy/det,db=-uy/det;
    const {opacity,depthWrite}=mat,additive=mat.blending===T.AdditiveBlending;
    const tw=tex?tex.width:0,th=tex?tex.height:0,data=tex?.data;
    const {r:ar,g:ag,b:ab,u:au,v:av,i:ai}=a;
    const {r:br,g:bg,b:bb,u:bu,v:bv,i:bi}=b;
    const {r:cr,g:cg,b:cb,u:cu,v:cv,i:ci}=c;
    for(let y=y0;y<y1;y++) {
      // Only visit the covered scanline. A wall crossing the near plane
      // can span the viewport even when only a thin strip of it is visible.
      const fy=y+.5-a.y;
      let left=x0,right=x1;
      if(x1-x0>18) {
        const u0=-(da*a.x+vx*fy/det),v0=-db*a.x+ux*fy/det;
        if(da>0)left=Math.max(left,Math.floor(-u0/da));
        if(da<0)right=Math.min(right,Math.ceil(-u0/da));
        if(db>0)left=Math.max(left,Math.floor(-v0/db));
        if(db<0)right=Math.min(right,Math.ceil(-v0/db));
        if(da+db<0)left=Math.max(left,Math.floor((1-u0-v0)/(da+db)));
        if(da+db>0)right=Math.min(right,Math.ceil((1-u0-v0)/(da+db)));
      }
      if(left>=right)continue;
      const fx=left+.5-a.x;
      let u=da*fx-vx*fy/det,vv=db*fx+ux*fy/det;
      for(let x=left,i=y*width+left;x<right;x++,i++,u+=da,vv+=db) {
        const t=1-u-vv;
        if(t<0||u<0||vv<0)continue;
        const z=ai*t+bi*u+ci*vv;
        if(z<=depth[i])continue;
        let r=ar*t+br*u+cr*vv, g=ag*t+bg*u+cg*vv, blue=ab*t+bb*u+cb*vv;
        let alpha=opacity;
        if(data) {
          const inv=1/z;
          const ix=Math.min(tw-1,((au*t+bu*u+cu*vv)*tw*inv)|0);
          const iy=Math.min(th-1,((av*t+bv*u+cv*vv)*th*inv)|0);
          const j=(iy*tw+ix)*4;
          alpha*=data[j+3]/255;
          if(alpha<.01 || alpha<mat.alphaTest)continue;
          r*=data[j]/255;g*=data[j+1]/255;blue*=data[j+2]/255;
        }
        const k=i*4;
        if(depthWrite) {
          depth[i]=z;
          pixels[k]=r; pixels[k+1]=g; pixels[k+2]=blue;if(portrait)pixels[k+3]=255;
        } else {
          const keep=additive?1:1-alpha;
          pixels[k]=r*alpha+pixels[k]*keep;
          pixels[k+1]=g*alpha+pixels[k+1]*keep;
          pixels[k+2]=blue*alpha+pixels[k+2]*keep;
        }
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
  function drawMesh(obj,brightness,workLamp,eye) {
    const {material:mat,geometry:geo}=obj;
    const {position,normal:n,uv,color:cols}=geo.attributes;
    m.multiplyMatrices(view,obj.matrixWorld);
    const tex=mat.map?texture(mat.map,m.elements):null;
    let entry=vertexCache.get(obj);
    if(!entry) {
      const verts=Array.from({length:position.count},(_,j)=>({
        x:0,y:0,z:0,i:0,u:0,v:0,r:0,g:0,b:0,
        s:uv?uv.getX(j):0,t:uv?1-uv.getY(j):0,
      }));
      entry={verts,transform:new T.Matrix4().makeScale(0,0,0)};
      vertexCache.set(obj,entry);
    }
    // Static surfaces keep their lighting and vertex storage while the camera moves.
    const {verts,transform}=entry;
    const changed=obj.userData.actor || entry.revision!==position.version || !transform.equals(obj.matrixWorld);
    entry.revision=position.version;
    if(changed) {
      transform.copy(obj.matrixWorld);
      normal.getNormalMatrix(transform);
    }
    // Approximate the key and work lights on moving clothes and faces on
    // devices rendering without WebGL. Keep all static geometry cached.
    const e=m.elements,indices=geo.index.array;
    const moving=changed && obj.userData.actor;
    const world=transform.elements;
    let lx=0,ly=0,lz=0,power=0;
    let vx=0,vy=0,vz=1;
    if(moving&&!portrait) {
      vx=eye.x-world[12];vy=eye.y-world[13];vz=eye.z-world[14];
      const length=Math.max(.01,Math.hypot(vx,vy,vz));
      vx/=length;vy/=length;vz/=length;
    }
    if(moving && workLamp) {
      lx=-2.48-world[12];ly=1.44-world[13];lz=-.24-world[14];
      const distance=Math.max(.1,Math.hypot(lx,ly,lz));
      power=1.16*Math.max(0,1-distance/4.7)**2;
      lx/=distance;ly/=distance;lz/=distance;
    }
    for(let j=0;j<position.count;j++) {
      const p=verts[j],x=position.getX(j),y=position.getY(j),z=position.getZ(j);
      p.z=e[3]*x+e[7]*y+e[11]*z+e[15];
      p.x=e[0]*x+e[4]*y+e[8]*z+e[12];
      p.y=e[1]*x+e[5]*y+e[9]*z+e[13];
      p.u=tex?p.s*mat.map.repeat.x+mat.map.offset.x:p.s;p.v=p.t;p.i=0;
      if(changed) {
        let key=1,blue=0,amber=0;
        if(!mat.isMeshBasicMaterial) {
          v.fromBufferAttribute(n,j).applyNormalMatrix(normal);
          key=brightness*(.62+.6*Math.max(0,v.dot(light)));
          if(!tex) {
            blue=Math.max(0,.8*v.x+.51*v.y-.37*v.z);
            amber=Math.max(0,-v.x*.81+v.y*.24-.53*v.z);
            blue=blue*blue*blue; amber=amber*amber*amber;
            if(moving) {
              const glow=power*Math.max(0,lx*v.x+ly*v.y+lz*v.z);
              const facing=v.x*vx+v.y*vy+v.z*vz;
              const edge=Math.max(0,1-Math.abs(facing))**3;
              const fill=Math.max(0,.71*facing+.31*v.y+.21*(vz*v.x-vx*v.z));
              key+=(portrait?.163:.05+.21*fill)+.58*glow;
              blue+=edge*Math.max(0,v.x+v.y)*.9;
              amber+=edge*Math.max(0,-v.x+v.y)*.64;
              amber+=glow*1.4;
              blue*=1.26;
            }
          }
        }
        if(cols)color.fromBufferAttribute(cols,j).multiply(mat.color);else color.copy(mat.color);
        color.convertLinearToSRGB().multiplyScalar(key*255);
        p.r=color.r+blue*10+amber*47;
        p.g=color.g+blue*32+amber*28;
        p.b=color.b+blue*51+amber*12;
      }
      if(p.z>=near)project(p);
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
          const k=(near-far.z)/(front.z-far.z);
          const mix=(back,fwd)=>back+(fwd-back)*k;
          poly.push(project({x:mix(far.x,(front.x*2/width-1)*front.z),y:mix(far.y,(1-front.y*2/height)*front.z),
            z:near,u:mix(far.u,front.u*front.z),v:mix(far.v,front.v*front.z),r:front.r,g:front.g,b:front.b}));
        }
        if(q.i)poly.push(q);
        p=q;
      }
      for(let k=2;k<poly.length;k++)triangle(poly[0],poly[k-1],poly[k],mat,tex);
    }
  }
  return {setSize,render(scene,camera) {
    near=camera.near;
    scene.updateMatrixWorld();
    view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    depth.fill(0);
    const fog=scene.background.getHex();
    new Uint32Array(pixels.buffer).fill(portrait?0:0xff000000|(fog&255)<<16|(fog&0xff00)|(fog>>>16));
    const opaque=[],surfaces=[],decals=[];
    scene.traverseVisible(o=>{if(o.isMesh)(o.material.transparent?decals:o.material.map?surfaces:opaque).push(o);});
    const bright=scene.background.r<.05?.94:1.12;
    for(const list of [opaque,surfaces,decals])for(const o of list)drawMesh(o,bright,scene.userData.workLamp,camera.position);
    ctx.putImageData(frame,0,0);
  }};
}
