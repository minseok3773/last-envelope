import * as T from '../assets/vendor/three.js';
import { vehicle as buildVehicle } from './fieldVehicle.js';
import { studio } from './fieldArt.js';
import { character } from './fieldActor.js';
import { lightFloor, actorShadow, fixture, windowLight, particles } from './fieldLight.js';
import { gymDetails, weather, displaySurface } from './fieldDetail.js';
import { patina, skyline, wallBase, outside } from './fieldSurfaces.js';
import { materialDetail } from './fieldMaterials.js';
import { navigation } from './fieldMap.js';

// The hardware renderer adds real shadows, so paint fainter ones there.
export function buildField(sc,cinematic=false) {
  const scene=new T.Scene();
  const art=studio(scene);
  const {box,cyl,oval,group,paint,sign,sheet,shade,pool,random,fixed:f}=art;
  const blocks=[],windows=[];
  const bg=sc.bg, night=sc.bgOpts?.night || ['gym','car','motel','store','rainStation'].includes(bg);
  const street=['rainStation','river','training'].includes(bg);
  const warm=sc.bgOpts?.warm || ['bookshop','bookstore','home','restaurant','eunha'].includes(bg);
  const wallTone={
    store:'#a5ccc8',restaurant:'#ae6745',home:'#dfc3a0',eunha:'#d0cdb7',bookshop:'#7c9482',
    bookstore:'#be976d',broker:'#89999b',motel:'#644952',printshop:'#78a6a4',
    interview:'#779498',car:'#4b535f',office:night?'#33465f':'#8fa8b6'
  }[bg]||(night?'#526776':'#b6c8cc');
  const steel='#485b64', dark='#1c2934', silver='#97a9b5', wood=warm?'#a6764f':'#695747';
  const add=(...args)=>box(f,...args), pole=(...args)=>cyl(f,...args);
  function solid(x,z,w,d,tall=false) { blocks.push([x,z,w,d,tall]); shade(x,z,w*1.68+.45,d*1.85+.45); }
  function light(x,y,z,color,intensity,range=9) {
    const l=new T.PointLight(color,intensity,range,1.65);
    l.position.set(x,y,z);scene.add(l);
    pool(x,.012,z,4.9,4.3,color,.115);
    return l;
  }
  const bystanders=[];
  function person(x,z,kind,rotation=0) {
    const actor=character(art,scene,kind);
    actor.root.position.set(x,0,z); actor.root.rotation.y=rotation;
    bystanders.push({actor,rotation,x,z,cast:actorShadow(art,actor,bystanders.length,false,cinematic?.4:1)});
    solid(x,z,.63,.55);
  }
  scene.userData.workLamp=bg==='gym';
  scene.background=new T.Color(night?'#0e1c2b':warm?'#cab598':'#8ba8b8');
  scene.fog=new T.FogExp2(night?0x102132:warm?0xbeab96:0x9fb9c4,night?.035:.023);
  scene.add(new T.HemisphereLight(night?0xb3d5fa:0xe6f3ff,warm?0xaf8560:0x758392,night?1.09:1.7));
  const sun=new T.DirectionalLight(warm?0xffe1b2:0xe0f4ff,night?1.2:1.63);
  sun.position.set(-5,8,-3);scene.add(sun);
  light(-3.35,3,-1,warm?'#ffce93':'#85dfff',night?14:10);
  light(3.5,2.9,-3,warm?'#ffeab5':'#ffc989',night?17:10);
  const fill=light(1.8,4,4,night?'#c1daff':'#e4f7ff',8);

  function texture(name,base,kind) {
    const mat=paint(name,1536,kind==='wall'?512:1280,(ctx,w,h)=>{
      ctx.fillStyle=base; ctx.fillRect(0,0,w,h);
      const plank=kind==='wood',wall=kind==='wall';
      const step=plank?40:wall?256:128;
      if(!street)for(let y=0;y<h;y+=step) {
        const dx=plank?331:step;
        for(let x=plank?-Math.floor(random()*340):0;x<w;x+=dx) {
          ctx.fillStyle='rgba(255,255,255,'+random()*.057+')';
          ctx.fillRect(x,y,dx,step);
          ctx.strokeStyle=wall?'#090f1526':'#090f1536';ctx.lineWidth=2;
          ctx.strokeRect(x,y,dx,step);
          ctx.strokeStyle='#ffffff19';ctx.lineWidth=1;
          ctx.strokeRect(x+2,y+2,dx-4,step-4);
        }
      }
      for(let i=0;i<34000;i++) {
        ctx.fillStyle=random()>.52?'#ffffff0c':'#00000018';
        ctx.fillRect(random()*w,random()*h,plank?random()*84:random()*4,wall?random()*9:random()*3);
      }
      weather(ctx,w,h,kind,night,random);
      if(!plank)patina(ctx,w,h,wall,night,random);
      if(wall&&bg!=='gym'&&bg!=='motel') {
        ctx.fillStyle=wallTone+'85';ctx.fillRect(0,0,w,h);
        if(warm) {
          for(let i=0;i<w;i+=18) {
            ctx.fillStyle='#150b0837';ctx.fillRect(i,0,4,h);
            ctx.fillStyle='#ffeaba28';ctx.fillRect(i+4,0,2,h);
          }
        }
        const bounce=ctx.createLinearGradient(0,0,0,h);
        bounce.addColorStop(0,'#0a152875');bounce.addColorStop(.36,warm?'#ffe5bb26':'#d7eeff21');
        bounce.addColorStop(1,'#09112164');ctx.fillStyle=bounce;ctx.fillRect(0,0,w,h);
      }
      const grad=ctx.createRadialGradient(w*.5,h*.44,w*.15,w*.5,h*.5,w*.68);
      grad.addColorStop(0,'#00000000');grad.addColorStop(1,'#050e19a8');
      ctx.fillStyle=grad; ctx.fillRect(0,0,w,h);
    });
    mat.transparent=false;mat.depthWrite=true;
    if(kind==='wall')materialDetail(mat,'wall',3,1,night?.63:.36);
    else if(kind==='wood')materialDetail(mat,'wood',3,3,.66);
    else materialDetail(mat,street?'road':'floor',3,3,street?.68:night?.36:.28);
    return mat;
  }
  const floor=sheet(f,texture('floor',street?'#394755':warm?'#936849':night?'#465563':'#758996',warm?'wood':'tile'),0,0,0,street?24:15.4,street?(bg==='river'?11.3:22):13,true);
  function wall(x,z,width,angle=0) {
    const g=group(f,x,0,z); g.rotation.y=angle;
    sheet(g,texture('wall',wallTone,'wall'),0,2.35,0,width,4.7);
    wallBase(art,g,width,night,warm);
    if(bg==='car'||bg==='store'||bg==='office') {
      const stripe=bg==='car'?'#d39b37':bg==='store'?'#10b7a0':'#215774';
      box(g,stripe,0,1.37,.038,width,.23,.032);
      box(g,bg==='store'?'!#ffaf43':silver,0,1.58,.038,width,.05,.034);
    }
    for(const y of [.09,1.16,4.12])box(g,dark,0,y,.06,width,.11,.09);
    for(let i=-width/2+.1;i<width/2;i+=width/5)box(g,steel,i,2.21,.09,.145,4.42,.15);
    box(g,'#132332',0,4.56,.08,width,.3,.32);
  }
  // Continue the floor and side walls beyond the walkable rectangle so a
  // wide oblique shot never reveals the edge of the set. Keep the original
  // floor's texture coordinates intact (its light bake is in world space).
  const floorDepth=floor.scale.y;
  const apron=sheet(f,floor.material,0,0,floorDepth,floor.scale.x,floorDepth,true);
  apron.rotation.z=Math.PI;
  if(!street) {
    wall(0,-5.53,15.4);
    wall(0,10.83,15.4,Math.PI);
    wall(-7.69,.74,12.54,Math.PI/2);
    wall(7.69,.74,12.54,-Math.PI/2);
    for(const d of [-1,1]) {
      wall(7.69*d,13.28,12.54,-d*Math.PI/2);
      add('#15273a',7.87*d,8.39,7,.47,7.56,25.1);
    }
    add('#15273a',0,8.08,-5.69,15.4,7.54,.35);
    add('#15273a',0,8.08,10.99,15.4,7.54,.35);
    for(let i=-6;i<=6;i+=4) {
      fixture(art,i,3.66,-4.81,5.4,1.51,warm?'#ffe2bf':'#8ddfff',.37);
      add(dark,i,3.83,-5.12,2.94,.13,.42);
      add('!#c5f7ff',i,3.76,-4.96,2.65,.048,.137);
      add('!#d2faff',i,3.665,-5.123,2.56,.068,.046);
    }
    for(let i=-7;i<8;i+=2)shade(i,-5.32,4,1.43);
  }
  function windowAt(x,z,w) {
    windowLight(art,x,z,w,night,warm);
    const g=group(f,x,-.27,z);
    box(g,dark,0,2.33,0,w+.18,2.12,.125);
    windows.push(skyline(art,g,x,z,w,night));
    for(let j=1;j<4;j++)box(g,dark,w*(j/4-.5),2.33,.16,.065,2.04,.065);
    for(let j=0;j<7;j++)box(g,steel,0,3.33-j*.13,.19,w+.08,.045,.135).rotation.x=.34;
    if(night) {
      fixture(art,x,2.08,z+.27,w*1.58,3.42,'#489be8',.25);
    }
    box(g,silver,0,1.28,.134,w+.32,.097,.4);
  }
  function door(x,z,label='비상구') {
    // Fire door, closer, inset wired glass, kick plate and crash bar.
    const g=group(f,x,0,z);
    g.scale.set(.82,.77,1);
    box(g,dark,0,1.17,0,1.58,2.34,.16);
    box(g,'#35554f',0,1.107,.1,1.37,2.214,.092);
    const door=paint('steel-door',256,448,(c,w,h)=>{
      c.fillStyle='#355952';c.fillRect(0,0,w,h);
      patina(c,w,h,true,night,random);
      c.strokeStyle='#14282c99';c.lineWidth=4;c.strokeRect(5,4,w-10,h-9);
      c.fillStyle='#bcb0a32b';c.fillRect(9,7,2,h-8);
    });
    materialDetail(door,'metal',1,1,.78);
    sheet(g,door,0,1.105,.149,1.368,2.21);
    box(g,'#182f34',0,1.548,.153,.602,.643,.046);
    box(g,'!#41626a',0,1.548,.181,.536,.573,.02);
    for(let i=-3;i<=3;i++) {
      box(g,steel,.07*i,1.548,.193,.007,.572,.007);
      box(g,steel,0,1.548+.074*i,.193,.532,.007,.007);
    }
    box(g,steel,0,.139,.16,1.303,.218,.022);
    box(g,'#829494',0,.981,.222,1.28,.071,.071);
    for(const d of [-1,1])box(g,dark,d*.556,.981,.19,.124,.208,.104);
    box(g,steel,-.307,2.123,.176,.466,.114,.087);
    for(const y of [.33,1.12,2.01])box(g,silver,-.69,y,.137,.041,.118,.049);
    box(g,'!#389376',0,2.57,.09,1.036,.318,.118);
    sign(g,label,0,2.57,.16,1.014,.286,'white','#128667');
    fixture(art,x,1.98,z+.26,2.38,1.12,'#42f9c2',.26);
    pool(x,.025,z+.56,2.55,3.1,'#50f7c4',.18);
    solid(x,z,1.53,.53);
  }
  function shelf(x,z,w,books=false) {
    solid(x,z,w,.68,true);
    const frame=books?wood:steel;
    add(dark,x,1.51,z-.25,w,3.03,.12);
    for(let i=-1;i<=1;i++)add(frame,x+i*w*.495,1.54,z,.085,3.08,.63);
    const palette=books?['#874738','#857353','#36555c','#324458','#bcaa7d','#633632']:['#405f73','#b09165','#bcab8b','#51717a','#48586d'];
    for(let i=0;i<=5;i++) {
      add(frame,x,i*.59+.09,z,w+.1,.07,.72);
      if(i===5)continue;
      const count=Math.floor(w/(books?.149:.38)), width=(w-.12)/count;
      for(let j=0;j<count;j++) {
        if(random()>.92)continue;
        const h=.29+random()*.25, xx=x-w/2+.06+width*(j+.5);
        add(palette[Math.floor(random()*palette.length)],xx,i*.59+.125+h/2,z+.044,width-.019,h,.435);
        add('#d8c9a6',xx,i*.59+.24,z+.27,width*.66,.042,.016);
      }
    }
  }
  function table(x,z,w,d=1.24) {
    solid(x,z,w,d);
    add(wood,x,.82,z,w,.105,d);
    add(dark,x,.72,z,w-.08,.115,d-.08);
    for(const dx of [-1,1])for(const dz of [-1,1])
      add(steel,x+dx*(w/2-.11),.35,z+dz*(d/2-.095),.082,.7,.082);
  }
  function files(x,z,count=4) {
    for(let j=0;j<count;j++) {
      add(j%3?'#d2c9ab':'#ac8551',x,.9+j*.048,z,.53,.047,.4).rotation.y=(random()-.5)*.34;
    }
    add('#f6f1e8',x,.904+count*.048,z,.33,.013,.32);
    for(let i=0;i<4;i++)add('#405366',x,.918+count*.048,z+i*.04-.09,.215,.004,.012);
  }
  function monitor(x,z) {
    add(dark,x,.921,z,.61,.076,.38);
    add(steel,x,1.166,z,.099,.44,.09);
    add('#15222e',x,1.5,z,1.41,.83,.107);
    add('!#285370',x,1.5,z+.061,1.29,.726,.017);
    displaySurface(art,x,z);
    add('#102331',x,.895,z+.41,.836,.04,.24);
    add('!#80f6de',x+.56,1.141,z+.067,.035,.016,.008);
  }
  function board(x,z,w=4.36) {
    add(dark,x,2.1,z,w+.16,2.32,.125);
    const cork=paint('notice-board',512,256,(c,W,H)=>{
      c.fillStyle=bg==='gym'?'#745c45':'#957d63';c.fillRect(0,0,W,H);
      for(let i=0;i<14000;i++) {
        c.fillStyle=i%2?'#34190236':'#e2bc8d37';c.fillRect(W*random(),H*random(),1+random()*2,1);
      }
      c.strokeStyle='#241a1166';c.lineWidth=7;c.strokeRect(0,0,W,H);
    });
    cork.transparent=false;cork.depthWrite=true;
    sheet(f,cork,x,2.1,z+.09,w,2.19);
    for(const d of [-1,1]) {
      add('#6a5745',x+d*w*.496,2.1,z+.106,.056,2.218,.045);
      add('#775d46',x,2.1+d*1.087,z+.106,w,.055,.042);
    }
    const count=sc.bgOpts?.photos || 3;
    for(let i=0;i<6;i++) {
      const xx=x+w*((i%3-1)*.302),yy=i<3?2.52:1.59;
      const angle=(random()-.5)*.16;
      add('#443c37',xx+.021,yy-.021,z+.095,w*.191,.701,.005).rotation.z=angle;
      add(i%2?'#e6e3d5':'#ddd4b8',xx,yy,z+.11,w*.191,.701,.022).rotation.z=angle;
      if(i<count) {
        add(['#515c60','#3f5354','#44515f'][i%3],xx,yy+.059,z+.13,.355,.433,.01);
        oval(f,'#272523',xx,yy+.165,z+.143,.103,.11,.014);
        oval(f,'#a98166',xx,yy+.13,z+.15,.089,.109,.014);
        oval(f,dark,xx,yy-.08,z+.15,.149,.115,.014);
      } else for(let k=0;k<5;k++)
        add('#6f797c',xx,yy+.2-k*.081,z+.14,w*.142,.023,.009);
      for(let k=0;k<2;k++)add('#77776e',xx,yy-.214-k*.056,z+.152,w*.113,.013,.004);
      add('#c3a575',xx-.067,yy+.334,z+.158,.192,.05,.009).rotation.z=.14;
      oval(f,'#982b23',xx,yy+.32,z+.14,.043,.043,.034);
    }
    if(sc.bg==='office')for(const dir of [-1,1]) {
      add('#93271e',x+dir*w*.15,2.075,z+.2,w*.37,.019,.018).rotation.z=.61*dir;
    }
  }
  function plant(x,z) {
    solid(x,z,.49,.5);
    pole(wood,x,.28,z,.297,.56);
    pole('#332e22',x,.56,z,.275,.041);
    for(let i=0;i<11;i++) {
      const leaf=oval(f,i%2?'#315f49':'#598450',x+Math.cos(i*4)*.17,1+random()*.46,z+Math.sin(i*4)*.17,.094,.52,.103);
      leaf.rotation.z=Math.cos(i*4)*.72;
    }
  }
  function seat(x,z,angle=0) {
    solid(x,z,.66,.66);
    const chair=group(f,x,0,z);chair.rotation.y=angle;
    box(chair,wood,0,.441,0,.661,.082,.624);
    box(chair,warm?'#985039':'#36516a',0,.513,0,.646,.082,.612);
    for(const side of [-1,1]) {
      box(chair,dark,side*.262,.24,.213,.048,.466,.048);
      box(chair,dark,side*.262,.52,-.24,.048,1.04,.048);
    }
    box(chair,wood,0,.923,-.251,.636,.222,.077);
  }
  function vehicle(x,z,van=false) {
    solid(x,z,4.25,1.91,true);
    buildVehicle(art,x,z,{van,parked:van});
  }
  function security(x,z) {
    solid(x,z,.28,.32);
    pole(steel,x,1.855,z,.092,3.71);
    add('#dbe1dc',x,3.35,z+.32,.358,.306,.816).rotation.x=.35;
    add(dark,x,3.216,z+.715,.283,.267,.048).rotation.x=.35;
    add('!#ff4a31',x+.082,3.28,z+.76,.043,.041,.032);
  }
  // Keep dependent objects together when fitting a countertop or a case to
  // the actor's reach. Floor markings, light pools and navigation stay fixed.
  function fitProps(first,x,z,sx,sy,sz) {
    const props=f.children.slice(first).filter(o=>o.position.y>.075 && !o.material?.isSpriteMaterial);
    const frame=group(f,x,0,z);
    frame.scale.set(sx,sy,sz);
    for(const obj of props) {
      obj.position.x-=x;obj.position.z-=z;
      frame.add(obj);
    }
  }
  function gym() {
    door(4.25,-5.21);
    windowAt(-4.44,-5.27,4.57);
    const firstBoard=f.children.length;
    board(-.36,-5.28,2.79);
    fitProps(firstBoard,-.36,-5.28,.96,.79,1);
    sign(f,'대 한 체 육 관',-.36,2.85,-5.135,2.48,.38,'#f2e5bf','#183548');
    for(const h of [3.65,3.83])pole('#7b453b',0,h,-5.01,.065,15.2).rotation.z=Math.PI/2;
    const firstLocker=f.children.length;
    for(let i=-1;i<=1;i++) {
      const x=6.42+i*.552;
      add(i===0?'#495b62':'#394f58',x,1.02,-4.95,.54,2.04,.77);
      for(let j=0;j<5;j++)add(dark,x,1.87-j*.054,-4.555,.335,.034,.018);
      add(silver,x-.14,.99,-4.54,.073,.184,.033);
    }
    fitProps(firstLocker,6.42,-4.95,.91,.817,1);
    solid(6.42,-4.95,1.54,.77,true);
    // Bench, squat rack and layered iron plates.
    add('#16262f',-4.8,.02,-.96,4,.048,4.18);
    solid(-4.8,-1.11,2.15,1.86,true);
    gymDetails(art);
    for(let j=0;j<5;j++) {
      const x=-6.2+j*.684;
      for(const a of [-1,1])pole('#17242c',x+a*.172,.97,-3.99,.165,.146).rotation.z=Math.PI/2;
      pole(silver,x,.97,-3.99,.035,.37).rotation.z=Math.PI/2;
    }
    add(steel,-4.86,.77,-4,3.74,.1,.5);
    for(const x of [-6.55,-3.23])add(dark,x,.402,-4,.119,.804,.326);
    solid(-4.86,-4,3.84,.54);
    // Open forensic case and portable work light.
    const firstCase=f.children.length;
    const tx=-1.65;
    solid(tx,.3,1.05,.75);
    add('#0d1921',tx,.182,.3,1.31,.347,.881);
    add('#354857',tx,.35,.3,1.17,.05,.742);
    add('#1d2f39',tx,.685,-.126,1.31,.81,.116).rotation.x=-.18;
    add(dark,tx,.697,-.06,1.13,.67,.081).rotation.x=-.18;
    for(let j=0;j<6;j++) {
      const x=tx-.461+j*.179;
      pole('#b0bdc3',x,.492,.247,.056,.244);
      pole(j%2?'#3f506d':'#394050',x,.63,.247,.059,.054);
      pole(silver,x,.596,.247,.058,.013);
    }
    for(const x of [tx-.44,tx+.44])add(silver,x,.283,.75,.094,.125,.024);
    add('#d9b975',tx,.403,.544,.448,.055,.253);
    fitProps(firstCase,tx,.3,.79,.76,.79);
    solid(-2.6,-.63,.48,.38);
    pole('#d7a24e',-2.6,.68,-.63,.046,1.36);
    add(dark,-2.6,1.39,-.63,.64,.464,.19);
    add('!#fff3c0',-2.6,1.39,-.526,.536,.337,.017);
    light(-2.48,1.44,-.24,'#ffaa4c',6,4.7);
    fixture(art,-2.6,1.39,-.48,3.5,2.8,'#ffb05b',.5);
    fixture(art,-2.6,1.39,-.46,1.9,1.52,'#ffd490',.65);
    for(const d of [-1,1]) {
      add(steel,-2.6+d*.34,1.39,-.59,.052,.53,.14);
      add(dark,-2.6+d*.16,.22,-.63,.044,.51,.07).rotation.z=d*.66;
    }
    for(let j=0;j<4;j++)add('#ab793b',-2.8+.13*j,1.39,-.514,.012,.335,.015);
    const caseLabels=f.children.length;
    for(let j=0;j<6;j++) {
      const x=tx-.461+j*.179;
      pole('#eee9cc',x,.521,.247,.063,.077);
      add('#397083',x,.535,.308,.059,.014,.005);
    }
    for(const d of [-1,1]) {
      add('#87969e',tx+d*.6,.18,.737,.056,.31,.036);
      box(f,'#8f9ea7',tx+d*.6,.686,-.052,.03,.77,.052).rotation.x=-.18;
    }
    add('#121922',tx,.205,.784,.37,.057,.047);
    add('#6c7881',tx,.184,.786,.31,.026,.045);
    for(let i=0;i<3;i++)add('#ecb36d',tx-.3,.51+i*.13,.056,.421,.027,.018);
    for(const x of [tx+.09,tx+.41]) {
      pole(silver,x,.764,.026,.017,.26).rotation.x=-.18;
      add(dark,x,.706,.047,.087,.049,.031);
      pole(steel,x,.933,.014,.107,.031).rotation.x=1.4;
      pole('#587789',x,.931,.032,.082,.018).rotation.x=1.4;
    }
    fitProps(caseLabels,tx,.3,.79,.76,.79);
    fixture(art,-2.6,1.39,-.46,3.65,.124,'#ffdfa4',.36);
    fixture(art,-2.6,1.39,-.45,2.87,1.87,'#ff9f42',.23);
    fixture(art,4.25,1.92,-4.88,3.8,1.6,'#26ffdc',.21);
    // Safety stripes and recessed vents in the steel plinth.
    for(const x of [-7.18,1.37,2.44]) {
      add('#172c3a',x,.42,-5.33,.778,.44,.04);
      for(let j=0;j<6;j++)add('#435968',x,.261+.057*j,-5.29,.73,.026,.037);
    }
    {
      const left=1.22;
      for(let i=0;i<3;i++) {
        const h=2.85+i*.124;
        add(i===1?'#89684e':'#334458',left+1.21,h,-5.287,2.42,.081,.063);
        for(const dx of [.11,1.33,2.27])add('#162939',left+dx,h,-5.26,.071,.093,.068);
      }
    }
    // Police line along the room boundary.
    for(let j=0;j<2;j++) {
      const tape=group(f,6.61,0,.01+j*3.06);tape.rotation.y=-Math.PI/2;tape.scale.y=.81;
      box(tape,'#dbaf4c',0,1,0,3.08,.171,.032);
      sign(tape,'경찰 통제선     POLICE LINE',0,1,.02,3.04,.155,'#1f2421','#e6b640');
      for(const d of [-1,1])cyl(tape,dark,d*1.536,.626,0,.056,1.252);
      solid(6.61,.01+j*3.06,.18,3.08);
    }
    const chalk=paint('chalk',704,452,ctx=>{
      ctx.strokeStyle='#eae8d1ba';ctx.lineWidth=6;ctx.lineJoin='round';
      ctx.beginPath();
      ctx.moveTo(162,176);ctx.bezierCurveTo(43,162,55,278,164,263);
      for(const p of [[198,300],[248,369],[354,360],[360,331],[279,329],[252,283],[371,282],
        [447,335],[592,314],[637,338],[642,299],[482,275],[450,238],[613,192],[638,156],
        [614,139],[580,167],[401,179],[337,163],[277,155],[312,105],[279,48],[249,65],[266,105],
        [214,134],[175,153]])ctx.lineTo(...p);
      ctx.closePath();ctx.stroke();
      ctx.globalCompositeOperation='destination-out';
      for(let j=0;j<13000;j++){
        ctx.fillStyle='#0008';ctx.fillRect(random()*704,random()*452,random()*4,random()*4);
      }
    },false);
    sheet(f,chalk,2.58,.029,-.12,2.13,1.48,true).rotation.z=.46;
    for(const [x,z,n] of [[1.36,-.42,'1'],[3.61,.631,'2'],[2.7,-1.43,'3']]) {
      const markerStart=f.children.length;
      add('#efba35',x,.165,z,.341,.346,.08).rotation.x=-.26;
      const number=paint('number'+n,128,128,ctx=>{
        ctx.fillStyle='#ffcb45';ctx.fillRect(0,0,128,128);
        ctx.fillStyle='#191c1e';ctx.font='bold 110px sans-serif';ctx.textAlign='center';ctx.fillText(n,64,103);
      },false);
      sheet(f,number,x,.171,z+.052,.329,.349).rotation.x=-.26;
      add('#e39e21',x,.166,z-.095,.332,.342,.042).rotation.x=.26;
      fitProps(markerStart,x,z,.72,.72,.72);
      shade(x,z,.52,.47);
    }
    for(const x of [-6,-3,0,3,6])add('#9c7630',x,.017,4.64,2.79,.014,.074);
    pole(silver,5.5,1.02,-4.85,.093,.136);
  }

  if(street) {
    // Continue the streets up to the skyline, leaving the river exposed.
    sheet(f,floor.material,0,-.023,10.5,56,bg==='river'?32:46,true);
    outside(art,night,bg==='river');
    buildVehicle(art,6.3,14.45,{parked:true,color:'#7c3a34',angle:.11});
    buildVehicle(art,-13.42,8.9,{parked:true,color:'#b4b8bb',angle:-1.27});
    for(let i=-3;i<=3;i++)add('#d3c9a0',i*2.28,.013,.54,.094,.021,4.1);
    for(let i=-3;i<=3;i++) {
      add(steel,i*2.49,.53,-5.42,.125,1.06,.125);
      add(steel,i*2.49,.9,-5.42,2.52,.13,.09);
    }
  }
  const furnitureStart=f.children.length;
  switch(bg) {
    case 'gym':gym(); break;
    case 'office':
      board(-1.35,-5.22,5.26); windowAt(4.38,-5.28,4.67);
      shelf(-5.86,-4.79,2.53);
      table(-3.64,-.74,4.53);table(.68,-.66,2.97);
      table(4.7,-2.45,3.66);monitor(4.65,-2.55);
      files(-4.7,-.71,7); files(.65,-.66); files(5.97,-2.4,4);
      add('#222e34',-2,.97,-.67,.45,.19,.44);
      add('#10161e',-2,1.093,-.67,.579,.083,.159);
      if(sc.bgOpts?.kimbap)for(let i=0;i<6;i++)pole(dark,-.345+i*.136,.94,-.32,.062,.122);
      plant(6.73,-4.44);break;
    case 'store':
      windowAt(-3.05,-5.21,7.18); shelf(4.67,-4.65,4.3);
      table(2.95,-1,4.21);
      for(let i=0;i<2;i++) {
        pole('#8b603f',2.68+i*.54,1.08,-.98,.159,.405);
        pole('#eee3cb',2.68+i*.54,1.3,-.98,.18,.05);
      }
      sign(f,'24   CONVENIENCE',-3.12,3.52,-5,4.52,.53,'#e9ffe8','#197563');
      break;
    case 'river':
      vehicle(4,-2.9,true);security(-5.3,-4);person(.15,-2.7,'officer');
      add('#c8a864',-3.3,.042,.65,.81,.026,.55);
      add('#14282f',-3.3,.078,.65,.49,.047,.28);
      break;
    case 'restaurant':
      windowAt(-3,-5.22,6.12);shelf(4.51,-4.72,3.87);
      table(.46,-.7,5.5,1.75);table(-4.45,-3.1,3.41);
      for(const x of [-.3,-4.45]) {
        const z=x< -1?-3.1:-.7;
        pole(dark,x,.93,z,.545,.12);
        pole('#9c4828',x,1.01,z,.441,.04);
        for(let i=-3;i<=3;i++)add(steel,x+i*.106,1.042,z,.032,.03,.665);
        pole('#a0a7a0',x,3.38,z,.164,2.29);
        pole('#7a685a',x,2.329,z,.405,.33);
      }
      pole('#1c6b4d',2.5,1.11,-.71,.136,.465);pole('#2b8259',2.5,1.45,-.71,.064,.234);
      break;
    case 'motel':
      solid(-.6,-3.37,3.84,3.77,true);
      for(let i=0;i<10;i++)add(steel,-.6,.142*i,-1.58-.39*i,3.64,.23+.27*i,.431);
      for(const x of [-2.52,1.32])add(silver,x,2.2,-3.28,.091,.099,4.98).rotation.x=.609;
      table(-4.1,.15,2.2);files(-4.1,.14);table(4.1,-.7,2.42);monitor(4.1,-.8);
      door(4.3,-5.23,'계단실'); break;
    case 'home':
      windowAt(.3,-5.26,4.95);board(-4.4,-5.2,2.18);
      plant(-5.98,-2.7);person(2.9,-1,'witness',-.52);
      table(.4,-.65,3.38);files(1,-.65);
      pole(wood,4.2,2.66,-5.13,.65,.19).rotation.x=Math.PI/2;
      pole('#fff5d3',4.2,2.66,-5,.56,.045).rotation.x=Math.PI/2;
      add(dark,4.2,2.87,-4.97,.037,.43,.017);
      add(dark,4.06,2.58,-4.97,.32,.037,.015).rotation.z=.51;
      break;
    case 'printshop':
      shelf(4.65,-4.78,4.48);shelf(-4.21,-4.78,4.1);
      person(-.2,-2,'owner');
      solid(-4.3,-1.15,3,1.72);
      add(steel,-4.3,.634,-1.15,3,1.268,1.67);
      add(dark,-4.3,1.48,-1.58,2.9,.67,.6);
      pole(silver,-4.31,1.5,-.96,.235,2.28).rotation.z=Math.PI/2;
      add('#e5d9b8',-4.3,1.302,-.58,1.81,.033,.68);
      break;
    case 'bookshop':
      shelf(-4.66,-4.76,4.65,true);board(2.4,-5.22,3.64);
      table(-3.83,-.65,3.45);files(-3.81,-.65,7);files(-4.81,-.56,4);
      table(4.1,-.65,3.17);files(4.1,-.65);
      add(wood,4.1,.433,-.65,2.84,.769,1.09);
      for(const y of [.19,.45,.68])add(silver,4.1,y,-.06,.517,.055,.069);
      person(-.48,-1.96,'witness');plant(5.93,-3.96);break;
    case 'eunha':
      board(-3.2,-5.22);windowAt(3.4,-5.24,4.72);plant(5.91,-3.7);
      person(-3,-.2,'staff',.39);person(3.4,-3.5,'yunju',-.3);
      table(.17,-1.31,3.52);files(.16,-1.2);break;
    case 'bookstore':
      windowAt(-4.3,-5.24,4.58);shelf(.55,-4.75,4.83,true);shelf(5.04,-4.75,3.51,true);
      plant(-5.84,-1.91);table(3.7,-.46,4.22);files(4.9,-.46,6);
      person(3.7,-1.72,'books'); break;
    case 'broker':
      board(3.4,-5.16,2.45);shelf(-5.03,-4.69,3.52);
      person(-.7,-1.65,'worker');table(-.62,-.31,4.64);files(-1.1,-.32,4);
      solid(4,.26,.8,.8);add(wood,4,.53,.26,.87,.096,.84);
      add(wood,4,1.006,-.12,.86,1,.126);
      pole(steel,4,.286,.26,.095,.565);break;
    case 'car':
      vehicle(2.05,-2.59);
      for(const x of [-.51,4.62]) {
        add('#d3bc86',x,.013,-2.77,.089,.013,4.5);
        add(dark,x,.086,-4.59,.27,.161,1.15);
      }
      pool(2.05,.029,-1.74,5.1,2.78,'#57b8dd',.17);
      table(-2.37,-.2,2.21);add('#122634',-2.36,.923,-.2,.565,.078,.343);
      add('!#669cb4',-2.36,.969,-.2,.472,.022,.266);
      sign(f,'B2    수사차량',-3.1,2.59,-5.17,3.31,.726);break;
    case 'training':
      vehicle(-3.8,-.55);security(5.65,-3.75);
      add(steel,.45,2.4,-5.88,8.91,4.8,1.03);
      door(.45,-5.23,'연수원');windowAt(-2.18,-5.28,2.18);windowAt(3.15,-5.28,2.18);break;
    case 'interview':
      add(dark,-2.14,2.28,-5.16,4.62,1.98,.19);
      add('#416071',-2.14,2.28,-5.05,4.44,1.81,.048);
      door(4.71,-5.22,'한결경찰서');
      table(0,-.6,5.53,1.76);files(-1.45,-.6);
      person(1.3,-2.35,sc.hotspots?.some(h=>h.id==='j10_ask')?'worker':'yunju');break;
    case 'rainStation': {
      const glass=paint('station-glass',640,384,(c,w,h)=>{
        const grad=c.createLinearGradient(0,0,0,h);
        grad.addColorStop(0,'#7dc9e076');grad.addColorStop(.72,'#0b2e494a');grad.addColorStop(1,'#34697f91');
        c.fillStyle=grad;c.fillRect(0,0,w,h);
        c.fillStyle='#b7dee278';c.fillRect(0,194,w,12);c.fillRect(0,209,w,4);
        for(let i=0;i<780;i++)c.fillRect(random()*w,random()*h,1,random()*3);
      },false);
      for(const d of [-1,1]) {
        const pane=sheet(f,glass,-1,1.417,-2.28,5.28,2.41);
        if(d<0)pane.rotation.y=Math.PI;
        const roof=sheet(f,glass,-1,3.071,-1.54,5.67,1.98,true);
        if(d<0)roof.rotation.x=Math.PI/2;
        add(dark,-1,3.071,-1.54+d*.99,5.72,.109,.094);
      }
      add(steel,-1,.19,-2.28,5.33,.067,.11);
      for(const x of [-3.63,-1.91,-.09,1.63]) {
        add(steel,x,1.53,-2.28,.098,3.06,.098);
        add(steel,x,3.053,-1.54,.082,.096,2.02);
      }
      add('#104657',-1,2.819,-2.28,5.38,.52,.13);
      sign(f,'한결경찰서   ·   버스정류장',-1,2.81,-2.19,4.27,.435,'#ecf8f8','#105264');
      add('!#fff4d9',-1,2.992,-1.809,4.81,.048,.135);
      fixture(art,-1,2.95,-1.65,6.29,1.26,'#bedfff',.41);
      pool(-1,.025,-.86,6.98,3.22,'#f7e6cb',.31);
      solid(-1,-1.43,5.22,1.83,true);
      for(let i=0;i<5;i++)add(i%2?'#985f3d':'#ab7753',-1,.534,-1.33+i*.168,4.82,.093,.147);
      for(const x of [-2.91,.91])add(steel,x,.252,-.95,.1,.505,.62);
      add('#3e3225',-1,.829,-.95,.894,.512,.417);
      add(wood,-1,1.076,-.95,.904,.048,.426);break;
    }
  }
  // Set dressing stays clear of the approach paths to every clue.
  if(bg==='home'||bg==='eunha'||bg==='bookshop'||bg==='bookstore') {
    plant(-6.42,1.12);
    seat(-5.72,2.67,2.35);
    seat(5.97,1.99,-2.15);
  }
  if(bg==='office') {
    seat(-3.58,-1.98,.33);
    seat(4.13,-1.32,2.85);
    shelf(-6.47,2.59,1.43);
    add('#7c9ca3',-1.32,3.54,-5.06,2.36,.36,.07);
    sign(f,'한결경찰서  수사팀',-1.32,3.545,-5.01,2.31,.34);
  }
  if(bg==='store') {
    shelf(-5.55,1.27,2.97);shelf(6.3,2.06,1.72);
    seat(-2.23,-3.84,Math.PI);seat(-4.2,-3.84,Math.PI);
    table(-3.18,-4.78,5,.653);
  }
  if(bg==='restaurant') {
    for(const x of [-1.52,.55,2.44]) {
      seat(x,-2.24,.11);
      seat(x,.846,Math.PI);
    }
    for(const x of [-5.36,-3.72])seat(x,-2.04,Math.PI);
    for(const x of [-1.76,1.35,2.08])pole('#e6ddcc',x,.922,-.57,.213,.088);
  }
  if(bg==='interview') {
    seat(.31,.89,Math.PI);
    seat(-1.55,-2.19);
    security(-6.09,-4.57);
  }
  if(bg==='car'||street) {
    for(const x of [-6.54,6.59]) {
      solid(x,1.96,.36,.42);
      pole(dark,x,1.874,1.96,.097,3.749);
      add(steel,x*.936,3.68,1.96,.857,.125,.144);
      add('!#fbe2b9',x*.89,3.597,1.96,.401,.077,.256);
      pool(x*.88,.027,1.95,3.42,4.52,'#fce09c',.156);
    }
    for(const x of [-6.7,-4,4,6.7])add('#dfb453',x,.104,4.19,1.24,.208,.221);
  }
  if(bg==='gym') {
    for(const x of [-6.44,-5.37,-4.36]) {
      solid(x,3.18,.868,.925);
      for(let n=0;n<3;n++) {
        pole(n===1?'#344858':'#172630',x,.068+n*.113,3.18,.423,.104);
        pole(silver,x,.122+n*.113,3.18,.121,.008);
      }
    }
    for(let i=0;i<5;i++) {
      const x=-6.7+i*3.1;
      add(steel,x,.028,4.62,.165,.021,.144);
    }
  }
  // The same transform lowers the furniture, papers and monitor together.
  if(!street && bg!=='car' && bg!=='gym') {
    const props=f.children.slice(furnitureStart);
    const frame=group(f);
    frame.scale.y=.8;
    for(const obj of props) {
      if(obj.position.y<.075 && !obj.isGroup || obj.material?.blending===T.AdditiveBlending)continue;
      if(obj.isGroup && (obj.scale.y!==1 || obj.position.y<0))continue;
      frame.add(obj);
    }
  }
  if(warm) {
    // Warm pools and hanging lamps over the worktops, with a woven floor
    // runner in the reading rooms and at home.
    for(const x of [-4.17,.3,4.48]) {
      pole('#332d2a',x,3.85,-2.83,.014,1.74);
      pole('#8c6c43',x,3.06,-2.83,.088,.216);
      oval(f,'#55432e',x,2.914,-2.83,.362,.173,.362);
      oval(f,'!#ffe6b4',x,2.843,-2.83,.328,.129,.328);
      fixture(art,x,2.779,-2.44,2.11,1.4,'#ffbf6c',.41);
      pool(x,.024,-2.67,3.5,4.5,'#ffbe60',.18);
    }
    if(bg!=='restaurant') {
      const mat=paint('runner',512,256,(c,W,H)=>{
        c.fillStyle=bg==='home'?'#743c32':'#315253';c.fillRect(0,0,W,H);
        for(const edge of [4,8,22,28]) {
          c.lineWidth=edge===22?3:1;c.strokeStyle='#edce958f';c.strokeRect(edge,edge,W-2*edge,H-2*edge);
        }
        for(let i=0;i<10300;i++){
          c.fillStyle=i%2?'#ffffff0c':'#00000014';c.fillRect(random()*W,random()*H,6,1.5);
        }
        for(let i=0;i<15;i++)for(const y of [15,H-15]) {
          c.save();c.translate(32+i*32,y);c.rotate(Math.PI/4);
          c.fillStyle='#d8be89aa';c.fillRect(-3,-3,6,6);c.restore();
        }
      });
      mat.depthWrite=true;mat.transparent=false;
      sheet(f,mat,.12,.008,1.76,5.22,2.47,true);
    }
  }
  if(bg==='training') {
    for(let i=-4;i<=4;i++)add(steel,.45+i,2.25,-5.339,.044,4.47,.11);
    add(dark,.45,3.96,-5.06,9.22,.22,.77);
    add('!#fff3de',.45,3.807,-4.94,7.67,.035,.092);
    sign(f,'연  수  원',.45,3.426,-5.214,2.141,.444);
  }
  if(!street) {
    // A reverse view of the entrance, beyond the playable floor. All the
    // details sit behind the camera's maximum travel, even at full zoom.
    const rear=group(f,0,0,10.63);
    rear.rotation.y=Math.PI;
    const trim=warm?'#603e2d':dark,frame=warm?'#8f6c4b':'#3f5964';
    box(rear,trim,0,1.34,0,2.99,2.7,.12);
    for(const d of [-1,1]) {
      const x=.691*d;
      box(rear,frame,x,1.27,.071,1.35,2.5,.08);
      box(rear,trim,x,1.63,.13,1.14,1.43,.045);
      box(rear,warm?'!#af8a60':'!#497785',x,1.63,.157,1.01,1.32,.02);
      box(rear,trim,x,1.38,.173,1.11,.055,.02);
      box(rear,silver,x,.176,.125,1.33,.28,.027);
      box(rear,silver,.16*d,1.07,.212,.051,.51,.11);
      const opening=group(rear,4.44*d,-.22,0);
      box(opening,trim,0,2.33,0,4.26,2.21,.14);
      const shift=skyline(art,opening,4.44*d,0,4,night);
      windows.push(eye=>shift({x:-eye.x,z:10.63-eye.z}));
      for(const i of [-1,0,1])box(opening,trim,i,2.33,.167,.062,2,.055);
      for(let i=0;i<6;i++)box(opening,frame,0,3.34-i*.108,.175,4,.042,.097).rotation.x=.35;
      box(opening,silver,0,1.27,.144,4.35,.078,.33);
      pool(-4.44*d,.033,9.16,5.32,3.9,warm?'#ffd291':'#92dfff',.19);
      shade(4.44*d,10.55,5.23,1.12);
      // Side sconces keep the oblique views legible.
      for(const z of [-1.76,3.28,8.19]) {
        add(trim,7.51*d,2.87,z,.15,.84,.36);
        add(warm?'!#ffe1ab':'!#b3efff',7.42*d,2.87,z,.062,.68,.252);
        fixture(art,7.37*d,2.87,z,2.73,2.4,warm?'#ffc58d':'#8ddfff',.34).rotation.y=-d*Math.PI/2;
        pool(6.85*d,.032,z,2.43,3.7,warm?'#ffe4be':'#97dcff',.15);
      }
    }
    if(bg!=='car')for(const d of [-1,1]) {
      const end=group(f,d*7.456,0,.74);
      end.rotation.y=-d*Math.PI/2;
      const view=group(end,0,-.18,.035);
      box(view,trim,0,2.33,0,4.28,2.32,.144);
      const shift=skyline(art,view,10*d,0,4,night);
      windows.push(eye=>shift({x:d*(eye.z-.74)+10*d,z:7.45-eye.x*d}));
      for(let i=-1;i<=1;i++)box(view,frame,i,2.33,.165,.046,2,.07);
      box(view,trim,0,1.281,.166,4.2,.083,.163);
      for(let i=0;i<4;i++)box(view,frame,0,3.27-i*.088,.181,4.11,.024,.076);
      fixture(art,d*7.15,2.38,.74,5.24,2.97,warm?'#ffcca0':'#a3dafd',.15).rotation.y=-d*Math.PI/2;
      if(bg!=='gym') {
        const x=3.01*d;
        pole(warm?'#855a3f':'#465e68',x,.311,9.77,.346,.614);
        pole(trim,x,.608,9.77,.365,.069);
        for(let j=0;j<16;j++) {
          const rad=j*2.39,len=.23+.035*(j%6);
          const leaf=oval(f,['#305642','#507957','#426e51'][j%3],x+(.37-j*.017)*Math.cos(rad),.854+.021*j,
            9.77+(.37-j*.017)*Math.sin(rad),.091,len,.053);
          leaf.rotation.order='YXZ';leaf.rotation.y=-rad;leaf.rotation.z=-1+j*.049;
        }
        shade(x,9.77,1.78,1.45);
      }
    }
    box(rear,trim,0,2.88,0,2.52,.46,.15);
    const label=bg==='gym'?'대 한 체 육 관':bg==='car'?'B2    주차장':warm?'출 입 구':'출입구    EXIT';
    sign(rear,label,0,2.88,.082,2.31,.38,'#f5f4d6',warm?'#66432a':'#20434e');
    box(rear,'!#ffe8bd',0,3.22,.12,2.52,.053,.075);
    fixture(art,0,3.19,10.37,4.29,1.7,'#ffd29b',.38).rotation.y=Math.PI;
    pool(0,.029,8.51,5.71,5.45,'#ffc898',.17);
    shade(0,10.51,3.4,1.28);
  }
  lightFloor(art,floor,night,warm,street,bg==='gym',cinematic?.3:.52);
  art.batch();
  const dust=particles(art,scene,night,bg==='gym');
  const hero=character(art,scene);
  const shadow=shade(0,0,.66,.43);
  const cast=actorShadow(art,hero,'player',bg==='gym',cinematic?.4:1);
  // Directional work light stays tied to the investigator rather than the camera.
  const beam=night?pool(0,.06,0,2.28,3.83,'#ffe8bb',.115):null;
  const lightTarget=new T.Object3D();
  const lamp=night?new T.SpotLight(0xffe5bd,7,6.8,.52,.69,1.5):null;
  if(lamp) { scene.add(lamp,lightTarget);lamp.target=lightTarget; }

  function update(pos,angle,phase,stride,t,run,turn,inspect,gaze,pivot,pivotPhase,eye=pos) {
    // Broad, soft fill from the camera side. Its distance stays constant
    // while orbiting, and the light on the floor remains tied to the room.
    const azimuth=Math.atan2(eye.x-pos.x,eye.z-pos.z);
    fill.position.set(pos.x+Math.sin(azimuth+.43)*2.5,3.42,pos.z+Math.cos(azimuth+.43)*2.5);
    fill.intensity=(night?5.3:3.7)+inspect*1.55;
    dust(t);
    for(const shift of windows)shift(eye);
    const onMat=bg==='gym' ? T.MathUtils.smoothstep(Math.min(2-Math.abs(pos.x+4.8),2.09-Math.abs(pos.z+.96)),-.18,.18):0;
    hero.root.position.set(pos.x,.003+.046*onMat,pos.z);
    hero.root.rotation.y=angle;
    hero.pose(phase,stride,t,run,turn,inspect,gaze,pivot,pivotPhase);
    cast();
    for(const {actor,rotation,x,z,cast} of bystanders) {
      actor.pose(0,0,t+x);
      const diff=Math.atan2(pos.x-x,pos.z-z)-rotation;
      actor.head.rotation.y=.48*Math.sin(diff);
      cast();
    }
    if(lamp) {
      const x=Math.sin(angle),z=Math.cos(angle);
      lamp.position.set(pos.x+x*.21,.715-.165*inspect,pos.z+z*.21);
      const distance=3.1-2.1*inspect;
      lightTarget.position.set(pos.x+x*distance,.08,pos.z+z*distance);
      lamp.intensity=3.6-2.81*inspect;
      beam.rotation.order='YXZ';
      beam.rotation.y=angle;
      beam.scale.set(1.98-.99*inspect,3.44-2.21*inspect,1);
      beam.material.opacity=.10+.125*inspect;
      beam.position.set(pos.x+x*distance*.86,.055,pos.z+z*distance*.86);
    }
    shadow.position.set(pos.x,.058,pos.z);

  }
  return {scene,floor,night:!!night,warm:!!warm,sun,outdoors:street,
    rain:bg==='rainStation'||bg==='river',shelter:bg==='rainStation'?[-3.95,1.95,-2.6,-.5,3.05]:null,
    update,street:street && bg!=='training',nav:navigation(blocks),blocks,dispose(){
    art.dispose();
  }};
}
