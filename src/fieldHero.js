import { softFace } from './fieldFace.js';
import { ridge } from './fieldSculpt.js';

// Short, tapered sides under a swept-up top, leaving the forehead and the thick
// brows in view. The spikes at the crown bounce a little with each step.
export function detectiveHead(art,head) {
  const {group,form}=art;
  const animateFace=softFace(art,head);
  const hair=group(head);
  hair.scale.set(1,.905,.955);
  const ink='#1f1a22',jet='#2a2027',cocoa='#3b2a2f',tone=[jet,cocoa,'#34262c','#412d34'];
  form(hair,ink,[[-.062,0,0,-.049],[-.046,.088,.055,-.065],[-.025,.117,.075,-.064],[.008,.134,.087,-.066],
    [.066,.152,.111,-.042],[.131,.16,.134,-.022],[.17,.16,.138,-.007],
    [.206,.156,.135,-.005],[.245,.14,.121,-.008],[.276,.107,.1,-.01],
    [.292,.068,.07,-.014],[.298,0,0]],1,40);
  const lock=(parent,color,points,axis,depth=.7,n=14)=>ridge(art,parent,color,points,axis,depth,n);
  // Close-cropped back and sides: short flat strokes lying along the skull.
  for(let row=3;row>=0;row--)for(let i=-4;i<=4;i++) {
    const a=(i+(row%2)*.5)*.3,s=Math.sin(a),c=Math.cos(a),y=262-row*62,w=[143,160,155,132][row],z=[-10,-10,-32,-54][row],r=[126,139,124,94][row];
    lock(hair,[ink,'#241c24','#221c24'][(i+row+6)%3],[
      [s*w*.86,y+24,z-c*r*.86,8],[s*w,y-6,z-c*r,29],[s*w,y-50,z-c*r,25],[s*w*.93,y-112+13*(i%2),z-c*r*.9,0]
    ],[s,.1,-c],.26,12);
  }
  for(const d of [-1,1]) {
    const side=(color,points,depth=.4)=>lock(hair,color,points.map(([x,y,z,r])=>[x*d,y,z,r]),[d,.1,.2],depth,12);
    // Sideburns, temples and the tapered hair over the ears.
    side(ink,[[132,214,74,12],[147,160,56,29],[151,100,34,25],[150,28,22,3]],.3);
    side(ink,[[146,190,30,14],[156,130,10,34],[153,76,-10,28],[144,20,-30,4]],.3);
    side(jet,[[139,214,72,4],[153,178,50,24],[158,136,14,20],[155,104,-22,0]]);
    side('#2f232a',[[145,226,30,4],[160,190,6,25],[163,146,-28,21],[156,106,-62,0]]);
    side(jet,[[148,214,-22,4],[160,172,-44,24],[153,122,-72,20],[136,80,-96,0]]);
    side('#271e27',[[156,112,6,2],[158,86,-18,16],[150,56,-46,14],[134,24,-70,0]]);
  }
  // Swept-up rows, tallest at the front and leaning to one side.
  const sweep=(parent,y,z,span,count,rise,back,r,shift)=>{
    for(let i=0;i<count;i++) {
      const u=count===1?0:2*i/(count-1)-1,x=u*span,q=u*u;
      const h=rise*(1-.34*q)*(1+.13*((i*5)%3-1)),lean=16+shift*(i%2?1:.4)+14*u;
      lock(parent,tone[(i*3+count)%4],[
        [x*1.02,y-26*q,z-46*q,r*.35],[x*1.04+lean*.12,y+h*.34-22*q,z+13-44*q,r],
        [x+lean*.5,y+h*.72-20*q,z-back*.3-36*q,r*.82],[x+lean,y+h-14*q,z-back-26*q,0]
      ],[0,.3,1],.78,16);
    }
  };
  sweep(hair,254,-78,54,4,60,30,36,2);
  sweep(hair,248,-36,84,6,84,40,38,8);
  sweep(hair,238,22,112,6,96,50,38,12);
  sweep(hair,212,70,112,7,122,56,35,16);
  sweep(hair,156,118,112,8,158,54,30,18);
  art.batch(hair);
  const wave=group(hair,0,.262,.03);
  for(const [x,h,lean,z] of [[-34,74,-18,8],[2,92,26,16],[38,70,34,2]])lock(wave,x?cocoa:'#48333a',[
    [x,-10,z,10],[x+lean*.2,h*.38,z+8,19],[x+lean*.6,h*.74,z,12],[x+lean,h,z-18,0]],[0,.2,1],.75,14);
  art.batch(wave);
  return (t,phase,weight,run,inspect,greeting)=>{
    wave.rotation.z=.03*Math.sin(t*1.9)+weight*(.06+.05*run)*Math.cos(phase-.26);
    wave.rotation.x=.035*Math.cos(t*1.8)+weight*.08*Math.sin(phase);
    animateFace(t,weight,inspect,greeting);
  };
}

