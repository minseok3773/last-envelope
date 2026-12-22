import * as T from '../assets/vendor/three.js';
import { studio } from './fieldArt.js';
import { character } from './fieldActor.js';
import { lightFloor, actorShadow, fixture } from './fieldLight.js';
import { navigation } from './fieldMap.js';

export function buildField(sc) {
  const scene=new T.Scene();
  const art=studio(scene);
  const {box,cyl,oval,group,paint,sign,sheet,shade,pool,random,fixed:f}=art;
  const blocks=[];
  const bg=sc.bg, night=sc.bgOpts?.night || ['gym','car','motel','store','rainStation'].includes(bg);
  const street=['rainStation','river','training'].includes(bg);
  const warm=['bookshop','bookstore','home','restaurant','eunha'].includes(bg);
  const steel='#485b64', dark='#1c2934', silver='#97a9b5', wood=warm?'#a6764f':'#695747';
  const add=(...args)=>box(f,...args), pole=(...args)=>cyl(f,...args);
  function solid(x,z,w,d) { blocks.push([x,z,w,d]); shade(x,z,w*1.68+.45,d*1.85+.45); }
  function light(x,y,z,color,intensity,range=9) {
    const l=new T.PointLight(color,intensity,range,1.65);
    l.position.set(x,y,z);scene.add(l);
    pool(x,.012,z,4.9,4.3,color,.115);
  }
  const bystanders=[];
  function person(x,z,kind,rotation=0) {
    const actor=character(art,scene,kind);
    actor.root.position.set(x,0,z); actor.root.rotation.y=rotation;
    bystanders.push({actor,rotation,x,z,cast:actorShadow(art,actor,bystanders.length)});
    solid(x,z,.63,.55);
  }
  scene.background=new T.Color(night?'#0e1c2b':warm?'#cab598':'#8ba8b8');
  scene.fog=new T.FogExp2(night?0x102132:warm?0xbeab96:0x9fb9c4,night?.035:.023);
  scene.add(new T.HemisphereLight(night?0xb3d5fa:0xe6f3ff,warm?0xaf8560:0x758392,night?1.09:1.7));
  const sun=new T.DirectionalLight(warm?0xffe1b2:0xe0f4ff,night?1.2:1.63);
  sun.position.set(-5,8,-3);scene.add(sun);
  light(-3.35,3,-1,warm?'#ffce93':'#85dfff',night?14:10);
  light(3.5,2.9,-3,warm?'#ffeab5':'#ffc989',night?17:10);
  light(1.8,4,4,night?'#c1daff':'#e4f7ff',8);

  function texture(name,base,kind) {
    const mat=paint(name,1024,1024,(ctx,w,h)=>{
      ctx.fillStyle=base; ctx.fillRect(0,0,w,h);
      const plank=kind==='wood',wall=kind==='wall';
      const step=plank?41:wall?256:128;
      for(let y=0;y<h;y+=step) {
        const dx=plank?331:step;
        for(let x=plank?-Math.floor(random()*340):0;x<w;x+=dx) {
          ctx.fillStyle='rgba(255,255,255,'+random()*.057+')';
          ctx.fillRect(x,y,dx,step);
          ctx.strokeStyle='#090f1544';ctx.lineWidth=2;
          ctx.strokeRect(x,y,dx,step);
          ctx.strokeStyle='#ffffff19';ctx.lineWidth=1;
          ctx.strokeRect(x+2,y+2,dx-4,step-4);
        }
      }
      for(let i=0;i<34000;i++) {
        ctx.fillStyle=random()>.52?'#ffffff0c':'#00000018';
        ctx.fillRect(random()*w,random()*h,plank?random()*84:random()*4,wall?random()*9:random()*3);
      }
      const grad=ctx.createRadialGradient(540,480,130,510,500,675);
      grad.addColorStop(0,'#00000000');grad.addColorStop(1,'#050e19a8');
      ctx.fillStyle=grad; ctx.fillRect(0,0,w,h);
    });
    mat.transparent=false;mat.depthWrite=true;
    return mat;
  }
  const floor=sheet(f,texture('floor',street?'#4b5661':warm?'#936849':night?'#465563':'#758996',warm?'wood':'tile'),0,0,0,street?24:15.4,street?22:13,true);
  function wall(x,z,width,angle=0) {
    const g=group(f,x,0,z); g.rotation.y=angle;
    sheet(g,texture('wall',warm?'#c5ae93':night?'#526776':'#b6c8cc','wall'),0,2.35,0,width,4.7);
    box(g,warm?'#775443':night?'#26414d':'#607784',0,.57,.02,width,1.14,.06);
    for(const y of [.09,1.16,4.12])box(g,dark,0,y,.06,width,.11,.09);
    for(let i=-width/2+.1;i<width/2;i+=width/5)box(g,steel,i,2.21,.09,.145,4.42,.15);
    box(g,'#132332',0,4.56,.08,width,.3,.32);
  }
  if(!street) {
    wall(0,-5.53,15.4);
    wall(-7.69,.74,12.54,Math.PI/2);
    wall(7.69,.74,12.54,-Math.PI/2);
    for(let i=-6;i<=6;i+=4) {
      fixture(art,i,3.66,-4.81,5.4,1.51,warm?'#ffe2bf':'#8ddfff',.37);
      add(dark,i,3.83,-5.12,2.94,.13,.42);
      add('!#c5f7ff',i,3.76,-4.96,2.65,.048,.137);
      add('!#d2faff',i,3.665,-5.123,2.56,.068,.046);
    }
    for(let i=-7;i<8;i+=2)shade(i,-5.32,4,1.43);
  }
  function windowAt(x,z,w) {
    const g=group(f,x,0,z);
    box(g,dark,0,2.33,0,w+.18,2.12,.125);
    box(g,night?'!#255577':'!#b2d8e5',0,2.33,.073,w,1.98,.035);
    for(let j=0;j<8;j++) {
      const h=.25+random()*1.1;
      box(g,night?'!#19324b':'!#7ca7b9',w*((j+.5)/8-.5),1.36+h/2,.103,w/8-.01,h,.014);
      if(night)for(let k=0;k<3;k++)
        box(g,k%2?'!#febc6e':'!#75b3bc',w*((j+.3)/8-.5),1.44+random()*(h-.15),.115,.077,.049,.008);
    }
    for(let j=1;j<4;j++)box(g,dark,w*(j/4-.5),2.33,.16,.065,2.04,.065);
    for(let j=0;j<7;j++)box(g,steel,0,3.33-j*.13,.19,w+.08,.045,.135).rotation.x=.34;
    if(night) {
      fixture(art,x,2.35,z+.27,w*1.58,3.42,'#489be8',.25);
      const glass=paint('rain-glass',512,256,ctx=>{
        for(let i=0;i<380;i++) {
          ctx.fillStyle=i%5?'#b7e6f856':'#b6def622';
          ctx.fillRect(random()*512,random()*256,1+random(),1+random()*13);
        }
      },false);
      sheet(g,glass,0,2.33,.148,w,1.96);
    }
    box(g,silver,0,1.28,.134,w+.32,.097,.4);
  }
  function door(x,z,label='비상구') {
    add(dark,x,1.56,z,2.19,3.12,.16);
    add('#3d665e',x,1.45,z+.1,1.92,2.9,.093);
    add('#182f34',x,1.96,z+.16,.84,.79,.06);
    add('!#38626c',x,1.96,z+.2,.74,.7,.035);
    for(const y of [1.16,.17])add(silver,x,y,z+.2,1.81,.096,.085);
    add(dark,x+.73,1.19,z+.23,.14,.35,.085);
    add('!#3cb390',x,3.19,z+.09,1.45,.423,.125);
    sign(f,label,x,3.19,z+.16,1.39,.378,'white','#128667');
    fixture(art,x,3.16,z+.26,3.5,1.66,'#42f9c2',.26);
    pool(x,.025,z+.56,2.55,3.1,'#50f7c4',.18);
    solid(x,z,2.1,.53);
  }
  function shelf(x,z,w,books=false) {
    solid(x,z,w,.68);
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
    for(let i=0;i<6;i++)add(i===1?'!#ffcc81':'!#77aec6',x-.175,1.76-.103*i,z+.075,random()*.37+.39,.035,.009);
    add('#102331',x,.895,z+.41,.836,.04,.24);
    add('!#80f6de',x+.56,1.141,z+.067,.035,.016,.008);
  }
  function board(x,z,w=4.36) {
    add(dark,x,2.1,z,w+.16,2.32,.125);
    add('#b4ac90',x,2.1,z+.07,w,2.19,.05);
    const count=sc.bgOpts?.photos || 3;
    for(let i=0;i<6;i++) {
      const xx=x+w*((i%3-1)*.302),yy=i<3?2.52:1.59;
      add('#f1ebd5',xx,yy,z+.11,w*.191,.701,.022).rotation.z=(random()-.5)*.14;
      if(i<count) {
        add(steel,xx,yy+.059,z+.13,.355,.433,.01);
        oval(f,'#a98166',xx,yy+.13,z+.15,.089,.109,.014);
        oval(f,dark,xx,yy-.08,z+.15,.149,.115,.014);
      } else for(let k=0;k<5;k++)
        add('#6f797c',xx,yy+.2-k*.081,z+.14,w*.142,.023,.009);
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
    const v=van?1.24:.76;
    solid(x,z,4.25,1.91);
    add(dark,x,.34,z,4.29,.21,1.92);
    add(van?'#98a4ad':'#455868',x,.67,z,4.38,.6,1.98);
    add('#1c3244',x+.23,.945+v/2,z,van?3.72:2.89,v,1.8);
    for(const d of [-1,1]) {
      add(silver,x+1.42*d,.969+v/2,z,.104,v,1.84);
      for(const n of [-1,1]){
        pole('#13191c',x+1.33*d,.403,z+n*.982,.41,.244).rotation.x=Math.PI/2;
        pole('#667681',x+1.33*d,.403,z+n*1.03,.246,.24).rotation.x=Math.PI/2;
        add(d>0?'!#e85237':'!#ffe8ba',x+2.14*d,.759,z+n*.745,.152,.175,.325);
      }
    }
    add(silver,x+.19,.97+v,z,van?3.91:3.15,.134,1.87);
    add(steel,x+.09,.955+v/2,z,.086,v,1.84);
  }
  function security(x,z) {
    solid(x,z,.28,.32);
    pole(steel,x,1.855,z,.092,3.71);
    add('#dbe1dc',x,3.35,z+.32,.358,.306,.816).rotation.x=.35;
    add(dark,x,3.216,z+.715,.283,.267,.048).rotation.x=.35;
    add('!#ff4a31',x+.082,3.28,z+.76,.043,.041,.032);
  }
  function gym() {
    door(4.25,-5.21);
    windowAt(-4.44,-5.27,4.57);
    board(-.36,-5.28,2.79);
    sign(f,'대 한 체 육 관',-.36,3.51,-5.135,2.48,.42,'#f2e5bf','#183548');
    for(const h of [3.65,3.83])pole('#7b453b',0,h,-5.01,.065,15.2).rotation.z=Math.PI/2;
    for(let i=-1;i<=1;i++) {
      const x=6.42+i*.552;
      add(i===0?'#495b62':'#394f58',x,1.23,-4.95,.54,2.46,.77);
      for(let j=0;j<5;j++)add(dark,x,2.25-j*.065,-4.555,.335,.034,.018);
      add(silver,x-.14,1.19,-4.54,.073,.184,.033);
    }
    solid(6.42,-4.95,1.7,.77);
    // Bench, squat rack and layered iron plates.
    add('#16262f',-4.8,.02,-.96,4,.048,4.18);
    solid(-4.8,-1.11,3.06,2.75);
    for(const a of [-1,1]) {
      const x=-4.8+a*1.13;
      add(dark,x,1.35,-1.49,.127,2.7,.144);
      add(steel,x,.115,-1.28,.21,.148,2.16);
      for(let i=0;i<11;i++)add(silver,x,.96+i*.128,-1.405,.064,.038,.04);
      for(let j=0;j<3;j++) {
        const xx=x+a*(.2+j*.125);
        pole(j===1?'#813c32':'#152128',xx,1.77,-1.21,.496-.034*j,.113).rotation.z=Math.PI/2;
        pole(steel,xx,1.77,-1.21,.105,.135).rotation.z=Math.PI/2;
      }
      add(steel,-4.8,.3,-.82+a*.89,.46,.489,.118);
    }
    add(steel,-4.8,2.59,-1.49,2.41,.089,.104);
    pole(silver,-4.8,1.77,-1.21,.044,3.72).rotation.z=Math.PI/2;
    add('#732e29',-4.8,.581,-.82,.62,.164,2.28);
    for(let j=0;j<5;j++) {
      const x=-6.2+j*.684;
      for(const a of [-1,1])pole('#17242c',x+a*.172,.97,-3.99,.165,.146).rotation.z=Math.PI/2;
      pole(silver,x,.97,-3.99,.035,.37).rotation.z=Math.PI/2;
    }
    add(steel,-4.86,.77,-4,3.74,.1,.5);
    for(const x of [-6.55,-3.23])add(dark,x,.402,-4,.119,.804,.326);
    solid(-4.86,-4,3.84,.54);
    // Open forensic case and portable work light.
    const tx=-1.65;
    solid(tx,.3,1.37,.96);
    add('#0d1921',tx,.182,.3,1.31,.347,.881);
    add('#354857',tx,.35,.3,1.17,.05,.742);
    add('#1d2f39',tx,.685,-.126,1.31,.81,.116).rotation.x=-.18;
    add(dark,tx,.697,-.06,1.13,.67,.081).rotation.x=-.18;
    for(let j=0;j<6;j++) {
      const x=tx-.461+j*.179;
      pole(silver,x,.492,.247,.062,.244);pole('#41667b',x,.63,.247,.064,.054);
    }
    for(const x of [tx-.44,tx+.44])add(silver,x,.283,.75,.094,.125,.024);
    add('#d9b975',tx,.403,.544,.448,.055,.253);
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
    for(let i=0;i<3;i++)add('#ffd778',tx-.3,.51+i*.13,.056,.421,.027,.018);
    // Police line along the room boundary.
    for(let j=0;j<2;j++) {
      const tape=group(f,6.61,0,.01+j*3.06);tape.rotation.y=-Math.PI/2;
      box(tape,'#dbaf4c',0,1,0,3.08,.171,.032);
      sign(tape,'경찰 통제선     POLICE LINE',0,1,.02,3.04,.155,'#1f2421','#e6b640');
      for(const d of [-1,1])cyl(tape,dark,d*1.536,.626,0,.056,1.252);
      solid(6.61,.01+j*3.06,.18,3.08);
    }
    const chalk=paint('chalk',704,452,ctx=>{
      ctx.strokeStyle='#eae8d1';ctx.lineWidth=6;ctx.lineJoin='round';
      ctx.beginPath();
      ctx.moveTo(162,176);ctx.bezierCurveTo(43,162,55,278,164,263);
      for(const p of [[198,300],[248,369],[354,360],[360,331],[279,329],[252,283],[371,282],
        [447,335],[592,314],[637,338],[642,299],[482,275],[450,238],[613,192],[638,156],
        [614,139],[580,167],[401,179],[337,163],[277,155],[312,105],[279,48],[249,65],[266,105],
        [214,134],[175,153]])ctx.lineTo(...p);
      ctx.closePath();ctx.stroke();
    },false);
    sheet(f,chalk,2.58,.029,-.12,3.34,2.16,true).rotation.z=.46;
    for(const [x,z,n] of [[1,-.42,'1'],[3.74,.743,'2'],[2.7,-1.7,'3']]) {
      add('#efba35',x,.165,z,.341,.346,.08).rotation.x=-.26;
      const number=paint('number'+n,128,128,ctx=>{
        ctx.fillStyle='#ffcb45';ctx.fillRect(0,0,128,128);
        ctx.fillStyle='#191c1e';ctx.font='bold 110px sans-serif';ctx.textAlign='center';ctx.fillText(n,64,103);
      },false);
      sheet(f,number,x,.171,z+.052,.329,.349).rotation.x=-.26;
      add('#e39e21',x,.166,z-.095,.332,.342,.042).rotation.x=.26;
      shade(x,z,.74,.664);
    }
    for(const x of [-6,-3,0,3,6])add('#9c7630',x,.017,4.64,2.79,.014,.074);
    add('#912e22',5.5,.48,-4.85,.285,.96,.32);
    pole(silver,5.5,1.02,-4.85,.093,.136);
  }

  if(street) {
    for(let i=-5;i<=5;i++) {
      const x=i*2.44,h=2+random()*5;
      add('#415569',x,h/2,-9.3,2.41,h,2.95);
      for(let j=.85;j<h;j+=.85)
        for(let k=-1;k<=1;k++)add(random()>.64?'!#f6c983':'#243c52',x+k*.69,j,-7.805,.482,.49,.025);
    }
    for(let i=-3;i<=3;i++)add('#d3c9a0',i*2.28,.013,.54,.094,.021,4.1);
    for(let i=-3;i<=3;i++) {
      add(steel,i*2.49,.53,-5.42,.125,1.06,.125);
      add(steel,i*2.49,.9,-5.42,2.52,.13,.09);
    }
  }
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
      solid(-.6,-3.37,3.84,3.77);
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
      add('!#67e3ec',2.05,1.41,-1.655,.555,.34,.059);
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
    case 'rainStation':
      add('#283f50',-1,1.55,-2.29,6.33,3.07,.18);
      add(steel,-1,3.23,-1.74,6.55,.25,1.92);
      sign(f,'한결경찰서   ·   버스정류장',-1,2.81,-2.16,5.44,.57);
      solid(-1,-1.43,5.22,1.83);
      add(wood,-1,.547,-.95,4.86,.161,.843);
      for(const x of [-2.91,.91])add(steel,x,.252,-.95,.1,.505,.62);
      add('#3e3225',-1,.866,-.95,.894,.528,.417);break;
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
  lightFloor(art,floor,night,warm,street,bg==='gym');
  art.batch();
  const hero=character(art,scene);
  const shadow=shade(0,0,1.32,.84);
  const cast=actorShadow(art,hero,'player');
  // Directional work light stays tied to the investigator rather than the camera.
  const beam=night?pool(0,.06,0,2.5,4.4,'#ffe8bb',.21):null;
  const lightTarget=new T.Object3D();
  const lamp=night?new T.SpotLight(0xffe5bd,7,6.8,.52,.69,1.5):null;
  if(lamp) { scene.add(lamp,lightTarget);lamp.target=lightTarget; }
  const ring=new T.Mesh(new T.RingGeometry(.48,.498,48),new T.MeshBasicMaterial({color:0xf1c583,transparent:true,opacity:.75}));
  ring.rotation.x=-Math.PI/2; scene.add(ring);
  function update(pos,angle,phase,stride,t,run,turn,inspect,gaze) {
    hero.root.position.set(pos.x,.014,pos.z);
    hero.root.rotation.y=angle;
    hero.pose(phase,stride,t,run,turn,inspect,gaze);
    cast();
    for(const {actor,rotation,x,z,cast} of bystanders) {
      actor.pose(0,0,t+x);
      const diff=Math.atan2(pos.x-x,pos.z-z)-rotation;
      actor.head.rotation.y=.48*Math.sin(diff);
      cast();
    }
    if(lamp) {
      const x=Math.sin(angle),z=Math.cos(angle);
      lamp.position.set(pos.x+x*.34,1.34,pos.z+z*.34);
      lightTarget.position.set(pos.x+x*3.3,.18,pos.z+z*3.3);
      beam.rotation.order='YXZ';
      beam.rotation.y=angle;
      beam.position.set(pos.x+x*2.62,.038,pos.z+z*2.62);
    }
    shadow.position.set(pos.x,.058,pos.z);
    ring.visible=stride<.4 && !inspect;
    ring.position.set(pos.x,.063,pos.z);
  }
  return {scene,update,nav:navigation(blocks),blocks,dispose(){
    ring.geometry.dispose();ring.material.dispose();art.dispose();
  }};
}
