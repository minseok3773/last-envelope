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
    draw(c.getContext('2d'),w,h);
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
  function form(p,color,rings) {
    const verts=[], indices=[], n=16;
    rings.forEach(([y,rx,rz,offset=0],k)=>{
      for (let i=0;i<n;i++) {
        const a=i*2*Math.PI/n;
        verts.push(Math.sin(a)*rx,y,Math.cos(a)*rz+offset);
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
  function batch() {
    fixed.updateMatrixWorld(true);
    const buckets=[[],[]];
    fixed.traverse(m=>{
      if(m.isMesh && !m.material.map) buckets[+!!m.material.isMeshBasicMaterial].push(m);
    });
    for(const [idx,items] of buckets.entries()) {
      if(!items.length)continue;
      const pos=[], norm=[], colors=[], ids=[];
      const v=new T.Vector3(), n=new T.Matrix3();
      for(const m of items) {
        const {position,normal}=m.geometry.attributes;
        n.getNormalMatrix(m.matrixWorld);
        const offset=pos.length/3;
        for(let j=0;j<position.count;j++) {
          v.fromBufferAttribute(position,j).applyMatrix4(m.matrixWorld).toArray(pos,pos.length);
          v.fromBufferAttribute(normal,j).applyNormalMatrix(n).toArray(norm,norm.length);
          m.material.color.toArray(colors,colors.length);
        }
        for(const id of m.geometry.index.array) ids.push(id+offset);
        m.removeFromParent();
      }
      const g=geom(new T.BufferGeometry());
      for(const [name,arr] of [['position',pos],['normal',norm],['color',colors]])
        g.setAttribute(name,new T.Float32BufferAttribute(arr,3));
      g.setIndex(ids);
      const mat=idx ? new T.MeshBasicMaterial({vertexColors:true}) :
        new T.MeshPhongMaterial({vertexColors:true,shininess:25,specular:0x14191c});
      materials.set('batch'+idx,mat);
      fixed.add(new T.Mesh(g,mat));
    }
  }
  function dispose() {
    for(const item of [...materials.values(),...geometries,...textures])item.dispose();
    scene.clear();
  }
  return {box,oval,cyl,form,group,paint,sheet,sign,shade,pool,fixed,batch,dispose,random};
}

const outfits={
  detective:['#264263','#172a43','#323840'], officer:['#e2eae6','#c6d6dd','#e2e8ee'],
  owner:['#33455b','#172835','#777b7e'], witness:['#856960','#453f47','#362722'],
  yunju:['#999797','#49434a','#241f21'], staff:['#9dbf9a','#3a4e55','#392e29'],
  worker:['#7b7862','#41484a','#201e20'], books:['#435674','#3a3e4c','#292323'],
};

export function character(art,parent,kind='detective') {
  const {group,box,cyl,oval,sign,form}=art;
  const police=kind==='detective', hood=kind==='officer';
  const [coat,pants,hair]=outfits[kind], skin=hood?'#c6a58e':'#dba985';
  const root=group(parent), body=group(root,0,.93,0), head=group(body,0,.64,0);
  const waist=kind==='worker'?.208:.168;
  form(body,coat,[[-.125,0,0],[-.12,waist+.04,.146],[-.04,waist+.035,.14],
    [.06,waist+.023,.136],[.27,waist+.05,.155],[.43,.254,.145],[.48,.224,.134],[.53,.108,.098]]);
  cyl(body,skin,0,.565,0,.079,.16);
  cyl(body,coat,0,.52,0,.123,.106);
  box(body,'#18202b',0,.186,.15,.014,.58,.01);
  for(const dir of [-1,1]) {
    box(body,coat,dir*.143,.034,.128,.095,.138,.029).rotation.z=dir*.22;
    box(body,'#16202b',dir*.14,.076,.151,.09,.012,.008);
    oval(head,skin,dir*.131,.09,0,.033,.049,.03);
    oval(head,'#25232a',dir*.054,.109,.128,.015,.01,.009);
    box(head,hair,dir*.051,.136,.127,.059,.012,.014).rotation.z=dir*.1;
  }
  form(head,skin,[[-.06,.035,.056,.038],[-.027,.09,.109,.022],[.075,.135,.141],
    [.16,.136,.132],[.23,.101,.098],[.245,0,0]]);
  oval(head,skin,0,.066,.137,.024,.03,.022);
  box(head,'#8a5346',0,.017,.129,.06,.009,.005);
  oval(head,hair,0,.192,-.018,.152,.111,.163);
  oval(head,hair,0,.106,-.069,.144,.13,.099);
  if(hood) {
    oval(head,hair,0,.135,-.035,.183,.219,.172);
    box(head,'#e6eeee',0,.04,.13,.226,.114,.057);
  } else {
    for(let i=-3;i<=3;i++) {
      const lock=oval(head,hair,.039*i,.183+.01*Math.cos(i),.083,
        .035,.066,.048);
      lock.rotation.z=police?-.36:.4;
    }
    if(['witness','books','staff','yunju'].includes(kind))
      oval(head,hair,0,.025,-.112,.16,.211,.116);
  }
  if(police) {
    box(body,'#182332',0,.304,-.149,.39,.188,.022);
    sign(body,'경 찰',0,.334,-.162,.342,.119,'#ffffff','#172538').rotation.y=Math.PI;
    sign(body,'POLICE',0,.247,-.163,.26,.065,'#d5ebff','#172538').rotation.y=Math.PI;
    box(body,'#bf9955',-.125,.29,.139,.073,.092,.015);
    cyl(body,'#171f28',0,-.022,0,.212,.07).scale.z=.157;
    box(body,'#141f28',.205,.006,-.07,.095,.168,.088);
    box(body,'#141f28',-.208,.385,-.083,.084,.146,.06);
    cyl(body,'#0d151e',-.208,.526,-.083,.01,.153);
    for(const d of [-1,1])box(body,'#6284a0',d*.177,.413,-.123,.112,.022,.04);
  }
  const limbs=[];
  for(const sign of [-1,1]) {
    const shoulder=group(body,sign*.248,.404,0);
    oval(shoulder,coat,0,-.075,0,.094,.175,.094);
    const elbow=group(shoulder,0,-.22,0);
    form(elbow,coat,[[-.268,.06,.06],[-.235,.069,.069],[-.085,.081,.084],[0,.074,.078],[.069,0,0]]);
    cyl(elbow,pants,0,-.258,0,.06,.05);
    oval(elbow,police?'#222d36':skin,0,-.326,.006,.056,.09,.053);
    shoulder.rotation.z=sign*.13;
    if(police) {
      cyl(shoulder,'#ba974e',0,-.079,0,.097,.024);
      cyl(shoulder,'#10253e',0,-.102,0,.096,.022);
    }
    const thigh=group(root,sign*.107,.895,0);
    form(thigh,pants,[[-.444,.079,.079],[-.38,.085,.095],[-.29,.085,.092],[-.12,.102,.109],[0,.102,.11],[.048,0,0]]);
    const shin=group(thigh,0,-.409,0);
    form(shin,pants,[[-.4,.078,.085],[-.354,.072,.074],[-.16,.085,.094,-.01],[-.037,.076,.082],[.03,.077,.081],[.073,0,0]]);
    const foot=group(shin,0,-.398,0);
    box(foot,'#0c1016',0,-.057,.041,.154,.046,.278);
    oval(foot,'#24252a',0,-.01,.053,.082,.064,.149);
    cyl(foot,'#191e23',0,.035,0,.078,.117);
    limbs.push({shoulder,elbow,thigh,shin,foot,sign});
  }
  function pose(phase=0,stride=0,time=0) {
    body.position.y=.93+.009*Math.sin(time*2.6)+.028*stride*Math.cos(2*phase);
    body.rotation.x=stride*.1;
    body.rotation.y=.097*Math.cos(phase)*stride;
    head.rotation.y=.05*Math.sin(time*.9)-body.rotation.y;
    for(const l of limbs) {
      const swing=l.sign*Math.sin(phase)*stride;
      const bend=Math.max(0,-l.sign*Math.cos(phase))*stride;
      l.shoulder.rotation.x=.075+.48*swing;
      l.elbow.rotation.x=-.26-stride*.4;
      l.thigh.rotation.x=-.53*swing-.33*bend;
      l.shin.rotation.x=.06+.85*bend;
      l.foot.rotation.x=-l.thigh.rotation.x-l.shin.rotation.x+.38*bend;
    }
  }
  pose();
  return {root,pose};
}
