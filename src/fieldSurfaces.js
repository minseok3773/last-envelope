import { materialDetail, scenery } from './fieldMaterials.js';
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
  scenery(city,'city',(c,img,W,H)=>{
    c.drawImage(img,0,365,1536,249,0,0,W,H);
    c.fillStyle=night?'#071b3970':'#ffedcc28';c.fillRect(0,0,W,H);
  });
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
  const bank=group(f,0,0,river?-24:-17.5);
  function panorama(band) {
    const m=paint('block'+band,1536,band===1?304:352,(c,W,H)=>{
      const sky=c.createLinearGradient(0,0,0,H);
      sky.addColorStop(0,'#8b9cba');sky.addColorStop(1,'#26394c');
      c.fillStyle=sky;c.fillRect(0,0,W,H);
      for(let j=0;j<W;j+=55) {
        const y=random()*H*.7;
        c.fillStyle='#354754';c.fillRect(j,y,51,H-y);
        for(let k=y+5;k<H;k+=14) {
          c.fillStyle=random()>.6?'#fcd799':'#162b3e';c.fillRect(j+9,k,23,8);
        }
      }
    },false);
    m.transparent=false;m.depthWrite=true;
    scenery(m,'city',(c,img,W,H)=>{
      const [sy,h]=[[0,358],[364,301],[671,352]][band];
      c.drawImage(img,0,sy,1536,h,0,0,W,H);
      c.fillStyle=night?'#06132945':'#7b92a016';c.fillRect(0,0,W,H);
    });
    return m;
  }
  const shops=panorama(0),city=panorama(1),homes=panorama(2);
  sheet(bank,river?city:homes,0,river?4.32:5.32,0,river?67:47,river?12:10.7);
  if(!river)box(bank,'#434f5b',0,.061,2,41,.128,4.7);
  const leaves=paint('zelkova',768,768,()=>{},false);
  scenery(leaves,'zelkova',(c,img,w,h)=>{
    c.drawImage(img,0,0,w,h);
    c.globalCompositeOperation='source-atop';
    c.fillStyle=night?'#0316288f':'#1e40513d';c.fillRect(0,0,w,h);
  });
  leaves.transparent=false;leaves.alphaTest=.28;leaves.depthWrite=true;
  // A continuous street frontage with a separate curb, trees and lit street
  // furniture gives the closer planes real parallax as the camera turns.
  for(const d of [-1,0,1]) {
    const block=group(f,d*19,0,d?0:21);
    block.rotation.y=d?-d*Math.PI/2:Math.PI;
    sheet(block,d===1?homes:shops,0,5.55,0,49,11.18);
    const offset=d?(river?7:4):0,width=d?(river?25:32):35;
    box(block,'#4b5864',offset*d,.076,1.94,width,.19,3.84);
    box(block,'#929797',offset*d,.103,3.86,width,.138,.165);
    for(let i=-2;i<=2;i++) {
      const x=i*5.37+offset*d;
      if(i%2===0) {
        const h=5.9+random()*2.5;
        sheet(block,leaves,x,.14+h/2,3.15,h*.94,h);
        box(block,'#344249',x,.21,3.1,1.33,.21,1.26);
        box(block,'#343637',x,.34,3.1,1.23,.073,1.16);
      } else {
        box(block,'#223646',x,2.08,3.44,.091,4.02,.091);
        box(block,'#293443',x,4.14,3.86,.119,.1,.94);
        box(block,'!#ffe2ac',x,4.044,4.22,.31,.115,.61);
        const lamp=paint('streetglow',128,128,c=>haze(c,64,64,64,64,'#ffd899',.64),false);
        sheet(block,lamp,x,4.02,4.6,2.39,1.8);
        sheet(block,lamp,x,.016,5.32,4.83,2.87,true).material.opacity=.6;
      }
    }
    for(let i=-4;i<=4;i++)box(block,'#c2c1af',i*3.95,.003,6.18,2.31,.011,.054);
  }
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
  scenery(water,'city',(c,img,w,h)=>{
    c.globalAlpha=.51;
    // Offset narrow horizontal strips so reflected lights break into
    // ripples instead of stretching in straight lines across the water.
    for(let j=0;j<h;j++) {
      const offset=13+8*Math.sin(j*1.84)+4*Math.sin(j*.27);
      c.drawImage(img,offset,621+44*j/h,1508,1,0,j,w,1);
    }
  });
  water.transparent=false;water.depthWrite=true;
  sheet(f,water,0,-.37,-12.62,56,14.1,true);
  box(f,'#263c51',0,1.47,-14.5,55,.42,1.2);
  for(let i=-5;i<=5;i++){
    box(f,'#4b6171',5*i,.5,-14.5,.63,2.03,.824);
    box(f,'#253549',5*i,2.41,-14.1,.047,1.75,.075);
    box(f,'!#ffdb9b',5*i,3.24,-14.1,.25,.063,.123);
  }
}
