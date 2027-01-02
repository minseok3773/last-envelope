// Vehicle coordinates run from the nose (-X) to the tail (+X). Elliptical
// sections with changing centres give the bonnet, shoulders and glass their
// own profiles. All solid parts join the room's static geometry batches.
import * as T from '../assets/vendor/three.js';
import { fixture } from './fieldLight.js';

export function vehicle(art,x,z,{van=false,color='#425971',angle=0,parked=false}={}) {
  const {group,box,cyl,oval,fixed,mesh,shade,pool,sign}=art;
  const root=group(fixed,x,0,z);
  root.rotation.y=angle;
  // The van is the old, unwashed cargo van of the painted scene.
  const dark='#101a24',rubber='#151820',rim=van?'#737b7e':'#aabfcb';
  const paint=van?'#b9bab0':color,low=van?'#6f6a5d':paint;
  const body=new T.Color(paint),chrome='#a2baca';
  const line=(a,b,r,c)=>{
    const p=new T.Vector3(...a),q=new T.Vector3(...b);
    const center=p.clone().lerp(q,.5);
    const m=cyl(root,c,center.x,center.y,center.z,r,p.distanceTo(q));
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),q.sub(p).normalize());
  };
  const power=(num,p)=>Math.sign(num)*Math.pow(Math.abs(num),p);
  function shell(rows,basic=false,from=-9) {
    const vertices=[],colors=[],indices=[],steps=48;
    for(const [k,[height,cx,rx,rz,round,coat,shine=0]] of rows.entries()) {
      for(let i=0;i<steps;i++) {
        const t=i*Math.PI*2/steps;
        const a=power(Math.cos(t),round),b=power(Math.sin(t),round);
        vertices.push(cx+rx*a,height,rz*b);
        const light=.86+.14*Math.cos(t*2.4)+shine*(.65+.35*Math.sin(4*t));
        new T.Color(coat).multiplyScalar(light).toArray(colors,colors.length);
      }
    }
    for(let k=1;k<rows.length;k++)for(let i=0;i<steps;i++) {
      const u=(k-1)*steps+i,v=(k-1)*steps+(i+1)%steps;
      if(Math.min(vertices[3*u],vertices[3*v])>=from)indices.push(u,u+steps,v,v,u+steps,v+steps);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setIndex(indices);g.computeVertexNormals();
    mesh(root,g,basic?'!#ffffff':'#ffffff',0,0,0,1,1,1);
  }
  shell([
    [.18,0,1.95,.8,.31,dark],[.26,0,2.19,.924,.28,dark],
    [.33,0,2.21,.948,.26,'#394454'],[.37,0,2.205,.943,.27,low],
    [.43,0,2.206,.955,.26,low],[.72,.01,2.19,.959,.31,paint,.09],
    [.8,.016,2.184,.972,.32,paint,.34],[.854,.021,2.14,.964,.32,paint,.87],
    [.95,.082,2.046,.91,.33,paint,.21],[1.006,.16,1.837,.891,.31,paint,.59],
    [1.01,.16,.001,.001,.3,paint]
  ]);
  const top=van?1.88:1.506,cx=van?.308:.215;
  const glassBase=van?1.777:1.586,roof=van?1.52:.99;
  shell([
    [.957,cx,glassBase,.918,.275,dark],[1.019,cx,glassBase,.914,.27,chrome,.43],
    [1.043,cx,glassBase-.01,.903,.27,'#0f1a27'],
    [1.12,cx+.024,glassBase-(van?.044:.121),.881,.272,'#243748',.77],
    [top-.095,cx+.11,roof+.111,.802,.309,'#142839',.43],
    [top-.048,cx+.12,roof+.044,.79,.32,'#6e96aa',.26],
    [top-.03,cx+.12,roof+.012,.789,.325,dark]
  ],true);
  shell([
    [top-.056,cx+.119,roof+.095,.816,.318,paint],
    [top-.003,cx+.12,roof+.024,.794,.33,paint,.86],
    [top+.034,cx+.122,roof-.067,.739,.34,paint,.41],
    [top+.071,cx+.145,.021,.019,.3,body]
  ]);
  // Closed load space: glass in the cab only.
  if(van)shell([
    [1,cx,glassBase+.006,.921,.272,paint],[1.12,cx+.024,glassBase-.03,.899,.272,paint,.14],
    [top-.095,cx+.11,roof+.126,.82,.309,paint,.1],[top-.03,cx+.12,roof+.1,.814,.318,paint]
  ],false,cx-.01);
  for(const d of [-1,1]) {
    const panel=(c,u,y,v,w,h,l)=>box(root,c,u,y,d*v,w,h,l);
    const edge=(u,y,v,w,h,l,r,c)=>line([u,y,d*v],[w,h,d*l],r,c);
    // Sills, pillars, handles, split mirrors and continuous light strips.
    panel(dark,0,.295,.94,2.14,.085,.027);
    panel(chrome,0,.344,.957,2.16,.017,.012);
    panel(dark,.084,.659,.963,.012,.619,.009);
    edge(cx-glassBase+.21,1.015,.864,cx+.181-roof,top-.018,.745,.044,paint);
    edge(cx+glassBase-.186,1.007,.871,cx+roof-.015,top-.02,.746,.068,paint);
    edge(.09,1.012,.913,.132,top-.03,.794,.052,dark);
    for(const u of [-.12,.91]) {
      panel(dark,u,.796,.97,.228,.054,.023);
      panel(chrome,u,.81,.985,.195,.029,.026);
    }
    edge(-.946,1.032,.832,-.98,1.11,1.035,.037,dark);
    oval(root,paint,-.99,1.118,d*1.054,.139,.08,.115);
    oval(root,'#314654',-.928,1.117,d*1.057,.097,.061,.104);
    panel('!#fff1cd',-.995,1.115,1.164,.121,.013,.009);
    if(van) {
      // Sliding door, its rail and rust above the rear wheel.
      panel(dark,1.03,.655,.963,.012,.61,.009);
      panel(dark,1.5,.885,.944,.92,.02,.014);
      panel('#6a4630',1.37,.832,.965,.3,.034,.008);
      panel('#6a4630',1.86,.47,.938,.22,.07,.01);
    }
    const led=parked?'#a7b8c9':'!#edfbff',tail=parked?'#8d2f2c':'!#ff4f3e';
    edge(-2.156,.704,.421,-2.097,.763,.796,.072,dark);
    edge(-2.185,.748,.427,-2.118,.796,.788,.029,led);
    edge(-2.118,.796,.788,-1.853,.814,.946,.019,led);
    edge(-2.13,.785,.787,-2.13,.602,.793,.017,led);
    edge(2.203,.784,.385,2.153,.787,.802,.067,'#572029');
    edge(2.226,.806,.381,2.175,.811,.782,.032,tail);
    edge(2.174,.811,.782,1.902,.83,.945,.023,tail);
    panel(dark,2.147,.312,.64,.148,.093,.27);
    panel(chrome,2.213,.309,.64,.043,.063,.201);
    for(const i of [-1,1]) {
      const u=1.358*i;
      const wheel=(c,r,w,depth)=>cyl(root,c,u,.374,d*depth,r,w).rotation.x=Math.PI/2;
      wheel('#10161d',.428,.114,.933);
      wheel(rubber,.368,.23,.939);
      wheel('#242936',.323,.081,1.023);
      wheel(rim,.254,.041,1.055);
      wheel('#26313d',.228,.038,1.064);
      wheel('#536677',.164,.021,1.075);
      for(let j=0;j<10;j++) {
        const a=j*Math.PI/5;
        panel(j%2?rim:'#758995',u+.147*Math.sin(a),.374+.147*Math.cos(a),1.087,.037,.17,.018).rotation.z=-a+.16;
      }
      wheel(chrome,.079,.032,1.094);wheel(dark,.047,.014,1.116);
      const wx=x+u*Math.cos(angle)+d*.94*Math.sin(angle),wz=z-u*Math.sin(angle)+d*.94*Math.cos(angle);
      shade(wx,wz,1.24,.83);
    }
    if(!parked) {
      const flare=fixture(art,x-2.235,.74,z+d*.647,.91,.38,'#c3eeff',.64);
      flare.rotation.y=-Math.PI/2;
      pool(x-3.27,.028,z+d*.67,3.95,1.77,'#b3ddff',.27);
      pool(x+2.38,.027,z+d*.64,1.46,.77,'#ff5139',.24);
    }
  }
  box(root,dark,-2.185,.581,0,.072,.342,1.057);
  for(let j=0;j<6;j++)box(root,'#54606a',-2.226,.44+j*.051,0,.019,.012,1.041);
  box(root,chrome,-2.225,.762,0,.027,.046,1.048);
  box(root,'#262b35',2.187,.788,0,.053,.122,.904);
  box(root,parked?'#7d2526':'!#ce2730',2.218,.813,0,.02,.018,.806);
  for(const d of [-1,1]) {
    const plate=group(root,2.244*d,.538,0);
    plate.rotation.y=d*Math.PI/2;
    sign(plate,van?'91 가 4726':'27 마 6108',0,0,0,.491,.126,'#1e2c39','#d5ded9');
  }
  const shadow=shade(x,z,6.41,3.45);
  shadow.rotation.z=angle;
}
