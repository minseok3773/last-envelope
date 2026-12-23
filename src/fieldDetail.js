// Procedural surface finishes for the walkable rooms. Paint once per room.

export function weather(c,w,h,kind,night,random) {
  if(kind==='wood')return;
  const wall=kind==='wall';
  const shade=c.createLinearGradient(0,0,0,h);
  shade.addColorStop(0,'#040c17bb');
  shade.addColorStop(.29,'#163c4e13');
  shade.addColorStop(.65,'#010c1d08');
  shade.addColorStop(1,wall?'#101623a1':'#0208145e');
  c.fillStyle=shade;c.fillRect(0,0,w,h);
  // Dust patches, surface pitting and the tracks left by rain.
  for(let i=0;i<360;i++) {
    const x=random()*w,y=random()*h,r=5+random()*(wall?64:39);
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,random()>.39?'#04090f23':'#e9edf314');
    g.addColorStop(1,'#10203600');c.fillStyle=g;
    c.fillRect(x-r,y-r,r*2,r*2);
  }
  for(let j=0;j<(wall?780:340);j++) {
    const x=w*random(),y=h*random(),length=2+random()**3*(wall?118:32);
    c.fillStyle=wall?'#09162620':'#b3cee017';
    if(wall)c.fillRect(x,y,.5+random()*2,length);
    else c.fillRect(x,y,length,.7+random());
  }
  if(!wall || !night)return;
  for(let j=0;j<125;j++) {
    let x=random()*w,y=h*random();
    c.strokeStyle='#141b2390';c.lineWidth=.8+random();
    c.beginPath();c.moveTo(x,y);
    for(let k=0;k<5;k++){x+=random()*11-5;y+=random()*11;c.lineTo(x,y);}
    c.stroke();
  }
}

// A cast-iron Olympic plate with recessed face, machined hub and a raised lip.
function plate(art,parent,x,y,z,r,d,edge,outer) {
  const {group,form,cyl,paint,sheet}=art;
  const g=group(parent,x,y,z);
  g.rotation.z=-Math.PI/2*d;
  const drum=(color,offset,radius,height)=>cyl(g,color,0,offset,0,radius,height);
  const rim=group(g);
  form(rim,edge,[[-.057,0,0],[-.056,r*.94,r*.94],[-.043,r,r],[.043,r,r],
    [.058,r*.95,r*.95],[.058,r*.89,r*.89],[.043,r*.86,r*.86],[.042,0,0]]);
  drum('#596775',-.038,r*1.003,.009);
  drum('#424c59',.038,r*1.003,.008);
  drum('#1f2d3a',.05,r*.82,.018);
  drum('#778891',.067,r*.315,.036);
  drum('#182432',.089,r*.225,.025);
  if(!outer)return;
  const face=paint('plate-id',384,384,(c,w,h)=>{
    c.translate(w/2,h/2);c.textAlign='center';c.textBaseline='middle';
    c.fillStyle='#d8c4a9';c.font='bold 38px sans-serif';
    c.fillText('20  KG',0,-104);c.fillText('20  KG',0,104);
    c.strokeStyle='#b4c1cd';c.lineWidth=3;
    for(const rad of [151,142,68]){c.beginPath();c.arc(0,0,rad,0,Math.PI*2);c.stroke();}
    for(let i=0;i<32;i++){c.rotate(Math.PI/16);c.fillRect(-2,154,4,11);}
  },false);
  const print=sheet(g,face,0,.065,0,2*r,2*r,true);
  print.rotation.z=d*Math.PI*.5;
}

