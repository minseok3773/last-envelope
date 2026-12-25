// Extra rendering for devices with a real graphics chip: cast shadows, floor
// reflections, contact shading, bloom and falling rain. The room itself is
// built by fieldSets.js; the CPU renderer never loads any of this work.
import * as T from '../assets/vendor/three.js';

const STORE='last-envelope-cinema-off';
let wanted=true;
try { wanted=localStorage.getItem(STORE)!=='1'; } catch {}
export const cinemaWanted=()=>wanted;
export function setCinema(on) {
  wanted=on;
  try { localStorage.setItem(STORE,on?'0':'1'); } catch {}
  document.dispatchEvent(new Event('fieldquality'));
}

const quad=`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;

// Keep display-referred colour in the frame buffer. The rooms' light pools and
// decals were painted for that blend, and half floats preserve highlights.
function buffer(options={}) {
  const rt=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,depthBuffer:false,...options});
  rt.texture.colorSpace=T.SRGBColorSpace;
  rt.texture.generateMipmaps=false;
  rt.isXRRenderTarget=true;
  return rt;
}

const noise=`
  float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float soft(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
  float layers(vec2 p){return .55*soft(p)+.3*soft(p*2.13+7.)+.15*soft(p*4.6+3.);}`;

// Expanding rings where drops land in standing water.
const ripples=`
  vec2 ripple(vec2 p,float t){
    vec2 push=vec2(0.);
    for(int k=0;k<2;k++){
      vec2 q=p*(k==0?2.1:3.3)+float(k)*17.,cell=floor(q);
      float seed=hash(cell+float(k)*3.);
      float age=fract(t*.85+seed);
      vec2 centre=cell+.5+.24*vec2(hash(cell+2.+floor(t*.85+seed))-.5,hash(cell+9.+floor(t*.85+seed))-.5);
      vec2 d=q-centre;float r=length(d);
      push+=d/max(r,.01)*sin(28.*(r-age*.46))*exp(-90.*pow(r-age*.46,2.))*(1.-age);
    }
    return push;
  }`;

export function cinema(renderer) {
  const {capabilities}=renderer;
  if(!capabilities.isWebGL2 || !renderer.extensions.has('EXT_color_buffer_float'))return null;
  const touch=matchMedia('(pointer: coarse)').matches;
  let level=touch?2:3, slow=0, world=null, width=0, height=0;
  const camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const pass=new T.Mesh(new T.PlaneGeometry(2,2));pass.frustumCulled=false;
  const screen=new T.Scene();screen.add(pass);
  const shader=(uniforms,fragmentShader)=>new T.ShaderMaterial({
    uniforms,vertexShader:quad,fragmentShader,depthTest:false,depthWrite:false,toneMapped:false});
  const main=buffer({depthBuffer:true,samples:4});
  main.depthTexture=new T.DepthTexture(4,4,T.UnsignedIntType);
  const mirror=buffer({depthBuffer:true}),shade=buffer({type:T.UnsignedByteType});
  const haze=[buffer(),buffer(),buffer()]; // Blurred copies of the reflection for rough floors.
  const chain=Array.from({length:5},()=>buffer()),spread=Array.from({length:4},()=>buffer());
  const px=()=>({value:new T.Vector2()});

  const down=shader({map:{value:null},texel:px(),first:{value:0}},`
    varying vec2 vUv;uniform sampler2D map;uniform vec2 texel;uniform float first;
    vec3 tap(float x,float y){
      vec3 c=min(texture2D(map,vUv+vec2(x,y)*texel).rgb,vec3(1.45));
      if(first<.5)return c;
      float peak=max(c.r,max(c.g,c.b));
      return c*smoothstep(.8,1.3,peak);
    }
    void main(){
      vec3 c=tap(0.,0.)*.25+(tap(-1.,-1.)+tap(1.,-1.)+tap(-1.,1.)+tap(1.,1.))*.125
        +(tap(-2.,0.)+tap(2.,0.)+tap(0.,-2.)+tap(0.,2.))*.0625;
      gl_FragColor=vec4(c,1.);
    }`);
  const up=shader({map:{value:null},base:{value:null},texel:px()},`
    varying vec2 vUv;uniform sampler2D map;uniform sampler2D base;uniform vec2 texel;
    void main(){
      vec3 c=vec3(0.);
      for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)
        c+=texture2D(map,vUv+vec2(x,y)*texel).rgb*(x==0?2.:1.)*(y==0?2.:1.)/16.;
      gl_FragColor=vec4(texture2D(base,vUv).rgb+c*.92,1.);
    }`);
  // Darken creases and the ground beneath furniture from the depth buffer.
  const contact=shader({depth:{value:null},texel:px(),inverse:{value:new T.Matrix4()},
    projection:{value:new T.Matrix4()}},`
    varying vec2 vUv;uniform sampler2D depth;uniform vec2 texel;uniform mat4 inverse,projection;
    // Snap to depth samples: half-size pixels fall exactly between two of them.
    vec3 at(vec2 uv){uv=(floor(uv/texel)+.5)*texel;vec4 p=inverse*vec4(vec3(uv,texture2D(depth,uv).r)*2.-1.,1.);return p.xyz/p.w;}
    void main(){
      vec2 here=vUv+.5*texel;
      vec3 p=at(here);
      if(p.z<-24.){gl_FragColor=vec4(1.);return;}
      vec3 l=at(here-vec2(texel.x,0.)),r=at(here+vec2(texel.x,0.));
      vec3 b=at(here-vec2(0.,texel.y)),t=at(here+vec2(0.,texel.y));
      vec3 dx=abs(l.z-p.z)<abs(r.z-p.z)?p-l:r-p,dy=abs(b.z-p.z)<abs(t.z-p.z)?p-b:t-p;
      vec3 n=normalize(cross(dx,dy));
      float turn=6.283*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      float hidden=0.,seen=.001;
      for(int i=0;i<12;i++){
        float f=(float(i)+.5)/12.,a=turn+float(i)*2.39996;
        float reach=.62*mix(.12,1.,f);
        vec2 o=vec2(cos(a),sin(a))*reach*vec2(projection[0][0],projection[1][1])/(-p.z)*.5;
        vec2 uv=here+o;
        if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)continue; // Nothing is known beyond the frame.
        seen+=1.;
        vec3 v=at(uv)-p;
        float d=length(v);
        hidden+=max(0.,dot(n,v)/(d+.001)-.09)*(1.-smoothstep(.3,.95,d));
      }
      gl_FragColor=vec4(vec3(clamp(1.-hidden/seen*2.1*min(1.,seen/6.),0.,1.)),1.);
    }`);
  const finish=shader({map:{value:null},glow:{value:null},shade:{value:null},texel:px(),
    amount:{value:.6},contact:{value:1},tint:{value:new T.Vector3()},lift:{value:new T.Vector3()},time:{value:0}},`
    varying vec2 vUv;uniform sampler2D map,glow,shade;uniform vec2 texel;
    uniform float amount,contact,time;uniform vec3 tint,lift;
    float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    void main(){
      vec3 c=texture2D(map,vUv).rgb;
      float peak=max(c.r,max(c.g,c.b));
      if(contact>0.){
        float a=0.;
        for(int x=0;x<4;x++)for(int y=0;y<4;y++)a+=texture2D(shade,vUv+(vec2(x,y)-1.5)*texel).r;
        // Lamps and lit windows are light sources, so leave them alone.
        c*=mix(1.,a/16.,contact*(1.-smoothstep(.72,1.05,peak)));
      }
      c+=texture2D(glow,vUv).rgb*amount;
      // Roll highlights off softly; the middle of the range stays as painted.
      vec3 over=max(c-.74,0.);
      c=min(c,.74)+.26*(1.-exp(-over/.26));
      float luma=dot(c,vec3(.24,.68,.08));
      c=mix(vec3(luma),c,1.03);
      c=mix(c,c*c*(3.-2.*c),.2);
      c+=lift*(1.-smoothstep(0.,.5,luma))+tint*smoothstep(.3,.95,luma);
      vec2 q=vUv-.5;
      c*=1.-smoothstep(.2,.78,dot(q,q)*1.55)*.3;
      c*=1.05;
      c+=(hash(vUv*811.+fract(time)*7.)-.5)*.017;
      gl_FragColor=vec4(c,1.);
    }`);

  function run(material,target) {
    pass.material=material;
    renderer.setRenderTarget(target);
    renderer.render(screen,camera);
  }
  function resize(w,h) {
    if(w===width && h===height)return;
    width=w;height=h;
    main.setSize(w,h);
    mirror.setSize(w>>1,h>>1);
    shade.setSize(w>>1,h>>1);
    haze.forEach((rt,i)=>rt.setSize(Math.max(2,w>>(i+2)),Math.max(2,h>>(i+2))));
    chain.forEach((rt,i)=>rt.setSize(Math.max(2,w>>(i+1)),Math.max(2,h>>(i+1))));
    spread.forEach((rt,i)=>rt.setSize(Math.max(2,w>>(i+1)),Math.max(2,h>>(i+1))));
  }

  /* ---------- one room ---------- */
  const eye=new T.PerspectiveCamera(),project=new T.Matrix4(),v=new T.Vector3(),n=new T.Vector3();
  const environments=new Map();
  function surroundings(kind) {
    if(environments.has(kind))return environments.get(kind);
    const [sky,wall,lamp]={night:[0x16273c,0x0c1522,0xaadfff],warm:[0x6a5038,0x3a261a,0xffd9a0],
      day:[0x8fa6b4,0x4a5b66,0xffffff]}[kind];
    const room=new T.Scene();
    room.add(new T.Mesh(new T.BoxGeometry(20,12,20),new T.MeshBasicMaterial({color:wall,side:T.BackSide})));
    for(const [x,y,z,w,h,d,color,power] of [[0,5.8,0,14,.2,14,sky,1.6],[-9.8,2,-3,.2,3,6,lamp,3],
      [9.8,2,2,.2,3,5,lamp,2.2],[0,5.4,-4,9,.2,.7,lamp,6],[0,5.4,4,9,.2,.7,lamp,4]]) {
      const item=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(power)}));
      item.position.set(x,y,z);room.add(item);
    }
    const generator=new T.PMREMGenerator(renderer);
    const map=generator.fromScene(room,.035).texture;
    generator.dispose();
    room.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
    environments.set(kind,map);
    return map;
  }
  function attach(next) {
    detach();
    const {scene,floor,night,warm,street,sun,rain}=next;
    const owned=[],restore=[],hidden=[],base=floor.material;
    const keep=item=>{owned.push(item);return item;};
    const uniforms={uMirror:{value:mirror.texture},uHaze:{value:haze[2].texture},uProject:{value:project},uTime:{value:0},
      uTexel:px(),uOn:{value:1}};
    const env=surroundings(night?'night':warm?'warm':'day');
    const cache=new Map();
    function upgrade(old) {
      if(cache.has(old))return cache.get(old);
      const ground=old===base,cloth=old.shininess===12;
      const mat=keep(new T.MeshStandardMaterial({
        color:old.color,map:old.map,vertexColors:old.vertexColors,transparent:old.transparent,
        alphaTest:old.alphaTest,depthWrite:old.depthWrite,opacity:old.opacity,side:old.side,
        roughness:ground?(rain?.5:.74):old.map?.86:cloth?.82:.52,metalness:old.map||cloth?0:.16,
        envMap:env,envMapIntensity:ground?.2:old.map?.3:cloth?.42:street?.4:.62,
        bumpMap:old.map&&!old.transparent?old.map:null,bumpScale:ground?1.3:1.9,
      }));
      if(ground)reflect(mat,uniforms,{street,rain,warm});
      cache.set(old,mat);
      return mat;
    }
    scene.traverse(o=>{
      if(!o.isMesh)return;
      const old=o.material;
      if(old.isMeshPhongMaterial || old.isMeshLambertMaterial) {
        o.material=upgrade(old);
        restore.push(()=>{o.material=old;});
        o.receiveShadow=true;
        if(!old.map || old.alphaTest>.1){o.castShadow=true;o.customDepthMaterial=caster(old);}
      }
      if(old===base)hidden.push(o);
    });
    // The upper walls and roof beams belong to the same mesh as the furniture.
    // Leave the shell out of the shadow map so light can enter the room.
    function caster(old) {
      const key='shadow'+(old.map?.id||'');
      if(cache.has(key))return cache.get(key);
      const mat=keep(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:old.map,alphaTest:old.map?old.alphaTest:0}));
      mat.onBeforeCompile=s=>{
        s.vertexShader='varying vec3 vPlace;\n'+s.vertexShader.replace('#include <project_vertex>',
          '#include <project_vertex>\nvPlace=(modelMatrix*vec4(transformed,1.)).xyz;');
        s.fragmentShader='varying vec3 vPlace;\n'+s.fragmentShader.replace('#include <map_fragment>',
          `if(vPlace.y>${street?'6.':'3.3'}||abs(vPlace.x)>${street?'16.':'7.12'}||vPlace.z<${street?'-9.':'-5.05'}||vPlace.z>${street?'18.':'10.2'})discard;\n#include <map_fragment>`);
      };
      cache.set(key,mat);
      return mat;
    }
    const place=sun.position.clone(),power=sun.intensity;
    sun.position.set(-6.37,13,-4.16); // Same direction as the painted floor shadows.
    sun.intensity=power*(street?1.05:night?1.45:1.3);
    sun.castShadow=true;
    const size=touch?1024:2048;
    sun.shadow.mapSize.set(size,size);
    Object.assign(sun.shadow.camera,{left:-10.5,right:10.5,top:10.5,bottom:-10.5,near:1,far:30});
    sun.shadow.bias=-.0006;sun.shadow.normalBias=.028;sun.shadow.radius=3.2;
    restore.push(()=>{sun.position.copy(place);sun.intensity=power;sun.castShadow=false;sun.shadow.dispose();});
    const drops=rain?rainfall(scene,keep,next.shelter,uniforms):null;
    if(drops)restore.push(()=>drops.forEach(o=>o.removeFromParent()));
    world={next,uniforms,hidden,drops,release(){restore.forEach(f=>f());owned.forEach(o=>o.dispose());}};
    finish.uniforms.lift.value.set(...(night?[.002,.008,.02]:warm?[.012,.005,-.002]:[.002,.006,.011]));
    finish.uniforms.tint.value.set(...(night?[.02,.012,-.006]:warm?[.028,.012,-.018]:[.014,.01,0]));
    finish.uniforms.amount.value=night?.34:.3;
  }
  function detach() { world?.release();world=null; }

  function reflection(scene,view) {
    // Mirror the lens through the floor plane.
    view.updateMatrixWorld();
    v.setFromMatrixPosition(view.matrixWorld);
    view.getWorldDirection(n);
    eye.position.set(v.x,-v.y,v.z);
    eye.up.set(0,-1,0).applyQuaternion(view.quaternion);
    eye.up.set(0,1,0).applyQuaternion(view.quaternion);eye.up.y*=-1;eye.up.negate();
    eye.lookAt(v.x+n.x,-v.y-n.y,v.z+n.z);
    eye.near=.09;eye.far=view.far;
    eye.projectionMatrix.copy(view.projectionMatrix);
    eye.projectionMatrixInverse.copy(view.projectionMatrixInverse);
    eye.updateMatrixWorld();
    project.set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1)
      .multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    for(const o of world.hidden)o.visible=false;
    const shadows=renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate=false;
    renderer.setRenderTarget(mirror);
    renderer.render(scene,eye);
    renderer.shadowMap.autoUpdate=shadows;
    for(const o of world.hidden)o.visible=true;
  }

  function render(scene,view,now) {
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    resize(renderer.domElement.width,renderer.domElement.height);
    const {uniforms}=world;
    uniforms.uTime.value=now*.001%1000;
    uniforms.uTexel.value.set(1/haze[2].width,1/haze[2].height);
    uniforms.uOn.value=level>1?1:0;
    world.drops?.forEach(o=>{o.visible=false;});
    if(level>1) {
      reflection(scene,view);
      let sharp=mirror;
      for(const rt of haze) {
        down.uniforms.map.value=sharp.texture;down.uniforms.first.value=0;
        down.uniforms.texel.value.set(1.5/sharp.width,1.5/sharp.height);
        run(down,rt);sharp=rt;
      }
    }
    world.drops?.forEach(o=>{o.visible=true;});
    renderer.setRenderTarget(main);
    renderer.render(scene,view);
    if(level>2) {
      contact.uniforms.depth.value=main.depthTexture;
      contact.uniforms.texel.value.set(1/width,1/height);
      contact.uniforms.inverse.value.copy(view.projectionMatrixInverse);
      contact.uniforms.projection.value.copy(view.projectionMatrix);
      run(contact,shade);
    }
    let source=main;
    for(const [i,rt] of chain.entries()) {
      down.uniforms.map.value=source.texture;
      down.uniforms.first.value=i?0:1;
      down.uniforms.texel.value.set(1/source.width,1/source.height);
      run(down,rt);source=rt;
    }
    for(let i=chain.length-2;i>=0;i--) {
      up.uniforms.map.value=source.texture;
      up.uniforms.base.value=chain[i].texture;
      up.uniforms.texel.value.set(1/source.width,1/source.height);
      run(up,spread[i]);source=spread[i];
    }
    const u=finish.uniforms;
    u.map.value=main.texture;u.glow.value=source.texture;u.shade.value=shade.texture;
    u.contact.value=level>2?.92:0;u.texel.value.set(1/shade.width,1/shade.height);
    u.time.value=now*.001%60;
    run(finish,null);
  }
  // Give up the costliest effects first when a device cannot keep pace.
  function pace(ms) {
    if(ms>90)return; // A paused tab or a loading hitch, not a rendering cost.
    slow=Math.max(0,slow+(ms>38?1:-.6));
    if(slow>28 && level>1) {
      level--;slow=0;
      if(level===1)world?.drops?.slice(1).forEach(o=>o.removeFromParent());
    }
  }
  function dispose() {
    detach();
    for(const rt of [main,mirror,shade,...haze,...chain,...spread])rt.dispose();
    for(const map of environments.values())map.dispose();
    environments.clear();
  }
  return {attach,detach,render,pace,dispose,get world(){return world?.next;},get level(){return level;}};
}

