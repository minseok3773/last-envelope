// Original character for the field and the dossier. Sculpt the locks in
// layers over a rounded crown so the outline reads even from a high camera.
export function detectiveHead(art,head) {
  const {group,form,oval,batch}=art;
  const skin='#ffdabd',hair='#392437',chestnut='#593546';
  form(head,skin,[
    [-.077,.026,.03,.05],[-.069,.066,.074,.044],[-.047,.106,.095,.03],
    [-.021,.129,.113,.017],[.021,.137,.127,.005],[.071,.132,.129,.002],
    [.118,.133,.127],[.18,.127,.121],[.229,.094,.097],[.26,0,0]
  ],.89);
  const eyes=group(head,0,.038,0);
  for(const d of [-1,1]) {
    oval(head,skin,d*.126,.017,-.002,.022,.036,.023);
    oval(head,'#ed9984',d*.14,.017,.005,.009,.022,.016);
    oval(head,'#ffd275',d*.136,-.012,.014,.01,.01,.01);
    const eye=(c,y,z,w,h,depth,dx=0)=>{
      const part=oval(eyes,c,d*.058+dx,y*1.09,z+.002,w*1.11,h*1.1,depth);
      part.rotation.y=d*.34;
    };
    eye('#392539',.003,.122,.033,.034,.008);
    eye('!#fff3e9',-.001,.124,.031,.029,.008);
    eye('!#1c2037',.001,.128,.022,.030,.007);
    eye('!#177e92',-.009,.131,.018,.019,.006);
    eye('!#172238',.006,.134,.012,.02,.005);
    eye('!#79f9eb',-.019,.134,.01,.005,.004);
    eye('!#fffaff',.012,.138,.0085,.0087,.004,-.007);
    eye('!#fff4bb',-.013,.141,.006,.0015,.002,.005);
    eye('!#fff4bb',-.013,.141,.0015,.006,.002,.005);
    eye('!#fcfef6',-.01,.139,.0037,.004,.003,.006);
    oval(head,hair,d*.056,.094,.118,.032,.005,.006).rotation.set(0,.35*d,-.058*d);
    oval(head,'#ff9d9b',d*.084,-.011,.107,.025,.009,.004).rotation.y=d*.6;
    for(let j=-1;j<=1;j++)oval(head,'!#ffe1be',d*(.084+j*.009),-.011,.113-j*.006,.0014,.004,.0017).rotation.z=-.37;


  }
  batch(eyes);
  oval(head,'#ffbb9b',0,.008,.13,.009,.008,.006);
  // Smile follows the curve of the cheeks.
  for(let i=-5;i<=5;i++)oval(head,'#8a4652',i*.00345,-.038+i*i*.00033,
    .128-.000099*i*i,.0029,.0026,.0026);
  form(head,hair,[[-.012,.09,.058,-.075],[.03,.131,.092,-.051],[.096,.147,.128,-.026],
    [.161,.155,.149,-.013],[.222,.143,.14,-.018],[.272,.094,.11,-.012],[.299,0,0,-.03]]);
  // Curving tapered sections, with a narrow copper glint along the ridge.
  function lock(x,y,z,w,h,twist,nod,shade) {
    const tuft=form(head,shade,[[-1,0,0,.1,.48],[-.79,.32,.34,.43,.25],
      [-.39,.71,.73,.41,.038],[0,.94,.96,.13],[.43,1,1,-.4,-.04],
      [.78,.74,.83,-1.28],[1,.1,.09,-1.87]]);
    tuft.position.set(x,y,z);tuft.scale.set(w,h,w*.72);
    tuft.rotation.set(nod>2?nod-Math.PI:nod,nod>2?Math.PI:0,twist);
  }
  for(let i=-4;i<=4;i++) {
    const x=i*.031,flow=i<2?-1:1;
    lock(x,.176-.019*Math.abs(i),.135-4.05*x*x,.046,.091+.013*Math.cos(i*4),
      flow*.47,flow*.065,[chestnut,'#4a2f40','#674050'][(i+6)%3]);
    lock(x-.007,.205-.009*Math.abs(i),.146-3.99*x*x,.014,.062,flow*.63,-.14,'#885160');
  }
  for(let i=-4;i<=4;i++){
    const x=i*.033;
    lock(x,.092+.011*Math.sin(i*4),-.132+3.84*x*x,.052,.126,.39*Math.sin(i*2.64),2.96,
      i%2?hair:chestnut);
    lock(x,.194-.002*i*i,-.137+3.54*x*x,.047,.082,.33,3.26,
      ['#683e4c','#482f41','#543344'][(i+6)%3]);
  }
  for(const d of [-1,1]) {
    lock(d*.128,.095,.04,.034,.096,d*.27,0,hair);
    lock(d*.134,.153,.012,.042,.096,d*.27,.26,chestnut);
    lock(d*.127,.125,-.06,.036,.091,d*.43,2.89,'#4a2d3a');
    lock(d*.119,.088,-.087,.025,.085,d*.6,2.78,'#704252');
  }
  // Little navy cap with plush ears and a miniature sealed envelope.
  const cap=group(head,0,.213,-.017);
  cap.rotation.set(.162,.06,-.087);
  form(cap,'#233e5e',[[-.021,.158,.163],[-.008,.171,.178],[.02,.184,.181],
    [.056,.179,.175],[.083,.157,.153],[.106,.112,.117],[.117,.053,.058],[.12,0,0]]);
  form(cap,'#47789a',[[-.025,.156,.164],[-.022,.166,.17],[-.002,.173,.179],[.004,.172,.179]]);
  form(cap,'#ffcb71',[[-.013,.17,.176],[-.007,.173,.178]]);
  for(const d of [-1,1]) {
    const ear=group(cap,.123*d,.078,-.012);
    ear.rotation.set(-.12,d*.36,-d*.38);
    oval(ear,'#243959',0,0,0,.058,.061,.032);
    oval(ear,'#4983a4',0,.002,.007,.051,.052,.029);
    oval(ear,'#ffc477',0,.004,.018,.04,.041,.023);
    oval(ear,'#ff9e75',0,.004,.026,.028,.03,.017);
    batch(ear);
  }
  const letter=group(cap,.022,.038,.18);
  letter.rotation.set(-.19,.11,.05);
  art.box(letter,'#e2a051',0,0,0,.091,.06,.009);
  art.box(letter,'#fff0be',0,0,.005,.082,.051,.006);
  for(const d of [-1,1])art.box(letter,'#b27b3e',d*.02,.01,.009,.05,.004,.004).rotation.z=d*.59;
  oval(letter,'#eb5759',0,-.005,.011,.012,.012,.005);
  batch(letter);
  oval(cap,'#e2ae5e',0,.121,0,.019,.01,.019);
  batch(cap);
  const curl=group(head,-.073,.199,.074);
  form(curl,chestnut,[[0,.02,.014],[.029,.018,.013,0,-.012],[.051,.015,.011,0,-.04],
    [.062,.01,.008,0,-.062],[.065,0,0,0,-.085]]);
  return (t,phase,weight,run)=>{
    cap.rotation.z=-.087+.027*weight*Math.sin(phase-.3);
    const tick=(t+1.22)%4.16;
    eyes.scale.y=1.05-.998*Math.max(0,1-Math.abs(tick-.18)*9.1);
    curl.rotation.z=.23*Math.sin(t*1.8)+weight*(.26+.18*run)*Math.cos(phase*2-.26);
  };
}

