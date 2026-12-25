// Precompute room lighting on the floor once. The same texture works in the
// WebGL and software renderers and doesn't require a second scene pass.
import * as T from '../assets/vendor/three.js';

const hue=(c,a)=>c+Math.round(a*255).toString(16).padStart(2,'0');
function glow(ctx,x,y,rx,ry,color,amount) {
  ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
  const g=ctx.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,hue(color,amount));
  g.addColorStop(.45,hue(color,amount*.43));
  g.addColorStop(1,color+'00');
  ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
}

export function lightFloor(art,floor,night,warm,street,gym,strength=.52) {
  const {fixed,random}=art;
  const map=floor.material.map, surface=map.image, c=surface.getContext('2d');
  const W=surface.width,H=surface.height, sx=W/floor.scale.x, sz=H/floor.scale.y;
  c.save();c.translate(W/2,H/2);c.scale(sx,sz);
  c.fillStyle=night?'#05152890':warm?'#3017134a':'#11213450';
  c.fillRect(-12,-11,24,22);
  c.globalCompositeOperation='lighter';
  glow(c,-3.2,-2.3,5.8,5.2,warm?'#ffc180':'#68ccff',.33);
  glow(c,3.8,-2.8,4.7,5.8,night?'#5ef2de':'#ffcb90',.23);
  glow(c,1,2.75,5.5,4.8,warm?'#f7c593':'#98c6f4',.13);
  if(gym) {
    glow(c,-2.36,.64,3.9,4.3,'#ffae57',.34);
    glow(c,2.31,-.08,3,2.9,'#ffc07e',.18);
    // Late-night light through the gym's venetian blinds.
    c.save(); c.transform(1,0,.52,1,-6.5,-4.4);
    const stripe=c.createLinearGradient(0,0,0,9);
    stripe.addColorStop(0,'#6cd6ff29');stripe.addColorStop(1,'#50b6ff00');
    c.fillStyle=stripe;
    for(let x=0;x<4;x++)for(let z=0;z<21;z++)c.fillRect(x*1.12,z*.43,1.045,.196);
    c.restore();
  }
  // Cool sky and warm pools of reflected shop light on wet asphalt.
  if(street) {
    for(const side of [-1,1])for(let i=0;i<4;i++) {
      const x=side*(3.9+random()*6.9),z=(i-1.5)*3.04;
      glow(c,x,z,1.2,3.4,i%2?'#ffc286':'#7aabdf',night?.2:.12);
      for(let j=0;j<292;j++) {
        c.globalAlpha=random()*(night?.39:.23);
        c.fillStyle=i%2?'#ffc989':'#bbecff';
        c.fillRect(x+(random()+random()-1)*.74,z+random()*3.1-.86,.03+random()*.24,.006+random()*.014);
      }
      c.globalAlpha=1;
    }
  }
  // Glints in damp concrete, concentrated beneath the lights.
  if(night||street)for(const [x,z,color] of [[-4.4,-4.7,'#88e6ff'],[4.21,-4.2,'#8affd6'],
    [gym?-2.55:1.2,gym?-.3:-1,'#ffc782']]) {
    glow(c,x,z+1,.73,3.5,color,.2);
    for(let j=0;j<820;j++) {
      c.globalAlpha=random()*.18*(1-j/820);
      c.fillStyle=color;
      c.fillRect(x+(random()+random()-1)*.99,z+j*.0052,.018+random()*.171,.007+random()*.016);
    }
    c.globalAlpha=1;
  }
  c.restore();

  // Silhouette of raised objects projected from the overhead light.
  const cast=document.createElement('canvas');cast.width=W;cast.height=H;
  const k=cast.getContext('2d');
  k.translate(W/2,H/2);k.scale(sx,sz);k.fillStyle='#081225';
  const v=new T.Vector3();
  fixed.updateMatrixWorld(true);
  fixed.traverse(obj=>{
    if(!obj.isMesh||obj.material.map||obj.material.isMeshBasicMaterial)return;
    const {position}=obj.geometry.attributes;
    const mat=obj.matrixWorld;
    if(mat.elements[13]<.065 || mat.elements[13]>3.3 || Math.abs(mat.elements[14])>5.3)return;
    // Convex hull of the projected box/cylinder. No gaps or repeated darkening at joins.
    const points=[];
    const count=position.count;
    for(let j=0;j<count;j+=count>160?7:1) {
      v.fromBufferAttribute(position,j).applyMatrix4(mat);
      points.push([v.x+.49*v.y,v.z+.32*v.y]);
    }
    points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    const hull=[];
    for(let pass=0;pass<2;pass++) {
      const min=hull.length+2;
      for(const p of points) {
        while(hull.length>=min) {
          const a=hull.at(-2),b=hull.at(-1);
          if((b[0]-a[0])*(p[1]-a[1])>(b[1]-a[1])*(p[0]-a[0]))break;
          hull.pop();
        }
        hull.push(p);
      }
      hull.pop();points.reverse();
    }
    if(hull.length<3)return;
    k.beginPath();k.moveTo(...hull[0]);
    for(let i=1;i<hull.length;i++)k.lineTo(...hull[i]);
    k.closePath();k.fill();
  });
  c.save();c.filter='blur(3px)';c.globalAlpha=strength;c.drawImage(cast,0,0);c.restore();
  map.needsUpdate=true;
}