// Mix the mirrored room into the floor. Rough ground smears it vertically, as
// wet asphalt does, and standing water returns a clear image with rain rings.
function reflect(mat,uniforms,{street,rain,warm}) {
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms);
    s.vertexShader='uniform mat4 uProject;varying vec4 vMirror;varying vec3 vGround;\n'+
      s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      vGround=(modelMatrix*vec4(transformed,1.)).xyz;vMirror=uProject*vec4(vGround,1.);`);
    s.fragmentShader=`uniform sampler2D uMirror,uHaze;uniform float uTime,uOn;uniform vec2 uTexel;
      varying vec4 vMirror;varying vec3 vGround;${noise}${rain?ripples:''}\n`+
      s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      float pool=${rain?'smoothstep(.5,.62,layers(vGround.xz*.52+4.))':'0.'};
      float damp=${street||rain?'layers(vGround.xz*1.7)':'soft(vGround.xz*2.6)*.5+.25'};
      ${rain?'diffuseColor.rgb*=mix(.86,.5,pool);':''}`)
      .replace('#include <opaque_fragment>',`
      if(uOn>.5){
        vec2 at=vMirror.xy/vMirror.w;
        float grain=dot(diffuseColor.rgb,vec3(.33));
        vec2 bend=vec2(dFdx(grain),dFdy(grain))*.1*(1.-pool);
        ${rain?'bend+=ripple(vGround.xz*1.6,uTime)*vec2(.007,.011)*(.25+pool);':''}
        vec3 image=vec3(0.);float total=0.;
        for(int i=-3;i<=3;i++)for(int j=-1;j<=1;j++){
          float w=(1.-abs(float(i))/4.)*(j==0?2.:1.);
          image+=w*texture2D(uHaze,at+bend+vec2(j,float(i)*1.15)*uTexel*${street?'1.':'.8'}).rgb;total+=w;
        }
        image=mix(image/total,texture2D(uMirror,at+bend).rgb,pool);
        image=pow(clamp(image,0.,1.6),vec3(2.2));
        float facing=clamp(dot(normalize(vViewPosition),normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz)),0.,1.);
        float fresnel=pow(1.-facing,3.);
        float strength=mix(${street?(rain?'.17+.5*damp*fresnel+.12*damp':'.03+.2*damp*fresnel'):warm?'.05+.42*fresnel*(.6+.5*damp)':'.1+.85*fresnel*(.55+.6*damp)'},.42+.5*fresnel,pool);
        outgoingLight=mix(outgoingLight,image,clamp(strength,0.,.85)${rain?'':'*.8'})+image*strength*.22;
      }
      #include <opaque_fragment>`);
  };
}

