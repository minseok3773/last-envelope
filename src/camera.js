import { software } from './software.js';
import { geometry } from './sets.js';
import { blocked, watch } from './watch.js';

// Project the set artwork from the reference lens onto the model. Use a
// second, moving camera for the actual view. No per-pixel displacement map.
const vertex = `
  attribute vec3 position;
  uniform vec3 eye;
  uniform vec3 lens;
  varying vec3 world;
  void main() {
    world = position;
    vec3 p = position - eye;
    vec2 xy = p.xy * 1180.0 * lens.z + lens.xy * p.z;
    gl_Position = vec4(xy / vec2(800.0, -450.0), p.z-0.6, p.z);
  }`;
const fragment = `
  precision highp float;
  uniform sampler2D artwork;
  uniform sampler2D glow;
  uniform vec3 focus;
  uniform vec3 lens;
  uniform vec2 frame;
  varying vec3 world;
  void main() {
    vec2 px = 1180.0 * world.xy / world.z + vec2(800.0,450.0);
    vec2 uv = px / vec2(1600.0,900.0);
    vec3 col = texture2D(artwork,uv).rgb;
    // Restore fine detail lost to enlargement, then let the lamps bloom.
    vec2 e = vec2(1.1/1600.0,1.1/900.0);
    vec3 near = texture2D(artwork,uv+vec2(e.x,0.)).rgb+texture2D(artwork,uv-vec2(e.x,0.)).rgb
      +texture2D(artwork,uv+vec2(0.,e.y)).rgb+texture2D(artwork,uv-vec2(0.,e.y)).rgb;
    col = clamp(col+(col-near*.25)*.55,0.,1.);
    vec3 halo = texture2D(glow,uv).rgb*.62;
    col = 1.-(1.-col)*(1.-halo);
    float luma = dot(col,vec3(.24,.68,.08));
    col = mix(col,col*col*(3.-2.*col),.16);
    col += vec3(-.002,.004,.012)*(1.-smoothstep(0.,.45,luma))+vec3(.016,.007,-.008)*smoothstep(.4,.95,luma);
    vec2 edge = gl_FragCoord.xy/frame-.5;
    col *= 1.-smoothstep(.2,.8,dot(edge,edge)*1.55)*.36;
    col += (fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.016;
    float radius = length((px-focus.xy)*vec2(.00155,.002));
    float spot = 1.0 - smoothstep(.05,1.0,radius);
    col *= mix(1.0, .79 + .33*spot, focus.z);
    // Feather the lower edge into the dialogue matte when tilting down.
    float crop = -lens.y - (lens.z-1.)*450.;
    col *= 1. - smoothstep(0.,70.,crop)*smoothstep(.84,1.,uv.y);
    gl_FragColor = vec4(col,1.);
  }`;

// A small, widely blurred copy of the bright parts of the picture.
function highlights(img) {
  const copy=(from,w,h)=>{
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const x=c.getContext('2d',{willReadFrequently:true});
    x.imageSmoothingQuality='high';x.drawImage(from,0,0,w,h);
    return [c,x];
  };
  const [bright,ctx]=copy(img,400,225);
  const data=ctx.getImageData(0,0,400,225),p=data.data;
  for(let i=0;i<p.length;i+=4) {
    const k=Math.max(0,Math.min(1,(Math.max(p[i],p[i+1],p[i+2])-168)/80));
    for(let j=0;j<3;j++)p[i+j]*=k*k;
  }
  ctx.putImageData(data,0,0);
  const [small]=copy(bright,100,56),[tiny]=copy(small,34,19);
  const [out,o]=copy(small,400,225);
  o.globalAlpha=.6;o.drawImage(tiny,0,0,400,225);
  return out;
}

