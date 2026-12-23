// A single continuous face surface with a round jaw and softly tinted cheeks.
// Use the same profile for the eyelids and lips to keep them on the skin
// when the head turns toward the camera or dips during an inspection.
import * as T from '../assets/vendor/three.js';

const profile=[
  [-.087,.001,.003,.05],[-.084,.046,.052,.044],[-.078,.071,.076,.039],
  [-.066,.098,.095,.032],[-.052,.121,.109,.026],[-.034,.139,.12,.019],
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
  const skinTone=new T.Color('#ffe0c8'),blush=new T.Color('#ff8c95');
  const warmth=new T.Color('#ffbcaa'),shade=new T.Color();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const rose=cheeks(x,y)*T.MathUtils.smoothstep(z,.04,.085);
    p.setZ(i,z+.006*rose);
    const low=1-T.MathUtils.smoothstep(y,-.082,.027);
    shade.copy(skinTone).lerp(warmth,.24*low).lerp(blush,.98*rose);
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
  dot(128,128,128,blend(0,250,'#321e2c','#523349','#a66461'));
  dot(128,136,112,blend(20,220,'#bcb1ce','#fff5ed','#fffefe'));
  dot(128,128,104,'#192643');
  dot(128,132,97,blend(40,229,'#212443','#173956','#177f8f','#4de3da'));
  dot(128,110,76,blend(34,187,'#201329','#161d35','#203958'));
  for(let j=0;j<13;j++){
    const a=.25+j*.214;
    dot(128+Math.cos(a)*86,132+Math.sin(a)*85,2+j%3,'#adfff994');
  }
  dot(86,76,28,'#fffaff');
  dot(164,60,10,'#fff6ed');
  dot(107,173,8,'#c5fff5');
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
        const x=.061*d+u*.038;
        const y=.021+v*.0385*open+.008*(1-u*u)*(1-open)-.002*d*u;
        const z=front(x,y)+.00125+.008*open*(1-u*u-v*v);
        pos.setXYZ(i,x,y,z);
      }
      pos.needsUpdate=true;
    });
    art.oval(head,'#ffdbc1',d*.143,.01,-.002,.021,.033,.024);
    art.oval(head,'#ffa699',d*.152,.012,.004,.01,.02,.017);
    art.oval(head,'#ffce65',d*.145,-.014,.016,.009,.009,.009);
    const brow=art.oval(head,'#734445',d*.06,.080,front(.06,.08),.022,.004,.004);
    brow.rotation.set(0,d*.4,-d*.15);
    for(let k=0;k<2;k++) {
      const x=d*(.093+.011*k),y=-.025+.003*k;
      art.oval(head,'!#ffe6d3',x,y,front(x,y)+.0008,.0024-.0006*k,.0018,.0013);
    }
  }
  art.oval(head,'#ffb59e',0,-.008,.142,.0085,.0055,.005);
  art.oval(head,'!#ffedcc',-.001,-.006,.147,.0035,.0017,.0009);
  // Small tapered smile with a rose-coloured lower lip.
  const mouth=art.group(head,0,-.042,front(0,-.042)+.001);
  mouth.rotation.x=.19;
  art.form(mouth,'#924659',[
    [-.007,0,0],[-.006,.008,.002],[-.003,.012,.0026],[.001,.015,.0025],[.004,.013,.002],[.004,0,0]
  ]);
  art.oval(mouth,'#ff8e94',0,-.0035,.002,.008,.0029,.0012);
  for(const d of [-1,1])art.oval(mouth,'#914755',.014*d,.003,.0005,.005,.00175,.0017).rotation.z=.52*d;
  art.batch(mouth);
  let last=-1;
  return (t,weight)=>{
    const tick=(t+1.22)%4.16;
    const open=.052+.948*T.MathUtils.smoothstep(Math.abs(tick-.18),.022,.138);
    if(Math.abs(open-last)>.0001) {
      for(const update of lids)update(open);
      last=open;
    }
    mouth.scale.y=1+.22*Math.sin(t*1.82)*(1-weight);
  };
}
