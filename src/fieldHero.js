import { softFace } from './fieldFace.js';
import { ridge } from './fieldSculpt.js';

// Sunyong keeps his swept-up hair, silver temples and envelope pin even
// at field scale. Everything here turns and tilts with the actual head.
export function detectiveHead(art,head) {
  const {group,form}=art;
  const animateFace=softFace(art,head);
  const hair=group(head);
  hair.scale.set(1,.875,.955);
  const ink='#1c202a',jet='#252734',slate='#343744';
  form(hair,ink,[[-.066,0,0,-.049],[-.048,.093,.058,-.065],[-.025,.121,.078,-.064],[.008,.137,.089,-.066],
    [.066,.155,.112,-.042],[.131,.163,.136,-.021],[.163,.163,.14,-.004],
    [.206,.161,.135,-.001],[.245,.143,.121,-.005],[.284,.107,.1,-.002],
    [.301,.072,.076,-.014],[.308,0,0]],1,40);
  const lock=(color,points,axis,depth=.72,n=12)=>ridge(art,hair,color,points,axis,depth,n);
  // Shorter layers converge at the nape. One side parts a little higher.
  for(let i=-4;i<=4;i++) {
    const q=(i/4)**2;
    lock([ink,'#222631','#272b36'][(i+6)%3],[
      [i*15+22,288-49*q,-64,3],[i*26+18,214-20*q,-148+43*q,28],
      [i*32+3,125,-170+52*q,29],[i*32-8,42,-154+53*q,25],
      [i*29-12,-5,-137+46*q,16],[i*24-18,-48+16*q,-109+36*q,.1]
    ],[0,0,-1],.49,16);
  }
  // The raised front wave curves up and over the skull, leaving the brow open.
  for(let i=-3;i<=3;i++){
    const q=(i/3)**2, x=35*i;
    const y=326-56*q+4*i+3*Math.sin(3*i);
    lock([slate,jet,'#303544'][(i+3)%3],[
      [x+10,130+25*Math.sin(i*1.12)**2-17*q,128-51*q,0],
      [x*1.11-9,182-22*q,138-51*q,35-6*q],
      [x*1.06-14,y-56,116-61*q,37],
      [x*.94+15,y,27-39*q,39],
      [x*.85+28,y-32,-76-6*q,35],[x*.88+28,231-47*q,-146+37*q,30],
      [x*1.05+15,144-46*q,-181+45*q+4*i,0]
    ],[1,.25,0],.92,24);
  }
  for(const d of [-1,1]){
    const side=(color,points,depth)=>lock(color,points.map(([x,y,z,r])=>[x*d,y,z,r]),[d,0,.38],depth);
    side(jet,[[101,137,80,2],[122,187,75,36],[148,222,9,39],[135,219,-82,34],[106,115,-129,0]]);
    side(ink,[[127,10,63,0],[145,65,46,24],[153,119,30,32],[157,160,-25,29],[136,153,-102,0]]);
    // A distinct silver fan on each temple, with charcoal peeking between the strands.
    side('#676a77',[[126,49,59,0],[146,91,54,28],[152,127,17,41],[159,149,-36,37],[133,150,-110,0]],.73);
    side('#abaeb7',[[114,121,91,0],[143,137,66,21],[166,159,25,23],[169,178,-23,16],[142,181,-95,0]],.74);
    side('#e3e0d7',[[115,114,95,0],[146,129,74,13],[173,149,32,14],[178,163,-11,9],[157,181,-78,0]],.69);
    side('#9699a3',[[122,86,78,0],[153,103,60,18],[174,123,13,21],[176,126,-37,16],[151,123,-103,0]],.68);
    side('#c1c4cc',[[125,84,78,0],[158,99,65,9],[180,113,27,9],[184,118,-6,5],[174,116,-57,0]],.79);
    side('#454652',[[135,16,59,0],[149,50,46,13],[153,71,33,17],[160,92,-20,1]],.65);
    side('#60616e',[[138,38,66,0],[152,61,54,8],[166,78,34,11],[169,88,5,0]],.63);
    // Carry the temple colour around the back of the head for the chase camera.
    side('#6d7380',[[171,144,0,0],[177,147,-39,12],[159,135,-95,16],[132,116,-131,12],[80,80,-157,0]],.86);
    side('#aaadb5',[[180,148,-12,0],[180,151,-52,6],[167,140,-95,7],[141,122,-130,7],[98,89,-152,0]],.88);
    side('#353845',[[149,174,18,0],[168,171,-48,15],[147,157,-98,16],[117,118,-134,11],[96,51,-152,0]],.7);
    side('#2b2e3b',[[173,115,2,0],[166,94,-42,17],[153,75,-90,16],[121,31,-127,12],[80,-12,-134,0]],.85);
    side(slate,[[118,147,101,0],[148,183,72,17],[167,206,18,19],[158,219,-44,18],[118,159,-132,0]],.65);
  }
  art.batch(hair);
  const wave=group(hair,-.03,.238,.106);
  ridge(art,wave,'#383b4a',[[0,-63,39,0],[-27,-11,39,23],[-23,50,24,32],
    [21,95,-17,28],[69,109,-72,15],[105,90,-141,0]],[.5,.55,1],.74,18);
  art.batch(wave);
  return (t,phase,weight,run,inspect,greeting)=>{
    wave.rotation.x=.024*Math.sin(t*1.8)+weight*(.075+.065*run)*Math.cos(phase*2-.26);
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
