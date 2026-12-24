// Locally bundled CC0 surface scans. Decode once, asynchronously, so a slow
// network never blocks the first playable frame. Remap the scan's luminance
// around neutral grey to preserve each room's own lighting and colour.
const cache=new Map();
const scans={
  floor:['concrete_floor_02',107,1.32], wall:['blue_plaster_weathered',153,2.48],
  metal:['blue_metal_plate',60,3], wood:['dark_wooden_planks',73,2.8],
  road:['asphalt_03',69,4]
};
async function decode(kind) {
  const [name,mid,gain]=scans[kind],img=new Image();
  img.src=new URL('../assets/materials/'+name+'.webp',import.meta.url).href;
  await img.decode();
  const tile=document.createElement('canvas');
  tile.width=tile.height=kind==='floor'?768:512;
  const ctx=tile.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(img,0,0,tile.width,tile.height);
  const bitmap=ctx.getImageData(0,0,tile.width,tile.height),p=bitmap.data;
  for(let i=0;i<p.length;i+=4){
    const value=(.25*p[i]+.6*p[i+1]+.15*p[i+2]-mid)*gain+128;
    p[i]=p[i+1]=p[i+2]=Math.max(44,Math.min(214,value));
  }
  ctx.putImageData(bitmap,0,0);
  return tile;
}
const pending=new WeakSet();
export function materialDetail(material,kind,repeatX=1,repeatY=1,amount=.6) {
  if(typeof Image==='undefined')return;
  const map=material.map;
  // All four walls can share one texture. Apply the detail exactly once.
  if(pending.has(map))return;
  pending.add(map);
  if(!cache.has(kind))cache.set(kind,decode(kind).catch(()=>null));
  let live=true;
  map.addEventListener('dispose',()=>{live=false;});
  cache.get(kind).then(img=>{
    if(!live||!img)return;
    const c=map.image.getContext('2d'),w=c.canvas.width/repeatX,h=c.canvas.height/repeatY;
    c.save();
    c.globalAlpha=amount;
    c.globalCompositeOperation='overlay';
    for(let i=0;i<repeatX;i++)for(let j=0;j<repeatY;j++)c.drawImage(img,i*w,j*h,w,h);
    c.restore();
    map.needsUpdate=true;
    document.dispatchEvent?.(new Event('fieldmaterialready'));
  });
}

// Project selected bands of the same local panorama onto separate surfaces.
// Keep the painted placeholder if a device can't decode the WebP asset.
export function scenery(material,kind,draw) {
  if(typeof Image==='undefined')return;
  const map=material.map;
  if(pending.has(map))return;
  pending.add(map);
  if(!cache.has(kind)) {
    const img=new Image();
    img.src=new URL('../assets/materials/'+kind+'.webp',import.meta.url).href;
    cache.set(kind,img.decode().then(()=>img,()=>null));
  }
  let live=true;
  map.addEventListener('dispose',()=>{live=false;});
  cache.get(kind).then(img=>{
    if(!live||!img)return;
    const c=map.image.getContext('2d');
    c.save();
    draw(c,img,map.image.width,map.image.height);
    c.restore();
    map.needsUpdate=true;
    document.dispatchEvent?.(new Event('fieldmaterialready'));
  });
}