export function silk(art,body) {
  const {form,box,oval,group,batch}=art;
  const teal='#08a19e',deep='#08647b',gold='#ffcb70';
  form(body,deep,[[.406,.135,.158],[.441,.205,.18],[.5,.212,.19],[.535,.18,.177],[.55,.125,.123]]);
  form(body,teal,[[.427,.181,.169],[.457,.214,.196],[.471,.219,.193],[.513,.206,.174],[.545,.152,.149]]);
  form(body,gold,[[.434,.2,.18],[.442,.208,.187],[.448,.204,.183]]);
  for(const d of [-1,1]) {
    box(body,gold,d*.143,.394,.14,.148,.015,.025).rotation.z=d*.44;
    box(body,gold,d*.137,.138,-.166,.089,.011,.018).rotation.z=d*.46;
    box(body,'#fbe9c5',d*.205,.438,-.066,.086,.045,.144).rotation.z=-.25*d;
    for(const y of [.08,.153,.222,.291])oval(body,gold,d*.048,y,.175,.011,.011,.01);
  }
  box(body,gold,-.027,.431,.193,.101,.101,.027).rotation.z=Math.PI/4;
  box(body,'!#42e8e6',-.027,.431,.215,.066,.066,.024).rotation.z=Math.PI/4;
  oval(body,'!#edffff',-.039,.444,.231,.009,.012,.006);
  const knot=group(body,.155,.473,-.164);
  const tails=[];
  oval(knot,teal,0,0,0,.091,.08,.073);
  oval(knot,gold,.007,.002,-.039,.06,.059,.052);
  oval(knot,'!#94f6ec',.007,.002,-.079,.034,.034,.021);
  batch(knot);
  for(const d of [-1,1]) {
    const tail=group(knot,0,0,-.013);
    const len=d===1?.58:.41;
    const strip=form(tail,d>0?teal:deep,[[-len,.035,.01],[-len+.074,.09,.012],
      [-len+.16,.083,.015,.01],[0,.046,.018,-.01]]);
    strip.rotation.y=-.14;
    for(const y of [-len+.07,-len+.101])box(tail,gold,0,y,-.019,.161,.014,.014).rotation.z=.14;
    batch(tail);
    tails.push({tail,d});
  }
  return (phase,weight,t,run,turn)=>{
    for(const {tail,d} of tails) {
      const wave=Math.sin(phase*2+d*.46)*weight;
      tail.rotation.set(.36+.14*d+.055*Math.sin(2.33*t+d)+weight*(.38+.31*run)+.129*wave,
        turn*.53+.096*wave,.36+.199*d+.105*Math.cos(t*1.75)+weight*.11*Math.cos(phase+d)+turn*.21);
    }
  };
}
