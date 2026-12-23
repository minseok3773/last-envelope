// Original procedural props, character rig and materials for the walking scenes.
import * as T from '../assets/vendor/three.js';

export function studio(scene) {
  let seed=431;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  const materials=new Map(), geometries=new Set(), textures=new Set();
  const geom=g=>{ geometries.add(g);return g; };
  function group(parent=scene,x=0,y=0,z=0) {
    const g=new T.Group(); g.position.set(x,y,z); parent.add(g); return g;
  }
  const fixed=group();
  const block=new T.BoxGeometry(), ball=new T.SphereGeometry(1,16,12);
  const rod=new T.CylinderGeometry(1,1,1,18);
  function paint(key,w,h,draw,lit=true) {
    if (materials.has(key)) return materials.get(key);
    const c=document.createElement('canvas'); c.width=w; c.height=h;
    draw(c.getContext('2d',{willReadFrequently:key.startsWith('cast-')}),w,h);
    const map=new T.CanvasTexture(c);
    map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=4;
    textures.add(map);
    const type=lit?T.MeshLambertMaterial:T.MeshBasicMaterial;
    const mat=new type({map,transparent:true,alphaTest:.02,depthWrite:false});
    materials.set(key,mat);
    return mat;
  }
  function finish(color) {
    if (color.isMaterial) return color;
    if (!materials.has(color)) {
      const selfLit=color[0]==='!';
      const mat=selfLit ? new T.MeshBasicMaterial({color:color.slice(1)}) :
        new T.MeshPhongMaterial({color,shininess:22,specular:0x161c23});
      materials.set(color,mat);
    }
    return materials.get(color);
  }
  function finishCloth(color) {
    const key='cloth-'+color;
    if(!materials.has(key))materials.set(key,new T.MeshPhongMaterial({
      color,vertexColors:true,shininess:12,specular:0x10151d
    }));
    return materials.get(key);
  }
  function mesh(parent,geo,color,x,y,z,w,h,d) {
    const obj=new T.Mesh(geom(geo),finish(color));
    obj.position.set(x,y,z); obj.scale.set(w,h,d); parent.add(obj);return obj;
  }
  const box=(p,c,x,y,z,w,h,d)=>mesh(p,block,c,x,y,z,w,h,d);
  const oval=(p,c,x,y,z,w,h,d)=>mesh(p,ball,c,x,y,z,w,h,d);
  const cyl=(p,c,x,y,z,r,h)=>mesh(p,rod,c,x,y,z,r,h,r);
  const plane=new T.PlaneGeometry();
  function sheet(p,m,x,y,z,w,h,floor=false) {
    const s=mesh(p,plane,m,x,y,z,w,h,1);
    if(floor)s.rotation.x=-Math.PI/2;
    return s;
  }
  function sign(p,text,x,y,z,w,h,fg='#e3e8dd',bg='#203444',ground=false) {
    const key=JSON.stringify([text,fg,bg]);
    const m=paint(key,512,128,(ctx,a,b)=>{
      ctx.fillStyle=bg; ctx.fillRect(0,0,a,b);
      ctx.fillStyle=fg;ctx.font='bold 82px sans-serif';
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(text,a/2,b/2+2,468);
    },false);
    return sheet(p,m,x,y,z,w,h,ground);
  }
  function pool(x,y,z,w,d,color,opacity=1) {
    const key='pool'+color+opacity;
    const mat=paint(key,128,128,ctx=>{
      const grad=ctx.createRadialGradient(64,64,0,64,64,64);
      grad.addColorStop(0,color); grad.addColorStop(1,color+'00');
      ctx.fillStyle=grad; ctx.fillRect(0,0,128,128);
    },false);
    mat.opacity=opacity;
    if(color!=='#000000') mat.blending=T.AdditiveBlending;
    return sheet(fixed,mat,x,y,z,w,d,true);
  }
  const shade=(x,z,w,d)=>pool(x,.016,z,w,d,'#000000',.82);
  // Cross sections allow a tapered coat, folded trouser legs and fitted shoulders.
  function form(p,color,rings,power=1,n=16) {
    const verts=[], indices=[];
    const curve=x=>Math.sign(x)*Math.pow(Math.abs(x),power);
    rings.forEach(([y,rx,rz,offset=0,lateral=0],k)=>{
      for (let i=0;i<n;i++) {
        const a=i*2*Math.PI/n;
        verts.push(curve(Math.sin(a))*rx+lateral,y,curve(Math.cos(a))*rz+offset);
        if(k) {
          const b=(k-1)*n+i, c=(k-1)*n+(i+1)%n;
          indices.push(b,c,b+n,c,c+n,b+n);
        }
      }
    });
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    g.setIndex(indices); g.computeVertexNormals();
    return mesh(p,g,color,0,0,0,1,1,1);
  }
  // Batch opaque, static geometry by lighting model. Texture decals retain their own UVs.
  // Each articulated part gets its own local-space batch so joints still pivot.
  const batchMaterials=[];
  function batch(parent=fixed) {
    if(parent===fixed)parent.updateMatrixWorld(true);
    const buckets=[[],[]];
    function collect(m) {
      if(m.isMesh && !m.material.map) buckets[+!!m.material.isMeshBasicMaterial].push(m);
    }
    if(parent===fixed) parent.traverse(collect);
    else parent.children.forEach(collect);
    for(const [idx,items] of buckets.entries()) {
      if(!items.length)continue;
      const pos=[], norm=[], colors=[], ids=[];
      const v=new T.Vector3(), n=new T.Matrix3();
      for(const m of items) {
        const {position,normal}=m.geometry.attributes;
        m.updateMatrix();
        const transform=parent===fixed?m.matrixWorld:m.matrix;
        n.getNormalMatrix(transform);
        const offset=pos.length/3;
        for(let j=0;j<position.count;j++) {
          v.fromBufferAttribute(position,j).applyMatrix4(transform).toArray(pos,pos.length);
          v.fromBufferAttribute(normal,j).applyNormalMatrix(n).toArray(norm,norm.length);
          const tint=m.geometry.attributes.color;
          if(tint) {
            const base=m.material.color;
            colors.push(base.r*tint.getX(j),base.g*tint.getY(j),base.b*tint.getZ(j));
          } else m.material.color.toArray(colors,colors.length);
        }
        for(const id of m.geometry.index.array) ids.push(id+offset);
        m.removeFromParent();
      }
      const g=geom(new T.BufferGeometry());
      for(const [name,arr] of [['position',pos],['normal',norm],['color',colors]])
        g.setAttribute(name,new T.Float32BufferAttribute(arr,3));
      g.setIndex(ids);
      const mat=batchMaterials[idx]??=(idx ? new T.MeshBasicMaterial({vertexColors:true}) :
        new T.MeshPhongMaterial({vertexColors:true,shininess:25,specular:0x14191c}));
      materials.set('batch'+idx,mat);
      parent.add(new T.Mesh(g,mat));
    }
  }
  function dispose() {
    for(const item of [...materials.values(),...geometries,...textures])item.dispose();
    scene.clear();
  }
  return {mesh,box,oval,cyl,form,finish,finishCloth,group,paint,sheet,sign,shade,pool,fixed,batch,dispose,random};
}