function bench(art) {
  const {fixed:f,group,box,form,cyl,sheet,paint,random}=art;
  const g=group(f,-4.8,0,-.82);
  const steel='#566979',black='#16202a',silver='#94afb9';
  const mat=paint('rubber-floor',512,512,(c,w,h)=>{
    c.fillStyle='#1b2831'; c.fillRect(0,0,w,h);
    for(let i=0;i<10500;i++){
      c.fillStyle=i%2?'#b6d4ea1a':'#03070f47';
      c.fillRect(random()*w,random()*h,1+random()*1.3,1.3);
    }
    for(let x=0;x<w;x+=128)for(let y=0;y<h;y+=128){
      c.strokeStyle='#090f17';c.lineWidth=2;c.strokeRect(x,y,128,128);
      c.strokeStyle='#8fb8c231';c.lineWidth=1;c.strokeRect(x+2,y+2,125,125);
    }
    c.fillStyle='#0209158f';c.fillRect(209,96,112,302);
    for(const x of [98,391])c.fillRect(x,37,36,314);
  });
  sheet(g,mat,0,.046,-.14,3.99,4.17,true);
  const pad=group(g,0,.575,0);
  form(pad,'#672124',[[-.095,0,0],[-.094,.306,1.121],[-.072,.32,1.14],
    [.046,.32,1.14],[.081,.3,1.115],[.082,0,0]],.24);
  for(const d of [-1,1]) {
    box(g,'#b06349',d*.293,.654,0,.01,.007,2.11);
    box(g,'#8b443e',d*.321,.606,0,.012,.011,2.11);
    box(g,black,0,.086,d*.888,.827,.079,.198);
    box(g,steel,0,.285,d*.888,.135,.423,.14);
    for(const a of [-1,1]) {
      box(g,'#0c141d',a*.388,.084,d*.888,.105,.104,.20);
      cyl(g,silver,a*.098,.123,d*.888,.021,.013);
    }
    const x=d*1.13;
    box(g,black,x,1.35,-.67,.127,2.7,.144);
    box(g,steel,x,.115,-.46,.21,.148,2.16);
    box(g,'#424f5c',x,1.37,-.589,.107,2.55,.021);
    for(let i=0;i<16;i++)cyl(g,'#080f1a',x,.48+i*.133,-.572,.026,.023).rotation.x=Math.PI/2;
    for(const z of [-1.465,.543])box(g,black,x,.112,z,.224,.164,.14);
    box(g,'#85919a',x,1.689,-.491,.143,.059,.256);
    box(g,black,x,1.731,-.359,.144,.144,.039);
    for(let j=0;j<3;j++)plate(art,g,x+d*(.184+j*.133),1.77,-.39,.479-j*.022,d,
      j===1?'#863628':'#192735',j===2);
    for(let j=0;j<3;j++)cyl(g,j===1?'#49545b':silver,1.715*d+.035*d*j,1.77,-.39,.086,.031).rotation.z=Math.PI/2;
    for(let j=0;j<6;j++)cyl(g,'#61747f',d*(.61+j*.024),1.77,-.39,.046,.011).rotation.z=Math.PI/2;
  }
  box(g,steel,0,2.59,-.67,2.41,.089,.104);
  box(g,black,0,.456,0,.20,.095,2.16);
  cyl(g,silver,0,1.77,-.39,.044,3.84).rotation.z=Math.PI/2;
  // Cloth loops over the bar and hangs down at two different lengths.
  for(let i=0;i<9;i++) {
    const x=.204+.043*i, depth=.018*Math.sin(i*2),len=.54+.043*Math.sin(i*.7);
    const color=['#b2b6af','#929e9d','#7c8585','#aeb8b6'][i%4];
    box(g,color,x,1.812,-.39,.049,.048,.155);
    for(const d of [-1,1]) {
      const h=d>0?len:len*.68;
      box(g,color,x,1.8-h*.5,-.39+d*(.068+depth),.051,h,.035).rotation.x=-.055*d;
      if(d>0)box(g,'#424b54',x,1.852-h,-.274+depth,.052,.014,.01);
    }
  }
}

