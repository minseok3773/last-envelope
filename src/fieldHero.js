import { softFace } from './fieldFace.js';
import { ridge } from './fieldSculpt.js';

// The layered fringe shares the head transform. The little cowlick at the
// crown responds to each step without covering the eyes or the eyebrows.
export function detectiveHead(art,head) {
  const {group,form}=art;
  const animateFace=softFace(art,head);
  const hair=group(head);
  hair.scale.set(1,.905,.955);
  const ink='#2b212b',jet='#3a2932',cocoa='#50343a';
  form(hair,ink,[[-.066,0,0,-.049],[-.048,.093,.058,-.065],[-.025,.121,.078,-.064],[.008,.137,.089,-.066],
    [.066,.155,.112,-.042],[.131,.163,.136,-.021],[.163,.163,.14,-.004],
    [.206,.161,.135,-.001],[.245,.143,.121,-.005],[.284,.107,.1,-.002],
    [.301,.072,.076,-.014],[.308,0,0]],1,40);
  const lock=(color,points,axis,depth=.72,n=12)=>ridge(art,hair,color,points,axis,depth,n);
  // Shorter layers converge at the nape. One side parts a little higher.
  for(let i=-4;i<=4;i++) {
    const q=(i/4)**2;
    lock([ink,'#352631','#402c32'][(i+6)%3],[
      [i*15+22,288-49*q,-64,3],[i*26+18,214-20*q,-148+43*q,28],
      [i*32+3,125,-170+52*q,29],[i*32-8,42,-154+53*q,25],
      [i*29-12,-5,-137+46*q,16],[i*24-18,-48+16*q,-109+36*q,.1]
    ],[0,0,-1],.49,16);
  }
  // A loose side part, with each lock curling away from the face at its tip.
  for(let i=-3;i<=3;i++){
    const q=(i/3)**2, x=36*i;
    lock([jet,cocoa,'#462f36'][(i+3)%3],[
      [x,157-26*q,129-42*q,2],[x*1.07-13,225-42*q,121-46*q,42],
      [x*.99-8,285-51*q,58-28*q,39],[x*.89+17,291-41*q,-29,44],
      [x*.88+28,228-47*q,-147+36*q,32],[x*1.05+15,125-40*q,-178+46*q+4*i,0]
    ],[1,.25,0],.92,20);
  }
  const fringe=(color,points,depth=.72)=>lock(color,points,[0,.35,1],depth,20);
  fringe(jet,[[27,265,60,0],[-63,252,101,55],[-125,176,87,50],[-141,102,72,28],[-123,53,89,0]]);
  fringe(cocoa,[[14,289,25,0],[-71,252,119,47],[-101,175,128,45],[-94,140,119,32],[-65,109,128,0]]);
  fringe('#553640',[[55,265,57,0],[2,250,131,49],[-35,177,158,52],[-49,144,153,32],[-71,111,138,0]]);
  fringe(jet,[[41,255,73,3],[45,203,143,39],[26,154,161,28],[7,118,161,16],[-14,91,147,0]]);
  fringe(cocoa,[[15,267,86,0],[72,240,130,45],[99,182,127,40],[110,121,103,25],[126,75,91,0]]);
  fringe('#50333b',[[34,247,94,0],[76,209,148,28],[75,164,151,25],[84,122,134,16],[99,99,111,0]]);
  fringe(cocoa,[[-50,206,120,0],[-69,175,135,21],[-75,148,134,16],[-73,119,126,0]],.6);
  for(const d of [-1,1]){
    const side=(color,points,depth)=>lock(color,points.map(([x,y,z,r])=>[x*d,y,z,r]),[d,0,.38],depth,16);
    side(ink,[[133,21,56,0],[148,75,46,28],[153,144,30,43],[147,157,-58,41],[125,98,-106,0]]);
    side(jet,[[97,223,69,5],[143,192,70,40],[156,124,53,32],[149,65,54,22],[129,19,59,0]],.8);
    side(cocoa,[[77,257,42,2],[137,230,57,42],[161,167,45,40],[169,124,24,27],[190,90,-8,0]],.64);
    side('#472f3e',[[86,224,53,4],[155,202,-18,39],[166,140,-51,32],[161,92,-76,23],[179,59,-88,0]]);
    side(jet,[[117,233,-31,0],[146,178,-63,38],[136,122,-108,31],[117,56,-119,23],[94,2,-132,0]]);
    side('#392633',[[155,137,13,0],[161,94,-21,30],[143,46,-76,34],[123,16,-90,18],[91,-32,-117,0]]);
    side('#4b313c',[[97,250,79,0],[130,212,118,29],[146,161,101,24],[159,115,89,17],[183,103,72,0]],.76);
  }
  art.batch(hair);
  const wave=group(hair,.006,.278,.002);
  ridge(art,wave,cocoa,[[-41,-4,2,2],[-7,38,4,17],[29,71,11,12],[57,62,23,7],[64,33,39,0]],[0,0,1],.8,16);
  ridge(art,wave,jet,[[1,10,9,1],[-21,40,8,11],[-43,58,11,8],[-65,48,12,0]],[0,0,1],.7,12);
  art.batch(wave);
  return (t,phase,weight,run,inspect,greeting)=>{
    wave.rotation.z=.051*Math.sin(t*1.9)+weight*(.12+.08*run)*Math.cos(phase-.26);
    wave.rotation.x=.06*Math.cos(t*1.8)+weight*.14*Math.sin(phase);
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
