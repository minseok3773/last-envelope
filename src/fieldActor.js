// Each joint has its own rigid mesh. Local +Z is forward, dimensions are metres.
import * as T from '../assets/vendor/three.js';
const outfits={
  detective:['#253e56','#192b41','#181d27'], officer:['#cedfdc','#91afb6','#d5e1e3'],
  owner:['#43546b','#203549','#5e6269'], witness:['#9b6754','#4f4250','#392c27'],
  yunju:['#a09da1','#53525f','#282028'], staff:['#90b6a2','#354355','#43352e'],
  worker:['#88806b','#404759','#262329'], books:['#4b617a','#41465a','#302827'],
};
const tau=Math.PI*2, clamp=T.MathUtils.clamp, mix=T.MathUtils.lerp;
const upper=.435, lower=.43;
const ink='#101a26', trim='#435b6b', rubber='#111823', brass='#eab467';
const badge='#ffca72', leather='#243141', seam='#101d2d';

// A foot covers the travelled distance backwards during ground contact.
// Swing returns it to the next heel strike with a raised toe. Solve the two
// links analytically so the planted ankle doesn't bob with the pelvis.
export function stepLength(run) { return mix(.74,1.29,run); }
export function legPose(cycle,weight,run,hip,side,inspect,pivotLift=0,offset=0) {
  const support=mix(.56,.32,run);
  const swing=clamp((cycle-support)/(1-support),0,1);
  const t=clamp(cycle/support,0,1);
  const span=stepLength(run)*support;
  // Match the ankle velocity at toe-off and touchdown. The recovering heel
  // keeps travelling backwards briefly, then swings under the pelvis.
  const arc=Math.sin(Math.PI*swing);
  const footZ=cycle<support ? span*(1-2*t) :
    span*(2*swing*swing*(3-2*swing)-1) -
    2*stepLength(run)*(1-support)*swing*(1-swing)*(1-2*swing)*.58;
  const heel=-.155+.11*run, toe=.34+.19*run;
  const pitch=weight*(cycle<support ?
    heel*(1-T.MathUtils.smoothstep(t,0,.22))+toe*T.MathUtils.smoothstep(t,.74,1) :
    mix(toe,heel,T.MathUtils.smoothstep(swing,.19,.81))+(.24+.28*run)*arc*(1-swing));
  // Roll on heel/toe with the lowest edge on the floor, not the ankle centre.
  const contact=pitch>0?.185:-.092;
  const z=mix(side*.044,footZ,weight)+inspect*(side*.105+.09)
    +.088*Math.sin(pitch)+contact*(1-Math.cos(pitch));
  const lift=weight*arc*arc*(.089+.195*run)+pivotLift+
    .088*(Math.cos(pitch)-1)+contact*Math.sin(pitch);
  const down=Math.sqrt((hip-.088-lift)**2+offset*offset);
  const knee=Math.acos(clamp((down*down+z*z-upper*upper-lower*lower)/(2*upper*lower),-1,1));
  const thigh=-Math.atan2(z,down)-Math.atan2(lower*Math.sin(knee),upper+lower*Math.cos(knee));
  return [thigh,knee,pitch-thigh-knee,Math.asin(clamp(offset/down,-1,1))];
}

