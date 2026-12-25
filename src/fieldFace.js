// A single continuous face surface: full cheeks for charm, a squarer jaw and
// chin for strength.
// Use the same profile for the eyelids and lips to keep them on the skin
// when the head turns toward the camera or dips during an inspection.
import { ridge } from './fieldSculpt.js';
import * as T from '../assets/vendor/three.js';

const profile=[
  [-.113,.001,.003,.058],[-.11,.044,.05,.054],[-.099,.074,.079,.044],
  [-.081,.103,.1,.034],[-.06,.13,.113,.026],[-.036,.144,.122,.019],
  [-.014,.153,.129,.013],[.007,.154,.134,.008],[.03,.149,.136,.005],
  [.061,.147,.137,.003],[.098,.148,.137,.001],[.149,.143,.131,-.003],
  [.19,.131,.126,-.006],[.228,.098,.098,-.005],[.266,0,0,0]
];
function section(y) {
  let k=1;
  while(k<profile.length-1 && y>profile[k][0])k++;
  const a=profile[k-1],b=profile[k],t=T.MathUtils.clamp((y-a[0])/(b[0]-a[0]),0,1);
  return [1,2,3].map(i=>a[i]+(b[i]-a[i])*t);
}
const cheeks=(x,y)=>Math.exp(-(((Math.abs(x)-.092)/.041)**2+((y+.029)/.024)**2));
function front(x,y) {
  const [w,d,z]=section(y);
  return z+d*Math.sqrt(Math.max(0,1-(x/w)**2))+.006*cheeks(x,y);
}
function skin(art,head) {
  const rows=[];
  for(let i=1;i<profile.length;i++) {
    const a=profile[i-1][0],b=profile[i][0];
    for(let j=0;j<3;j++) {
      const y=a+(b-a)*j/3;
      rows.push([y,...section(y)]);
    }
  }
  rows.push(profile.at(-1));
  const face=art.form(head,'#ffffff',rows,1,56);
  const g=face.geometry,p=g.attributes.position;
  const tint=new T.BufferAttribute(new Float32Array(p.count*3),3);
  const skinTone=new T.Color('#f8d0a8'),blush=new T.Color('#ff8994');
  const warmth=new T.Color('#eeaa8c'),shade=new T.Color();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const rose=cheeks(x,y)*T.MathUtils.smoothstep(z,.04,.085);
    p.setZ(i,z+.006*rose);
    const low=1-T.MathUtils.smoothstep(y,-.082,.027);
    shade.copy(skinTone).lerp(warmth,.22*low).lerp(blush,.5*rose);
    tint.setXYZ(i,shade.r,shade.g,shade.b);
  }
  g.setAttribute('color',tint);
  g.computeVertexNormals();
}

function eyePaint(c,n) {
  const dot=(x,y,r,fill)=>{
    c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill();
  };
  const blend=(a,b,...stops)=>{
    const gradient=c.createLinearGradient(0,a,0,b);
    stops.forEach((color,i)=>gradient.addColorStop(i/(stops.length-1),color));
    return gradient;
  };
  c.scale(n/256,n/256);
  dot(128,128,128,blend(0,250,'#221923','#3c2426','#99574b'));
  dot(128,136,112,blend(20,220,'#bcb1ce','#fff5ed','#fffefe'));
  dot(128,128,104,'#291c23');
  dot(128,132,97,blend(40,229,'#291c27','#462931','#a65936','#ffd370'));
  dot(128,110,76,blend(34,187,'#170f1b','#201921','#402331'));
  for(let j=0;j<13;j++){
    const a=.25+j*.214;
    dot(128+Math.cos(a)*86,132+Math.sin(a)*85,2+j%3,'#ffd982b2');
  }
  dot(86,76,32,'#fffaff');
  dot(164,60,12,'#fff6ed');
  dot(107,173,8,'#7aeded');
  // Four-point catchlight.
  c.fillStyle='#fff2be';c.beginPath();c.moveTo(168,152);
  c.bezierCurveTo(171,171,173,174,191,178);
  c.bezierCurveTo(173,181,171,184,168,204);
  c.bezierCurveTo(165,184,162,181,145,178);
  c.bezierCurveTo(162,174,165,171,168,152);c.fill();
}