export function silk(art,body) {
  const {form,box,oval,group,batch}=art;
  const teal='#188580',deep='#114449',gold='#edbb67';
  form(body,deep,[[.406,.135,.158],[.441,.205,.18],[.5,.212,.19],[.535,.18,.177],[.55,.125,.123]]);
  form(body,teal,[[.427,.181,.169],[.457,.214,.196],[.471,.219,.193],[.513,.206,.174],[.545,.152,.149]]);
  // Turned-up navy lapels over the green neckerchief.
  form(body,'#142139',[[.436,.215,.144,-.066],[.49,.242,.152,-.066],[.548,.25,.153,-.063],
    [.558,.242,.142,-.063],[.539,.202,.125,-.057]],.75);
  for(const d of [-1,1]) {
    const fold=(shade,points,depth)=>ridge(art,body,shade,
      points.map(([x,y,z,r])=>[d*x,y,z,r]),[0,0,1],depth);
    fold('#111b30',[[28,196,174,2],[99,327,176,74],[153,442,155,56],[228,543,30,26],[228,532,-37,0]],.25);
    fold('#344866',[[42,212,177,1],[115,332,182,60],[166,435,170,54],[235,553,60,17],[233,546,4,0]],.29);
    fold('#405475',[[93,364,189,1],[169,435,180,42],[224,531,104,21],[219,548,45,0]],.3);
    fold('#667891',[[47,230,187,0],[104,328,200,4],[188,458,191,4],[221,505,141,0]],1);
    for(const y of [.08,.167])oval(body,gold,d*.048,y,.176,.012,.012,.011);
  }
  // A miniature folded letter, like the pin on his dialogue portrait.
  const letter=group(body,.13,.341,.214);
  letter.rotation.set(.035,.12,-.15);
  box(letter,'#754325',0,0,0,.118,.079,.015);
  box(letter,gold,0,0,.009,.11,.07,.008);
  box(letter,'#ffe5a2',0,.028,.014,.109,.009,.005);
  for(const d of [-1,1]){
    box(letter,'#925128',d*.026,.011,.016,.065,.007,.005).rotation.z=d*.59;
    box(letter,'#c7843f',d*.038,-.021,.015,.04,.004,.004).rotation.z=-d*.61;
  }
  oval(letter,'#e35146',0,-.01,.018,.013,.013,.006);
  batch(letter);
  const knot=group(body,.155,.473,-.164);
  const tails=[];
  oval(knot,teal,0,0,0,.091,.08,.073);
  oval(knot,gold,.007,.002,-.039,.06,.059,.052);
  oval(knot,'#af4036',.007,.002,-.079,.034,.034,.021);
  batch(knot);
  for(const d of [-1,1]) {
    const tail=group(knot,0,0,-.013);
    const len=d===1?.51:.35;
    const color=d>0?teal:deep;
    // Include the woven stripe in the strip to keep it flush even when edge-on.
    const edge=[[-len,.029,.009],[-len+.053,.071,.012],[-len+.074,.081,.012],
      [-len+.086,.083,.013],[-len+.098,.084,.013],[-len+.15,.077,.016,.008],[0,.047,.021,-.012]];
    for(let i=1;i<edge.length;i++){
      form(tail,i===2 || i===4?gold:color,edge.slice(i-1,i+1)).rotation.y=-.14;
    }
    batch(tail);
    tails.push({tail,d});
  }
  return (phase,weight,t,run,turn)=>{
    for(const {tail,d} of tails) {
      const wave=Math.sin(phase*2+d*.46)*weight;
      tail.rotation.set(.24+.09*d+.048*Math.sin(2.33*t+d)+weight*(.55+.31*run)+.129*wave,
        turn*.53+.096*wave,.235+.145*d+.071*Math.cos(t*1.75)+weight*(.18+.11*Math.cos(phase+d))+turn*.21);
    }
  };
}