function createRenderer(canvas) {
  const gl = canvas.getContext('webgl',{alpha:false, antialias:false});
  if (!gl) return software(canvas);
  const pipeline = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(pipeline,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(pipeline);
  if (!gl.getProgramParameter(pipeline,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pipeline));
  gl.useProgram(pipeline);
  gl.enable(gl.DEPTH_TEST);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  const position = gl.getAttribLocation(pipeline,'position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position,3,gl.FLOAT,false,0,0);
  const uniform = key => gl.getUniformLocation(pipeline,key);
  const eye = uniform('eye'), lens = uniform('lens'), focus = uniform('focus'), size = uniform('frame');
  gl.uniform1i(uniform('artwork'),0);
  gl.uniform1i(uniform('glow'),1);
  const textures = [gl.createTexture(),gl.createTexture()];
  for (const [unit,texture] of textures.entries()) {
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  }
  let count = 0;
  return {
    load(img, vertices) {
      for (const [unit,image] of [img,highlights(img)].entries()) {
        gl.activeTexture(gl.TEXTURE0+unit);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
      }
      gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
      count = vertices.length/3;
    },
    draw(camera,framing,light,moving) {
      // Lower the pixel count only during movement on slower devices.
      // Always render the final still at full resolution.
      const width = moving && slowFrames >= 3 ? 960 : 1600;
      if (canvas.width !== width) {
        canvas.width=width;
        canvas.height=width*9/16;
        gl.viewport(0,0,width,canvas.height);
      }
      gl.uniform3fv(eye,camera);
      gl.uniform3fv(lens,framing);
      gl.uniform3fv(focus,light);
      gl.uniform2f(size,width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES,0,count);
    },
  };
}

const root = document.getElementById('bg');
const canvas = document.createElement('canvas');
canvas.width=1600;
canvas.height=900;
canvas.setAttribute('aria-hidden','true');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let renderer, loaded, frame, camera, layers, still;
let slowFrames=0;

function fallback() {
  canvas.remove();
  root.classList.remove('dimensional');
  loaded = false;
  for (const layer of layers || []) layer.removeAttribute('transform');
  if (still?.isConnected) draw(camera);
}
canvas.addEventListener('webglcontextlost', () => { renderer = null; fallback(); });

const neutral = [0,0,0, 0,0,1, 800,450,0];
// Project a point in the original camera's pixel/depth coordinates.
export function project(x,y,d) {
  const [cx,cy,cz,pan,tilt,zoom] = camera || neutral;
  if (!loaded) return [800+pan+(x-800)*zoom,450+Math.max(tilt,-450*(zoom-1))+(y-450)*zoom,zoom];
  const scale = zoom/(d-cz);
  return [800+pan+((x-800)*d-cx*1180)*scale, 450+tilt+((y-450)*d-cy*1180)*scale, d*scale];
}

function draw(pose, moving=false) {
  const [,,,pan,tilt,zoom] = pose;
  if (!loaded) {
    // Keep an optical zoom if both drawing backends are unavailable.
    if (still) still.style.transform = `translate(${pan}px,${Math.max(tilt,-450*(zoom-1))}px) scale(${zoom})`;
    return;
  }
  renderer.draw(pose.slice(0,3),pose.slice(3,6),pose.slice(6),moving);
  // Registered vector details stay crisp at close range.
  for (const layer of layers) {
    const d = Number(layer.dataset.depth);
    const [dx,dy,scale] = project(0,0,d);
    layer.setAttribute('transform',`matrix(${scale} 0 0 ${scale} ${dx} ${dy})`);
  }
}

function move(target,duration,done) {
  cancelAnimationFrame(frame);
  if (reduced.matches) { camera=neutral; draw(camera); done?.(); return; }
  const start = camera;
  let elapsed=0, last=performance.now();
  function step(now) {
    const paused = blocked();
    if (!paused) {
      if (now-last>55 && elapsed>0 && slowFrames<3) slowFrames++;
      elapsed += Math.max(0,Math.min(100,now-last))*watch.speed;
    }
    last=now;
    const t = Math.min(1,elapsed/duration);
    const ease = t*t*(3-2*t);
    camera=start.map((v,i) => v+(target[i]-v)*ease);
    if (!paused) draw(camera,t<1);
    if (t<1) frame=requestAnimationFrame(step);
    else done?.();
  }
  frame=requestAnimationFrame(step);
}

export function setLocation(scene) {
  cancelAnimationFrame(frame);
  fallback();
  camera=neutral;
  const art = root.querySelector('svg > image');
  still=art?.ownerSVGElement;
  if (!art || reduced.matches) return;
  layers=root.querySelectorAll('[data-depth]');
  const img=new Image();
  img.onload=() => {
    if (!art.isConnected) return;
    try {
      if (renderer===undefined) renderer=createRenderer(canvas);
      if (!renderer) return;
      renderer.load(img,geometry(scene.bg,scene.bgOpts));
      loaded=true;
      still.style.transform='';
      root.prepend(canvas);
      draw(camera);
      root.classList.add('dimensional');
    } catch (error) {
      console.warn('Using still scene',error);
      fallback();
    }
  };
  img.src=art.getAttribute('href');
  move([.026,0,.09,-6,-5,1.055,800,450,0],6000);
}

// Keep selection disabled until the original coordinates line up again.
export function overview() {
  if (!still || camera === neutral) {
    cancelAnimationFrame(frame);
    return;
  }
  return new Promise(resolve => move(neutral, camera[8] ? 700 : 440, resolve));
}

export function inspect(rect) {
  if (!still) return;
  const [left,top,w,h]=rect;
  const x=left+w/2, y=top+h/2;
  const zoom=Math.min(1.56,1.22+165/Math.max(w,h));
  const reach=zoom-1;
  // Constrain travel to the photographed part of the room. Bottom evidence
  // moves above the subtitles; the dark footer covers the lower frustum.
  const pan=Math.max(-780*reach,Math.min(780*reach,(800-x)*zoom));
  const tilt=Math.max(-445*reach-210,Math.min(442*reach,370-(450+(y-450)*zoom)));
  move([.019*(x-800)/800,.009*(y-450)/450,.085,pan,tilt,zoom,x,y,1],1350);
}