export function softFace(art,head) {
  skin(art,head);
  const iris=art.paint('detective-iris',256,256,eyePaint,false);
  const lash=art.finish('!#502b36');
  iris.transparent=false;
  iris.depthWrite=true;
  const lids=[];
  for(const d of [-1,1]) {
    const eye=new T.BufferGeometry();
    // Add concentric rings to keep the iris convex and the eyelid flush.
    const uv=[.5,.5],vertices=[0,0,0],indices=[];
    for(let ring=0;ring<5;ring++)for(let j=0;j<40;j++) {
      const radius=(ring+1)/5,a=j*2*Math.PI/40;
      uv.push(.5+.5*radius*Math.cos(a),.5+.5*radius*Math.sin(a));
      vertices.push(0,0,0);
      const i=1+ring*40+j,next=1+ring*40+(j+1)%40;
      if(ring===0)indices.push(0,i,next);
      else indices.push(i-40,i,next,next,next-40,i-40);
    }
    const pos=new T.Float32BufferAttribute(vertices,3);
    eye.setAttribute('position',pos);
    eye.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    eye.setIndex(indices);
    const mesh=art.mesh(head,eye,iris,0,0,0,1,1,1);
    mesh.frustumCulled=false;
    lids.push(open=>{
      // Only the curved lash line remains visible when the eyelids meet.
      mesh.material=open<.16?lash:iris;
      for(let i=0;i<pos.count;i++){
        const u=2*uv[2*i]-1,v=2*uv[2*i+1]-1;
        const x=.062*d+u*.0385;
        const y=.022+v*.0365*open*(v>0?.93:1)+.012*(1-u*u)*(1-open)-.003*d*u;
        const z=front(x,y)+.00125+.008*open*(1-u*u-v*v);
        pos.setXYZ(i,x,y,z);
      }
      pos.needsUpdate=true;
    });
    art.oval(head,'#f3c49c',d*.145,.006,.012,.023,.033,.023);
    art.oval(head,'#e58f7c',d*.155,.009,.023,.011,.02,.016);
    // Thick, nearly straight brows give the round eyes a determined look.
    const brow=[[21,66,3],[37,73,8.6],[60,80,9.4],[82,81,6.6],[101,73,0]];
    ridge(art,head,'#2a1d22',brow.map(([x,y,r])=>
      [x*d,y,1000*front(x*.001,y*.001)+1,r]),[d*.42,0,1],.79);
    for(const [x,y,r] of [[.084,-.029,.0028],[.096,-.026,.002],[.104,-.03,.0014]]){
      art.oval(head,'!#ffeadc',x*d,y,front(x,y)+.0008,r,r*.82,.0013);
    }
  }
  art.oval(head,'#eba47f',0,-.013,.142,.0125,.0075,.0085);
  art.oval(head,'!#fff1d6',-.001,-.0105,.1502,.003,.0016,.0009);
  // Keep the tips of the smile on the face as the chin rounds away.
  const mouth=art.group(head,0,-.047,front(0,-.047)+.001);
  mouth.rotation.x=.19;
  art.form(mouth,'#8a4238',[
    [-.011,0,0],[-.009,.011,.002],[-.004,.019,.003],[.001,.023,.0028],[.003,.022,.002],[.002,0,0]
  ]);
  art.oval(mouth,'#d98672',0,-.006,.0025,.012,.0028,.0012);
  for(const d of [-1,1])ridge(art,mouth,'#5c2f2b',[
    [d*15,-1,1,1.5],[d*26,1.5,-.5,2],[d*34,d>0?8:4,-2,.2]
  ],[0,0,1],1,6);
  art.batch(mouth);
  let last=-1;
  return (t,weight,inspect,greeting)=>{
    const tick=(t+1.22)%4.16;
    const blink=T.MathUtils.smoothstep(Math.abs(tick-.18),.022,.138);
    const open=.063+.937*blink*(1-greeting);
    if(Math.abs(open-last)>.0001) {
      for(const update of lids)update(open);
      last=open;
    }
    const smile=(1-weight)*(1-inspect)*Math.pow(.5+.5*Math.sin(t*1.51-.33),3);
    mouth.scale.set(.76+.12*smile+.18*greeting,(.76+.29*smile+.69*greeting)*(1-.66*inspect),1);
  };
}
