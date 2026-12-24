// A single continuous face surface with a round jaw and softly tinted cheeks.
// Use the same profile for the eyelids and lips to keep them on the skin
// when the head turns toward the camera or dips during an inspection.
import { ridge } from './fieldSculpt.js';
import * as T from '../assets/vendor/three.js';

const profile=[
  [-.087,.001,.003,.05],[-.084,.055,.052,.044],[-.078,.083,.076,.039],
  [-.066,.11,.095,.032],[-.052,.128,.109,.026],[-.034,.142,.12,.019],
  [-.014,.148,.129,.013],[.007,.15,.134,.008],[.03,.149,.136,.005],
  [.061,.147,.137,.003],[.098,.148,.137,.001],[.149,.143,.131,-.003],
  [.19,.131,.126,-.006],[.228,.098,.098,-.005],[.266,0,0,0]
];
function section(y) {
  let k=1;
  while(k<profile.length-1 && y>profile[k][0])k++;
  const a=profile[k-1],b=profile[k],t=T.MathUtils.clamp((y-a[0])/(b[0]-a[0]),0,1);
  return [1,2,3].map(i=>a[i]+(b[i]-a[i])*t);
}
const cheeks=(x,y)=>Math.exp(-(((Math.abs(x)-.092)/.041)**2+((y+.025)/.025)**2));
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
  const skinTone=new T.Color('#ffd1a7'),blush=new T.Color('#fa8271');
  const beard=new T.Color('#54424a');
  const warmth=new T.Color('#ffbcaa'),shade=new T.Color();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const rose=cheeks(x,y)*T.MathUtils.smoothstep(z,.04,.085);
    p.setZ(i,z+.006*rose);
    const low=1-T.MathUtils.smoothstep(y,-.082,.027);
    // Feather the beard around the jaw, leaving both cheeks soft.
    const jaw=y+.059-.029*(1-T.MathUtils.smoothstep(z,.015,.111));
    const shadow=(1-T.MathUtils.smoothstep(jaw,-.024,.009))*T.MathUtils.smoothstep(z,-.018,.055);
    shade.copy(skinTone).lerp(warmth,.21*low).lerp(blush,.89*rose).lerp(beard,.91*shadow);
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
  dot(128,132,97,blend(40,229,'#291c27','#462931','#9d502b','#ffbf59'));
  dot(128,110,76,blend(34,187,'#170f1b','#201921','#402331'));
  for(let j=0;j<13;j++){
    const a=.25+j*.214;
    dot(128+Math.cos(a)*86,132+Math.sin(a)*85,2+j%3,'#ffd982b2');
  }
  dot(86,76,28,'#fffaff');
  dot(164,60,10,'#fff6ed');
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
        const x=.061*d+u*.039;
        const y=.026+v*.037*open+.009*(1-u*u)*(1-open)-.002*d*u;
        const z=front(x,y)+.00125+.008*open*(1-u*u-v*v);
        pos.setXYZ(i,x,y,z);
      }
      pos.needsUpdate=true;
    });
    art.oval(head,'#ffc498',d*.145,.006,.012,.023,.033,.023);
    art.oval(head,'#ec8d73',d*.155,.009,.023,.011,.02,.016);
    // The broad, softly lifted brows follow the changing curvature of his forehead.
    const feature=(tone,points,depth=1,steps=12)=>ridge(art,head,tone,
      points.map(([x,y,r,offset=1])=>[x*d,y,1000*front(x*.001,y*.001)+offset,r]),
      [d*.42,0,1],depth,steps);
    feature('#27202a',[[22,76,1],[38,81,8],[64,91,10],[82,91,8],[104,81,.1]],.72);
    feature('#38303a',[[34,82,0],[54,91,5],[73,94,4],[84,97,0]],.69,8);
    // A trim moustache above the smile and a little pepper on the chin.
    feature('#513436',[[.2,-20,1],[9,-20,4.3],[21,-21,4.5],[34,-26,2.3],[38,-30,0]],.8);
    feature('#493039',[[.1,-56,.7],[7,-56,3.1],[14,-55,1.8],[20,-53,0]],.85,8);
    for(let k=0;k<2;k++) {
      const x=d*(.092+.011*k),y=-.022+.003*k;
      art.oval(head,'!#ffe7cf',x,y,front(x,y)+.0008,.0024-.0006*k,.0018,.0013);
    }
    for(let k=0;k<6;k++){
      const x=12+k*12,y=-73+12*(k/5)**2+2*Math.sin(k*3.5);
      feature(k%2?'#a9968b':'#765d58',[[x,y,0,1.5],
        [x+1.1,y+2.8,1.1,1.5],[x+3,y+5,0,1.5]],.95,4);
    }
  }
  art.oval(head,'#ed9875',0,-.007,.142,.013,.009,.009);
  art.oval(head,'!#ffdac0',-.002,-.004,.1505,.004,.002,.001);
  // Keep the tips of the smile on the face as the chin rounds away.
  const mouth=art.group(head,0,-.035,front(0,-.035)+.001);
  mouth.rotation.x=.19;
  art.form(mouth,'#733937',[
    [-.011,0,0],[-.009,.011,.002],[-.004,.019,.003],[.001,.023,.0028],[.003,.022,.002],[.002,0,0]
  ]);
  art.oval(mouth,'#f18c7a',0,-.006,.0025,.012,.0033,.0012);
  for(const d of [-1,1])ridge(art,mouth,'#703539',[
    [d*16,-2,1,1.4],[d*22,1,0,2],[d*27,5,-.8,.15]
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
    const smile=(1-weight)*(1-inspect)*Math.pow(.5+.5*Math.sin(t*1.51-.33),4);
    mouth.scale.set(1+.16*smile+.12*greeting,(1+.4*smile+.53*greeting)*(1-.75*inspect),1);
  };
}