function rainfall(scene,keep,shelter,uniforms) {
  const [x0,x1,z0,z1,top]=shelter||[0,0,0,0,-1];
  const under=`bool dry(vec3 p){return p.x>${x0.toFixed(2)}&&p.x<${x1.toFixed(2)}&&p.z>${z0.toFixed(2)}&&p.z<${z1.toFixed(2)};}`;
  const count=1500,pos=[],seed=[];
  for(let i=0;i<count;i++) {
    const r=[Math.random()*28-14,Math.random(),Math.random()*25-12,Math.random()];
    for(const end of [0,1]){pos.push(r[0],end,r[2]);seed.push(r[1],r[3]);}
  }
  const lines=keep(new T.BufferGeometry());
  lines.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  lines.setAttribute('seed',new T.Float32BufferAttribute(seed,2));
  const common={transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{uTime:uniforms.uTime}};
  const streak=new T.LineSegments(lines,keep(new T.ShaderMaterial({...common,
    vertexShader:`attribute vec2 seed;uniform float uTime;varying float vA;${under}
      void main(){
        float speed=8.+3.*seed.y,y=9.*fract(seed.x-uTime*speed/9.);
        vec3 p=vec3(position.x-y*.09,y+position.y*(.2+.17*seed.y),position.z);
        p.x-=position.y*.02;
        if(dry(p)&&y<${top.toFixed(2)})p.y=-9.;
        vec4 view=viewMatrix*vec4(p,1.);
        vA=(.35+.65*position.y)*smoothstep(.5,2.6,-view.z)*(1.-smoothstep(9.,21.,-view.z));
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`varying float vA;void main(){gl_FragColor=vec4(.62,.79,.95,vA*.3);}`})));
  // Small crowns that open and fade where a drop strikes the ground.
  const at=[],when=[];
  for(let i=0;i<520;i++){at.push(Math.random()*22-11,.03,Math.random()*18-8);when.push(Math.random());}
  const dots=keep(new T.BufferGeometry());
  dots.setAttribute('position',new T.Float32BufferAttribute(at,3));
  dots.setAttribute('seed',new T.Float32BufferAttribute(when,1));
  const splash=new T.Points(dots,keep(new T.ShaderMaterial({...common,
    vertexShader:`attribute float seed;uniform float uTime;varying float vA;${under}
      void main(){
        float life=uTime*2.4+seed*9.,age=fract(life),turn=floor(life);
        vec3 p=position+vec3(sin(turn*12.9+seed*78.),0.,cos(turn*7.3+seed*41.))*1.4;
        p.y+=.035;
        vec4 view=viewMatrix*vec4(p,1.);
        vA=dry(p)?0.:(1.-age)*(1.-smoothstep(8.,17.,-view.z));
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp((.4+age)*62./-view.z,2.,15.);
      }`,
    fragmentShader:`varying float vA;void main(){
      vec2 p=(gl_PointCoord-.5)*vec2(2.,3.6);float r=length(p);
      gl_FragColor=vec4(.7,.86,1.,vA*.5*exp(-26.*(r-.72)*(r-.72)));}`})));
  for(const o of [streak,splash]){o.frustumCulled=false;o.renderOrder=5;scene.add(o);}
  return [streak,splash];
}
