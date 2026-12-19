// Software renderer for browsers without WebGL. Rasterize the same triangles
// with a reciprocal-depth buffer, then shade just the visible surface.
export function software(canvas) {
  const ctx = canvas.getContext('2d',{alpha:false});
  if (!ctx) return null;
  const source = document.createElement('canvas');
  source.width=1600;
  source.height=900;
  const tex = source.getContext('2d',{willReadFrequently:true});
  let vertices, texture, depth, pixels;
  let w=0, h=0;

  function triangle(a,b,c) {
    // Sort projected vertices from top to bottom and walk both edges.
    if (a[1]>b[1]) [a,b]=[b,a];
    if (b[1]>c[1]) [b,c]=[c,b];
    if (a[1]>b[1]) [a,b]=[b,a];
    const end = Math.min(h,Math.ceil(c[1]-.5));
    for (let y=Math.max(0,Math.ceil(a[1]-.5));y<end;y++) {
      const row=y+.5;
      const p=row<b[1]?a:b, q=row<b[1]?b:c;
      const t=(row-a[1])/(c[1]-a[1]), s=(row-p[1])/(q[1]-p[1]);
      const x0=a[0]+(c[0]-a[0])*t, x1=p[0]+(q[0]-p[0])*s;
      const z0=a[2]+(c[2]-a[2])*t, z1=p[2]+(q[2]-p[2])*s;
      const left=Math.max(0,Math.ceil(Math.min(x0,x1)-.5));
      const right=Math.min(w,Math.ceil(Math.max(x0,x1)-.5));
      const dz=(z1-z0)/(x1-x0);
      let d=z0+(left+.5-x0)*dz;
      for (let i=y*w+left,end=y*w+right;i<end;i++,d+=dz) {
        if (d>depth[i]) depth[i]=d;
      }
    }
  }

  return {
    load(img,mesh) {
      vertices=mesh;
      tex.drawImage(img,0,0,1600,900);
      texture=tex.getImageData(0,0,1600,900).data;
    },
    draw([cx,cy,cz],[pan,tilt,zoom],[fx,fy,light],moving) {
      const width=moving?896:1600;
      if (w!==width) {
        canvas.width=w=width;
        canvas.height=h=width*9/16;
        depth=new Float32Array(w*h);
        pixels=ctx.createImageData(w,h);
      }
      if (zoom===1 && !cz) { ctx.drawImage(source,0,0,w,h); return; }
      const scale=w/1600, focal=1180*zoom;
      const ox=800+pan, oy=450+tilt;
      const vertex=i=>{
        const inv=1/(vertices[i+2]-cz);
        return [(ox+(vertices[i]-cx)*focal*inv)*scale,(oy+(vertices[i+1]-cy)*focal*inv)*scale,inv];
      };
      depth.fill(0);
      for (let i=0;i<vertices.length;i+=9) triangle(vertex(i),vertex(i+3),vertex(i+6));

      // Back-project the nearest point into the artwork's reference lens.
      // Bilinear filtering keeps labels and fine edges stable during travel.
      const out=pixels.data;
      const step=1/(scale*zoom);
      for (let y=0,i=0;y<h;y++) {
        const v=(y+.5)*step-oy/zoom;
        let u=.5*step-ox/zoom;
        for (let x=0;x<w;x++,i++,u+=step) {
          const d=depth[i], k=i*4;
          out[k+3]=255;
          if (!d) { out[k]=out[k+1]=out[k+2]=0; continue; }
          const r=1/(1+cz*d);
          const tx=Math.max(0,Math.min(1598.999,799.5+(u+1180*cx*d)*r));
          const ty=Math.max(0,Math.min(898.999,449.5+(v+1180*cy*d)*r));
          const col=tx|0, row=ty|0, a=tx-col, b=ty-row;
          const start=(row*1600+col)*4;
          for (let c=0;c<3;c++) {
            const j=start+c;
            const top=texture[j]+(texture[j+4]-texture[j])*a;
            const bottom=texture[j+6400]+(texture[j+6404]-texture[j+6400])*a;
            out[k+c]=top+(bottom-top)*b;
          }
        }
      }
      ctx.putImageData(pixels,0,0);
      if (!light) return;
      ctx.save();
      ctx.scale(scale,scale);
      const x=ox+(fx-800)*zoom, y=oy+(fy-450)*zoom;
      const lamp=ctx.createRadialGradient(x,y,20,x,y,550*zoom);
      lamp.addColorStop(0,'#ffedc510');
      lamp.addColorStop(.42,'#00000004');
      lamp.addColorStop(1,'#00000037');
      ctx.globalAlpha=light;
      ctx.fillStyle=lamp;
      ctx.fillRect(0,0,1600,900);
      const crop=450-tilt-450*zoom;
      if (crop>0) {
        const shade=ctx.createLinearGradient(0,900-crop-132,0,900-crop);
        shade.addColorStop(0,'transparent');
        shade.addColorStop(1,'black');
        ctx.globalAlpha=Math.min(1,crop/55);
        ctx.fillStyle=shade;
        ctx.fillRect(0,0,1600,900);
      }
      ctx.restore();
    },
  };
}
