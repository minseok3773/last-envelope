import { materialDetail } from './fieldMaterials.js';
// Surfaces are authored in scene space. Build the layers once, then let the
// perspective camera and depth buffer handle them in both rendering paths.

function haze(c,x,y,rx,ry,color,amount) {
  c.save();c.translate(x,y);c.scale(rx,ry);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color);g.addColorStop(1,color+'00');
  c.globalAlpha=amount;c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}

// Fine pores over coarser patches of old paint or aggregate. Reuse a small
// canvas, interpolating each successive band at its own spatial frequency.
export function patina(c,w,h,wall,night,rand) {
  const layer=document.createElement('canvas');
  c.save();
  c.globalCompositeOperation='soft-light';
  for(const [size,strength] of [[18,.57],[57,.38],[166,.32],[456,.29]]) {
    layer.width=size;layer.height=wall?Math.ceil(size*.4):size;
    const n=layer.getContext('2d');
    if(!n.createImageData)continue;
    const noise=n.createImageData(size,layer.height);
    for(let i=0;i<noise.data.length;i+=4) {
      const v=(rand()*255)|0;
      noise.data[i]=noise.data[i+1]=noise.data[i+2]=v;
      noise.data[i+3]=255;
    }
    n.putImageData(noise,0,0);
    c.globalAlpha=strength*(night?.65:.37)*(wall?.7:1);c.drawImage(layer,0,0,w,h);
  }
  c.restore();
  if(wall && h>200 && w/h>1) {
    for(let j=0;j<4;j++){
      const x=(j+.5)*w*.25;
      haze(c,x,.21*h,w*.18,h*.45,night?'#9dbac0':'#ffebc2',.23);
    }
    for(let i=0;i<54;i++){
      const x=rand()*w,y=(.19+rand()*.7)*h;
      const length=(.026+rand()*.22)*h;
      const g=c.createLinearGradient(x,y,x,y+length);
      g.addColorStop(0,'#09152047');g.addColorStop(1,'#09152000');
      c.fillStyle=g;
      for(let j=0;j<5;j++)c.fillRect(x+rand()*13,y,1+rand()*3,length*(.5+rand()*.5));
    }
    const edge=c.createLinearGradient(0,h*.78,0,h);
    edge.addColorStop(0,'#06132200');edge.addColorStop(1,'#030b13ae');
    c.fillStyle=edge;c.fillRect(0,h*.78,w,h*.22);
  } else if(!wall) {
    // Scuffs form broken lines, concentrated on the routes across the floor.
    c.save();
    for(let j=0;j<470;j++) {
      c.save();c.translate(w*rand(),h*rand());c.rotate(rand()*Math.PI);
      c.fillStyle=j%3?'#151b223a':'#c7c0a637';
      for(let i=0;i<4;i++)c.fillRect(rand()*15,rand()*3,rand()*13,.35+rand());
      c.restore();
    }
    c.restore();
  }
}

export function wallBase(art,g,width,night,warm) {
  const {paint,sheet,random}=art;
  const m=paint('skirting',1024,128,(c,w,h)=>{
    c.fillStyle=warm?'#765341':night?'#345052':'#708991';c.fillRect(0,0,w,h);
    const a=c.createLinearGradient(0,0,0,h);
    a.addColorStop(0,'#07152599');a.addColorStop(.16,'#4da4ac18');
    a.addColorStop(.62,'#131c2b17');a.addColorStop(1,'#030b16d9');
    c.fillStyle=a;c.fillRect(0,0,w,h);
    for(let i=0;i<410;i++) {
      const x=random()*w,y=i%2?random()*16:h-random()**2*105;
      for(let j=0;j<7;j++) {
        c.fillStyle=j%3?'#0d172459':'#deb78438';
        c.fillRect(x+random()*14,y+random()*9,1+random()*3,.6+random()*4);
      }
    }
    patina(c,w,h,true,night,random);
  });
  m.transparent=false;m.depthWrite=true;
  materialDetail(m,'metal',5,1,.68);
  sheet(g,m,0,.57,.048,width,1.14);
}