export function character(art,parent,kind='detective') {
  const {group,box,cyl,oval,form,paint,sheet,batch}=art;
  const police=kind==='detective', hood=kind==='officer';
  const [coat,pants,hair]=outfits[kind], skin=hood?'#c59d82':'#d69e79';
  const root=group(parent), pelvis=group(root), body=group(pelvis), neck=group(body,0,.574,0);
  const head=group(neck,0,.052,.017);
  const width=kind==='worker'?1.1:police?1:.93;
  const longHair=['witness','books','staff','yunju'].includes(kind);
  const shell=police?'#385777':coat;
  const joints=[body,head];
  form(body,coat,[[-.133,0,0],[-.13,.219,.157],[-.104,.224,.153],[-.058,.206,.132],
    [.015,.194,.134],[.071,.206,.142],[.102,.199,.14],[.29,.223,.159],
    [.394,.243,.146],[.442,.244,.133],[.491,.19,.112],[.516,.111,.095],[.52,0,0]],.78);
  form(body,pants,[[-.126,.218,.157],[-.107,.225,.159],[-.099,.222,.155]],.78);
  cyl(body,skin,0,.54,.003,.067,.145);
  // Stand collar, zipper, slanted seams and pockets.
  form(body,police?ink:coat,[[.464,.127,.112],[.529,.134,.111],[.563,.123,.10],[.562,.073,.071]]);
  box(body,ink,0,.218,.156,.014,.501,.013);
  box(body,trim,0,.408,.165,.018,.038,.016);
  for(const d of [-1,1]) {
    box(body,police?leather:pants,d*.148,.096,.127,.097,.014,.026).rotation.z=d*.68;
    box(body,police?leather:coat,d*.124,.26,.141,.134,.108,.037);
    box(body,police?trim:pants,d*.124,.306,.167,.135,.022,.011);
    box(body,police?leather:pants,d*.173,.447,.089,.073,.13,.044).rotation.z=d*.26;
  }
  // Cheeks, chin, brow and ears. Eyes sit on the curved surface of the face.
  form(head,skin,[[-.066,.034,.048,.042],[-.055,.064,.076,.031],[-.012,.092,.092,.02],
    [.052,.109,.112,.004],[.091,.11,.111,.001],[.13,.113,.116],
    [.188,.103,.099,-.007],[.232,.06,.069,-.009],[.246,0,0]],.91);
  for(const d of [-1,1]) {
    oval(head,skin,d*.112,.049,-.008,.019,.033,.022);
    oval(head,'#a46f59',d*.124,.054,-.006,.009,.018,.014);
    oval(head,'#37262a',d*.044,.08,.106,.017,.006,.006);
    box(head,hair,d*.047,.103,.105,.051,.009,.009).rotation.z=d*.105;
    oval(head,hair,d*.101,.104,.021,.014,.053,.036);
  }
  form(head,skin,[[.025,0,0,.114],[.033,.019,.019,.12],[.045,.016,.024,.117],[.092,.009,.007,.11]]);
  box(head,'#834f45',0,.002,.114,.051,.005,.005);
  form(head,hair,[[.01,.085,.049,-.058],[.047,.109,.077,-.05],[.124,.125,.123,-.012],
    [.171,.128,.128,-.009],[.224,.109,.107,-.021],[.252,.064,.083,-.016],[.26,0,0]]);
  if(hood) {
    oval(head,hair,0,.119,-.037,.164,.204,.156);
    box(head,'#e6eeee',0,.026,.119,.201,.109,.046);
  } else {
    // Swept fringe and layered nape, with differently lit locks.
    for(let i=-3;i<=3;i++) {
      const side=i>1?1:-1;
      const part=oval(head,i===0&&police?'#272e39':hair,i*.031,.207-Math.abs(i)*.012,.07,
        .041,.076,.067);
      part.rotation.set(-.29,side*.31,side*.53);
      const back=oval(head,i%2||!police?hair:'#202733',.031*i,.128,-.09+Math.abs(i)*.013,.036,.115,.046);
      back.rotation.set(.19,.16*i,-.09*i);
    }
    if(longHair) {
      oval(head,hair,0,.005,-.09,.14,.184,.099);
      for(const d of [-1,1])oval(head,hair,d*.105,.048,.006,.041,.163,.076);
    }
  }
  if(police) {
    // Raised ballistic vest, stitched ID panel, rain cape and shoulder radio.
    form(body,'#182b40',[[.04,.211,.148],[.068,.224,.151],[.29,.239,.175],
      [.377,.237,.166],[.424,.221,.148],[.453,.19,.14]],.66);
    for(const d of [-1,1]) {
      box(body,'#30475d',d*.155,.398,-.116,.081,.186,.07).rotation.z=d*.18;
      box(body,'#5b7688',d*.155,.413,-.154,.076,.023,.018);
      box(body,'#26394c',d*.132,.152,.162,.113,.107,.031);
      box(body,'#62778a',d*.132,.176,.18,.112,.01,.012);
      box(body,ink,d*.154,.128,-.148,.043,.136,.03);
    }
    for(const y of [.087,.128,.168])box(body,'#34495b',0,y,-.151,.32,.021,.026);
    const panel=paint('investigator-id',512,256,(c,w,h)=>{
      c.fillStyle='#101f34';c.fillRect(0,0,w,h);
      c.strokeStyle='#647989';c.lineWidth=6;c.strokeRect(6,6,w-12,h-12);
      c.textAlign='center';c.fillStyle='#fff8de';c.font='900 133px sans-serif';
      c.fillText('경 찰',256,136,415);
      c.fillStyle='#ffc979';c.font='bold 66px sans-serif';c.fillText('P O L I C E',256,222,410);
    },false);
    sheet(body,panel,0,.301,-.183,.4,.203).rotation.y=Math.PI;
    box(body,ink,0,.302,-.165,.409,.211,.029);
    form(body,shell,[[.4,.084,.055,-.12],[.43,.178,.086,-.094],
      [.482,.198,.109,-.071],[.512,.156,.096,-.059],[.546,.102,.065,-.06]],.78);
    box(body,brass,-.115,.337,.177,.088,.079,.018);
    oval(body,badge,-.115,.327,.19,.034,.047,.009);
    box(body,ink,.137,.337,.169,.108,.049,.02);
    box(body,'#b8d0dc',.137,.34,.18,.072,.015,.007);
    form(body,ink,[[-.048,.215,.154],[-.043,.219,.159],[.018,.218,.16],[.024,.214,.153]],.63);
    box(body,trim,0,-.008,.164,.096,.056,.019);
    for(const d of [-1,1]) {
      box(body,leather,.213*d,-.035,-.055,.084,.154,.115);
      box(body,ink,.219*d,.021,-.056,.089,.059,.121);
      box(body,trim,.213*d,.001,-.12,.034,.022,.015);
      box(body,ink,d*.101,-.019,-.163,.074,.098,.048);
      box(body,'#42576a',d*.101,.004,-.189,.058,.009,.009);
    }
    box(body,ink,-.215,.38,-.121,.078,.154,.076);
    for(let i=0;i<5;i++)box(body,trim,-.215,.346+.014*i,-.163,.058,.006,.006);
    cyl(body,ink,-.232,.533,-.128,.009,.185);
    box(body,'!#87fcec',-.191,.438,-.164,.018,.013,.007);
  }
  const limbs=[];
  for(const d of [-1,1]) {
    const shoulder=group(body,d*.236,.412,0);
    form(shoulder,shell,[[-.309,.065,.072],[-.263,.076,.074],[-.241,.071,.072],
      [-.213,.079,.077],[-.129,.086,.086],[-.061,.092,.098],[.013,.084,.083],
      [.047,.046,.06],[.059,0,0]]);
    if(police) {
      cyl(shoulder,ink,0,-.116,0,.098,.072);
      cyl(shoulder,brass,0,-.11,0,.099,.046);
      box(shoulder,leather,d*.095,-.125,0,.012,.092,.085);
      box(shoulder,badge,d*.103,-.12,0,.008,.049,.056);
    }
    const elbow=group(shoulder,0,-.285,0);
    form(elbow,coat,[[-.267,.049,.053],[-.23,.066,.063],[-.202,.062,.056],
      [-.17,.071,.072],[-.135,.066,.064],[-.075,.076,.08],[.008,.074,.078],[.069,0,0]]);
    cyl(elbow,pants,0,-.254,0,.058,.055);
    const hand=group(elbow,0,-.27,0);
    form(hand,police?leather:skin,[[-.158,0,0,.013],[-.147,.035,.044,.016],[-.111,.044,.061],
      [-.059,.043,.055],[.003,.037,.047],[.026,.029,.036]],.8);
    oval(hand,police?rubber:skin,-d*.032,-.082,.043,.021,.043,.027).rotation.x=-.5;
    if(police) {
      box(hand,ink,d*.039,-.075,-.005,.012,.049,.075);
      if(d>0)box(elbow,trim,d*.054,-.25,0,.026,.048,.054);
    }
    const thigh=group(pelvis,d*.102,0,0);
    form(thigh,pants,[[-.472,.072,.076],[-.436,.084,.08],[-.403,.073,.083],[-.364,.08,.093],
      [-.303,.08,.091],[-.176,.102,.108],[-.067,.108,.13],[.023,.099,.112],[.066,0,0]]);
    if(police) {
      box(thigh,'#24364c',d*.081,-.235,.005,.046,.154,.146);
      box(thigh,'#334960',d*.095,-.186,.004,.039,.053,.151);
      box(thigh,seam,d*.113,-.198,0,.009,.026,.039);
    }
    const shin=group(thigh,0,-upper,0);
    form(shin,pants,[[-.399,.062,.072],[-.349,.077,.076],[-.32,.068,.067],
      [-.293,.079,.081],[-.253,.069,.074],[-.128,.081,.091,-.015],[-.072,.08,.084,-.007],
      [-.052,.076,.074],[-.027,.084,.079],[.022,.077,.077],[.066,0,0]]);
    const foot=group(shin,0,-lower,0);
    form(foot,rubber,[[-.088,.068,.138,.046],[-.081,.076,.15,.046],[-.055,.076,.152,.046],
      [-.049,.071,.147,.046]],.62);
    form(foot,'#27313e',[[-.056,.074,.15,.045],[-.023,.074,.145,.042],[.006,.07,.115,.017],
      [.047,.069,.09,-.008],[.109,.074,.082,-.007],[.132,.064,.078,-.006]],.75);
    for(let i=0;i<3;i++)box(foot,trim,0,.017+i*.019,.118-i*.014,.081,.009,.012);
    cyl(foot,ink,0,.099,-.006,.079,.026);
    joints.push(shoulder,elbow,hand,thigh,shin,foot);
    limbs.push({shoulder,elbow,hand,thigh,shin,foot,d});
  }
  for(const joint of joints)batch(joint);
  body.scale.x=width;
  function pose(phase=0,stride=0,t=0,run=0,turn=0,inspect=0,gaze=0,pivot=0,pivotPhase=0) {
    const breath=Math.sin(t*1.79);
    const weight=stride*(1-inspect);
    const wave=Math.cos(phase+.11+.35*run), sway=Math.sin(phase+.24*run);
    const cycleHeight=mix(.895-.035*Math.cos(2*phase-.19),
      .877-.062*Math.sin(2*phase+.44),run)-.076*run*(1-run);
    const hip=mix(.937,cycleHeight,weight)-inspect*.246-.019*pivot;
    const shift=.032*weight*sway*(1-.58*run)+.009*Math.sin(t*.96)*(1-weight);
    pelvis.position.set(shift,hip,-inspect*.103);
    body.position.y=.0031*breath;
    // Counter-rotate shoulders against the leading leg and take weight over
    // the supporting side. Gaze anticipates the body when changing direction.
    body.rotation.set(.038+.04*weight+.131*run+.46*inspect,
      .118*wave*weight+.21*turn+.15*inspect,-.037*sway*weight-.061*turn);
    neck.rotation.set(-body.rotation.x*.78+.013*breath+inspect*.42+gaze,
      -.72*body.rotation.y+.47*turn+.065*Math.sin(t*.79)*(1-weight),-body.rotation.z*.73);
    for(const l of limbs) {
      const d=l.d, pump=d*Math.cos(phase-.13+.31*run)*weight;
      const cycle=((phase/tau+(d===1?0:.5))%1+1)%1;
      const pivotLift=.066*pivot*Math.max(0,d*Math.sin(pivotPhase));
      const [a,b,c,roll]=legPose(cycle,weight,run,hip,d,inspect,pivotLift,-shift-.021*d*weight);
      l.thigh.rotation.set(a,0,roll,'ZXY');l.shin.rotation.x=b;l.foot.rotation.set(c,.068*d*(1-weight),-roll);
      l.shoulder.rotation.set(.108+(.302+.269*run)*pump+.225*run+.013*d*breath-(d===1?.55:.08)*inspect,
        -.108*d,d*(.098+.056*run+.15*inspect));
      l.elbow.rotation.x=-.30-.13*weight-.81*run+.1*pump-.24*inspect;
      l.hand.rotation.x=.035-.11*pump;
    }
  }
  pose();
  return {root,pose,head,body,limbs};
}