export function fixture(art,x,y,z,w,h,color,opacity) {
  const mat=art.paint('bloom'+color+opacity,256,128,c=>{
    glow(c,128,64,127,63,color,opacity);
  },false);
  mat.blending=T.AdditiveBlending;
  return art.sheet(art.fixed,mat,x,y,z,w,h);
}

// A small, soft projected shadow follows the animated joints, including the
// planted boot, on devices that don't expose GPU shadow maps.
export function actorShadow(art,actor,name,workLight=false,strength=1) {
  const m=art.paint('cast-'+name,192,192,()=>{},false);
  const sheet=art.sheet(art.fixed,m,0,.049,0,3.6,3.6,true);
  const c=m.map.image.getContext('2d');
  const v=new T.Vector3();
  m.map.generateMipmaps=false;m.map.minFilter=T.LinearFilter;
  m.opacity=.46*strength;
  let castX=.49,castZ=.32;
  function joint(node,up=0,forward=0) {
    v.set(0,up,forward).applyMatrix4(node.matrixWorld);
    return [v.x-sheet.position.x+castX*v.y,v.z-sheet.position.z+castZ*v.y];
  }
  function stroke(a,b,w) {
    c.lineWidth=w*actor.root.scale.x;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();
  }
  return ()=>{
    actor.root.updateMatrixWorld(true);
    const {x,z}=actor.root.position;
    if(workLight) {
      const dx=x+2.48,dz=z+.24,distance=Math.hypot(dx,dz);
      const weight=1-T.MathUtils.smoothstep(distance,.35,4.55);
      const scale=1.18*weight/Math.max(.76,distance);
      castX=.49*(1-weight)+dx*scale;
      castZ=.32*(1-weight)+dz*scale;
      m.opacity=(.44+.18*weight)*strength;
    }
    sheet.position.set(x+.51*castX,.049,z+.51*castZ);
    c.clearRect(0,0,192,192);c.save();
    c.translate(96,96);c.scale(192/3.6,192/3.6);
    c.lineCap='round';c.strokeStyle='#030814';
    stroke(joint(actor.body),joint(actor.body,.36),.43);
    stroke(joint(actor.head),joint(actor.head,.14),.29*actor.head.scale.x);
    for(const l of actor.limbs) {
      stroke(joint(l.shoulder),joint(l.elbow),.174);
      stroke(joint(l.elbow),joint(l.hand,-.08),.13);
      stroke(joint(l.thigh),joint(l.shin),.185);
      stroke(joint(l.shin),joint(l.foot),.157);
      stroke(joint(l.foot,-.061,-.03),joint(l.foot,-.061,.142),.149);
    }
    c.restore();
    // Soft penumbra away from the contact point, with a short dense shadow
    // directly under each boot that disappears as the foot lifts.
    c.save();
    c.globalCompositeOperation='destination-out';
    const fade=c.createLinearGradient(96-castX*27,96-castZ*27,96+castX*102,96+castZ*102);
    fade.addColorStop(0,'#0000');fade.addColorStop(1,'#000b');
    c.fillStyle=fade;c.fillRect(0,0,192,192);c.restore();
    for(const l of actor.limbs) {
      v.set(0,-.088,.036).applyMatrix4(l.foot.matrixWorld);
      const density=Math.max(0,1-Math.max(0,v.y-.04)*6);
      if(density)glow(c,96+(v.x-sheet.position.x)*53,96+(v.z-sheet.position.z)*53,11,8,'#000205',density);
    }
    m.map.needsUpdate=true;
  };
}