// Render the view through a window on a wider strip. The glass and reflections
// stay on the frame, while distant buildings drift as the viewer passes by.
export function skyline(art,g,x,z,w,night) {
  const {random:rand,paint,sheet}=art;
  const city=paint('horizon-'+x,1280,320,(c,W,H)=>{
    const sky=c.createLinearGradient(0,0,0,H);
    sky.addColorStop(0,night?'#102442':'#a3cbd6');
    sky.addColorStop(.64,night?'#41637d':'#e8e6db');
    sky.addColorStop(1,night?'#192e43':'#b7ced6');
    c.fillStyle=sky;c.fillRect(0,0,W,H);
    for(let row=0;row<3;row++) {
      const tones=night?['#38536b','#253c54','#132739']:['#afc5cc','#91a8b1','#6a8794'];
      for(let x=-15;x<W;) {
        const width=28+rand()*84+row*14,top=26+row*65+rand()*130;
        c.fillStyle=tones[row];c.fillRect(x,top,width,H-top);
        c.fillRect(x+width*.15,top-8,width*.34,9);
        if(rand()>.48) {
          c.fillRect(x+8,top-37,2,38);
          c.fillStyle='#fc806a';c.fillRect(x+7,top-38,4,3);
        }
        c.fillStyle='#07142336';c.fillRect(x,top,width*.18,H-top);
        for(let j=top+8;j<H;j+=11+row*3) {
          for(let i=x+width*.21;i<x+width-6;i+=10+row*3){
            c.fillStyle=night && rand()<.27 ?
              (rand()<.56?'#ffdd92cb':'#ace0f4bf'):'#1c37444b';
            c.fillRect(i,j,6+row,4+row);
          }
        }
        x+=width+rand()*9;
      }
    }
    for(let i=0;i<65;i++){
      const x=rand()*W,y=130+rand()*180;
      const hue=i%4===0?'#ffd698':'#85cfff';
      haze(c,x,y,16,17,hue,.26);haze(c,x,y,4,4,hue,.83);
    }
    const copy=document.createElement('canvas');copy.width=W;copy.height=H;
    copy.getContext('2d').drawImage(c.canvas,0,0);
    c.save();c.filter='blur(2.4px)';c.drawImage(copy,0,0);c.restore();
  },false);
  city.transparent=false;city.depthWrite=true;
  city.map.repeat.x=.56;
  const view=sheet(g,city,0,2.33,.097,w,1.98);
  const glass=paint('wet-glass',768,320,(c,W,H)=>{
    const frost=c.createLinearGradient(0,0,0,H);
    frost.addColorStop(0,'#0c202da7');frost.addColorStop(.66,'#78becc27');frost.addColorStop(1,'#d0eaff78');
    c.fillStyle=frost;c.fillRect(0,0,W,H);
    for(let i=0;i<(night?690:90);i++) {
      const x=rand()*W,y=rand()*H,r=.5+rand()**3*2.1;
      c.fillStyle='#04172860';c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
      c.fillStyle='#dcf6febf';c.fillRect(x-r*.49,y+r*.3,r,.77);
      if(night && i%12===0) {
        c.strokeStyle='#bbdbee48';c.lineWidth=.3+rand();
        c.beginPath();c.moveTo(x,y);
        for(let j=0;j<6;j++)c.lineTo(x+rand()*3,y-j*7);
        c.stroke();
      }
    }
    c.fillStyle='#dbfaff28';c.fillRect(0,64,W*.51,5);
    c.fillRect(0,76,W*.51,3);c.fillRect(W*.79,64,W*.21,6);
  },false);
  sheet(g,glass,0,2.33,.141,w,1.98);
  return (eye)=>{
    const ratio=(x-eye.x)/Math.max(.7,eye.z-z);
    view.material.map.offset.x=.22+.211*Math.tanh(ratio*.95);
  };
}

// Buildings on the far bank stay behind the railing, water and bridge.
export function outside(art,night,river) {
  const {fixed:f,group,box,sheet,paint,random}=art;
  const g=group(f,0,0,river?-19:-12.8);
  const faces=[0,1,2].map(k=>paint('facade'+k,256,512,(c,w,h)=>{
    c.fillStyle=(night?['#1f3545','#263549','#152837']:['#647684','#80919b','#879da6'])[k];
    c.fillRect(0,0,w,h);
    const gloss=c.createLinearGradient(0,0,0,h);
    gloss.addColorStop(0,night?'#36698d26':'#ffe3d551');gloss.addColorStop(1,'#101e2ad8');
    c.fillStyle=gloss;c.fillRect(0,0,w,h);
    for(let j=0;j<12;j++) {
      const y=j*46+19;
      c.fillStyle='#0e243546';c.fillRect(0,y-8,w,2);
      for(let i=0;i<6;i++) {
        const x=i*42+8;
        c.fillStyle='#1a2637ab';c.fillRect(x,y,31,29);
        const lit=random()<(night?.32:.08);
        c.fillStyle=lit?(random()<.7?'#ffe4aa':'#cef8ff'):'#83a5bf53';
        c.fillRect(x+2,y+2,27,23);
        c.fillStyle='#14253092';c.fillRect(x+18,y,2,26);
        if(lit)haze(c,x+12,y+13,36,34,'#ffb054',.24);
      }
    }
  },false));
  for(const m of faces){m.transparent=false;m.depthWrite=true;}
  for(let i=-8;i<=8;i++) {
    const x=i*5.2,height=3.4+random()*7.6,z=-(i%3)*.9-2;
    box(g,'#304756',x,height/2,z,4.93,height,3.1);
    box(g,'#4f6370',x+.3,height+.27,z,2.17,.57,2.48);
    sheet(g,faces[(i+9)%3],x,height/2,z+1.56,4.93,height);
  }
  box(g,'#334b58',0,-.22,2.3,88,.91,6.91);
  if(!river)return;
  const water=paint('river',1024,256,(c,w,h)=>{
    const sky=c.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#688d9b');sky.addColorStop(.85,'#254254');sky.addColorStop(1,'#172d3e');
    c.fillStyle=sky;c.fillRect(0,0,w,h);
    for(let i=0;i<16000;i++) {
      const x=random()*w,y=random()*h;
      c.fillStyle=i%3?'#111b304a':'#c4e8f747';
      c.fillRect(x,y,random()*11,random()*1.3);
    }
    for(let i=0;i<11;i++)for(let j=0;j<130;j++) {
      c.fillStyle=i%2?'#ffc7905c':'#bdefff42';
      c.fillRect(50+i*93+(random()+random()-1)*17,j+random()*9,random()*5,random()*2);
    }
  },false);
  water.transparent=false;water.depthWrite=true;
  sheet(f,water,0,-.37,-12.62,56,14.1,true);
  box(f,'#263c51',0,1.47,-14.5,55,.42,1.2);
  for(let i=-5;i<=5;i++){
    box(f,'#4b6171',5*i,.5,-14.5,.63,2.03,.824);
    box(f,'#253549',5*i,2.41,-14.1,.047,1.75,.075);
    box(f,'!#ffdb9b',5*i,3.24,-14.1,.25,.063,.123);
  }
}