export function gymDetails(art) {
  bench(art);
  const {fixed:f,group,box,cyl,sheet,paint,sign}=art;
  const dial=paint('gym-clock',384,384,(c,w,h)=>{
    c.translate(w/2,h/2);
    c.fillStyle='#d4d1c2';c.beginPath();c.arc(0,0,187,0,Math.PI*2);c.fill();
    c.fillStyle='#15212c';c.font='700 34px sans-serif';c.textBaseline='middle';c.textAlign='center';
    for(let i=0;i<60;i++){
      const a=i*Math.PI/30;
      c.save();c.rotate(a);c.fillRect(-2,-182,4,i%5?9:18);c.restore();
      if(!(i%5))c.fillText(String(i/5||12),Math.sin(a)*140,-Math.cos(a)*140);
    }
    for(const [a,w,h] of [[1.05,12,95],[.2,8,139],[3.8,4,153]]) {
      c.save();c.rotate(a);if(w===4)c.fillStyle='#b5311a';c.fillRect(-w/2,-h,w,18+h);c.restore();
    }
  },false);
  cyl(f,'#111c26',2.02,2.8,-5.26,.524,.148).rotation.x=Math.PI/2;
  sheet(f,dial,2.02,2.8,-5.169,.987,.987);
  sign(f,'GYM   •   B1',2.02,2.055,-5.267,1.29,.224,'#f1d199','#20323e');
  // Locker seams, number plates, hinges and vents.
  for(let j=-1;j<=1;j++){
    const g=group(f,6.42+j*.552,0,-4.55);
    for(const d of [-1,1])box(g,'#30404b',d*.252,1.24,.004,.018,2.37,.02);
    for(const y of [.38,1.76])box(g,'#7f8d92',.249,y,.032,.034,.095,.042);
    sign(g,'0'+(j+5),0,1.81,.024,.183,.097,'#fff6da','#22313d');
    for(let i=0;i<4;i++)box(g,'#111f29',0,.195+i*.063,.01,.317,.019,.016);
  }
  for(const x of [-5.4,-2.2,.86,3.81,6.5]){
    for(const y of [3.65,3.83])cyl(f,'#394655',x,y,-5.01,.083,.096).rotation.z=Math.PI/2;
  }
  // Extinguisher with a looped black hose beside the fire exit.
  cyl(f,'#872422',5.5,.485,-4.83,.181,.933);
  cyl(f,'#b1a493',5.5,.544,-4.83,.182,.26);
  box(f,'#19232c',5.531,1.146,-4.838,.318,.044,.077);
  cyl(f,'#20242d',5.728,.802,-4.78,.025,.55).rotation.z=.095;
  sign(f,'소 화 기',5.5,1.52,-5.19,.416,.18,'#f9e5cb','#95281d');
}

// A faint compass arc at foot level indicates facing when the actor comes to rest.
export function footCompass(art) {
  const m=art.paint('foot-compass',256,256,c=>{
    c.translate(128,128);
    c.strokeStyle='#ffda99';c.lineWidth=2.4;
    for(let i=0;i<4;i++){
      c.beginPath();c.arc(0,0,92,.084,Math.PI/2-.084);c.stroke();
      c.rotate(Math.PI/2);
    }
    c.fillStyle='#ffda99';
    for(let i=0;i<32;i++){
      c.fillRect(-1,95,2,i%8===0?9:3);
      c.rotate(Math.PI/16);
    }
    c.beginPath();c.moveTo(-15,99);c.lineTo(0,122);c.lineTo(15,99);c.lineTo(0,106);c.closePath();
    c.fillStyle='#fff2cd';c.fill();
  },false);
  m.opacity=.76;
  const ring=art.sheet(art.fixed,m,0,.063,0,1.39,1.39,true);
  ring.rotation.order='YXZ';
  return ring;
}

// The documents are legible at investigation distance without revealing the culprit.
export function displaySurface(art,x,z) {
  const m=art.paint('monitor-display',512,288,(c,w,h)=>{
    c.fillStyle='#102138';c.fillRect(0,0,w,h);
    c.fillStyle='#23435d';c.fillRect(0,0,w,35);
    c.font='bold 18px sans-serif';c.fillStyle='#bbe2f8';c.fillText('한결경찰서    수사 기록',14,24);
    c.fillStyle='#467a9a';c.fillRect(12,49,125,222);
    for(let j=0;j<7;j++){
      c.fillStyle=j===1?'#fdc17f':'#8cbbcd';c.fillRect(22,60+j*29,100-(j%3)*13,8);
    }
    c.fillStyle='#192f49';c.fillRect(150,50,346,128);
    c.lineWidth=2;c.strokeStyle='#5cb8d7';c.beginPath();
    for(let j=0;j<66;j++)c.lineTo(154+j*5,119+25*Math.sin(j*.3)+12*Math.cos(j*1.31));
    c.stroke();
    for(let j=0;j<4;j++){
      c.fillStyle=j===3?'#f0c084':'#6396b4';c.fillRect(152,191+j*21,280-j%3*55,6);
    }
    c.fillStyle='#ccdfeb13';for(let j=0;j<h;j+=4)c.fillRect(0,j,w,1);
  },false);
  art.sheet(art.fixed,m,x,1.5,z+.091,1.29,.726);
}