// A fan of light cut by the window mullions. The near and far edges of
// each beam sit at different depths, so furniture and people occlude it.
export function windowLight(art,x,z,w,night,warm) {
  const color=night?'#73dcff':warm?'#ffe19f':'#e8faff';
  const mat=art.paint('rays'+x,768,384,(c,W,H)=>{
    const direction=x<0?1:-1;
    for(let j=0;j<H;j++) {
      const t=j/H;
      const width=W*(.605+t*.14),left=(W-width)/2+(t-.45)*direction*.238*W;
      for(let column=0;column<4;column++){
        const edge=left+column*width/4,step=width/4;
        const grad=c.createLinearGradient(edge,0,edge+step,0);
        const strength=(1-t)**1.72*(night?.31:.2)*(.7+.26*Math.cos(column*1.98));
        for(const [offset,alpha] of [[0,0],[.075,.29],[.13,.85],[.37,.53],[.66,.82],[.78,.94],[.94,.34],[1,0]]) {
          grad.addColorStop(offset,hue(color,strength*alpha));
        }
        c.fillStyle=grad;c.fillRect(edge,j,step,1);
      }
    }
  },false);
  mat.blending=T.AdditiveBlending;
  const panel=art.sheet(art.fixed,mat,x+(x<0?.81:-.81),1.36,z+2.77,w*1.65,5.62);
  panel.rotation.x=-1.082;
  fixture(art,x,1.99,z+.36,w*1.46,1.83,color,.29);
  art.pool(x+(x<0?1.68:-1.68),.058,z+4.2,w*1.36,4.8,color,.106);
}

// Slow luminous dust in the shafts. No screen-space specks over menus.
export function particles(art,scene,night,gym) {
  const grains=[];
  for(const [color,num] of [[night?'#91edff':'#fbeec7',26],['#ffd492',14]]) {
    const mat=art.paint('dust'+color,32,32,c=>{
      glow(c,16,16,16,16,color,.44);
      glow(c,16,16,5,5,'#fffad9',1);
    },false);
    mat.blending=T.AdditiveBlending;
    for(let i=0;i<num;i++){
      const near=gym&&num===14;
      const x=near?-2.54+(art.random()-.5)*2:art.random()*12-6;
      const z=near?-.5+art.random()*2:art.random()*6-4.4;
      const size=(.045+art.random()**3*.092)*(near?1.16:1);
      const flake=art.sheet(scene,mat,x,art.random()*3,z,size,size);
      grains.push({flake,x,y:flake.position.y,r:art.random()*6.28,size});
    }
  }
  return t=>{
    for(const {flake,x,y,r,size} of grains) {
      const p=t*(.24+.041*r)+r;
      flake.position.x=x+.22*Math.sin(p);
      flake.position.y=.15+y+.14*Math.cos(p*.78);
      const scale=size*(.62+.37*Math.cos(p*2));
      flake.scale.set(scale,scale,1);
    }
  };
}
