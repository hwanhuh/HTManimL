// Loaded only for decks that use textures or UV windows.
function createTextures(textures){
  const maps=textures.map(({data,width,height})=>{
    const bytes=atob(data),rgba=new Uint8Array(bytes.length);
    for(let i=0;i<bytes.length;i++)rgba[i]=bytes.charCodeAt(i);
    return {width,height,rgba};
  });
  const uniforms=`
    uniform int mapped;
    uniform sampler2D pixels;
    uniform vec4 windowUV;`;
  const sample=`
    if(mapped>0){
      if(any(lessThan(coord,windowUV.xy))||any(greaterThanEqual(coord,windowUV.zw)))discard;
      if(mapped==2){
        vec4 pixel=texture(pixels,coord);
        if(pixel.a<0.5)discard;
        albedo*=pixel.rgb;
      }
    }`;
  function gpu(gl,prog){
    const loc=k=>gl.getUniformLocation(prog,k);
    const mapped=loc('mapped'),clip=loc('windowUV'),cache=[];
    gl.uniform1i(loc('pixels'),0);
    function bind(index){
      if(cache[index]){gl.bindTexture(gl.TEXTURE_2D,cache[index]);return}
      const {width,height,rgba}=maps[index];
      gl.bindTexture(gl.TEXTURE_2D,cache[index]=gl.createTexture());
      for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
      for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.NEAREST);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
    }
    // A sampler needs a complete texture even for an untextured first draw.
    bind(0);
    return o=>{
      // An entering or departing window still clips the unpainted side.
      gl.uniform1i(mapped,o.texture!=null?2:o.uvClip?1:0);
      if(o.uvClip)gl.uniform4fv(clip,o.uvClip);
      if(o.texture!=null)bind(o.texture);
    };
  }

  // Rasterize a textured panel in one pass. Perspective-correct barycentric
  // weights keep a checker line continuous across a quad's internal diagonal.
  // A discarded pixel leaves the depth buffer free for geometry behind it.
  let image,depth;
  function software(ctx,faces,ratio){
    const {width:w,height:h}=ctx.canvas;
    if(!image||image.width!==w||image.height!==h){
      image=ctx.createImageData(w,h);depth=new Float32Array(w*h);
    }
    const out=image.data;
    depth.fill(0);out.fill(0);
    for(const [sum,a,b,c,grid,wire,mask,endMask,o] of faces){
      if(!a){
        // Existing large-batch footprints, also tested against surface depth.
        const {x,y,r,color}=b,z=3/sum;
        const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)).concat(255);
        if(b.arrow){
          // Match the screen-space shaft and head in glyphRenderer. Depth
          // varies along a projected arrow, even if the shaft is horizontal.
          const {x0,y0,depth0,depth1,size}=b,dx=x-x0,dy=y-y0,len=Math.hypot(dx,dy);
          if(len<.001)continue;
          const ux=dx/len,uy=dy/len,head=Math.min(.45*len,3.2*size),pad=Math.max(size/2,.58*head);
          const left=Math.max(0,Math.floor(Math.min(x0,x)-pad)),right=Math.min(w,Math.max(x0,x)+pad);
          const top=Math.max(0,Math.floor(Math.min(y0,y)-pad)),bottom=Math.min(h,Math.max(y0,y)+pad);
          const start=1/depth0,slope=(1/depth1-start)/len;
          for(let j=top;j<bottom;j++)for(let i=left;i<right;i++){
            const u=i+.5-x0,v=j+.5-y0,along=u*ux+v*uy;
            if(along<0||along>len||Math.abs(u*uy-v*ux)>(along<len-head?size/2:.58*(len-along)))continue;
            const k=j*w+i,inv=start+along*slope;
            if(inv>depth[k]){depth[k]=inv;out.set(rgb,4*k)}
          }
          continue;
        }
        for(let j=Math.max(0,Math.floor(y-r));j<Math.min(h,y+r);j++)
          for(let i=Math.max(0,Math.floor(x-r));i<Math.min(w,x+r);i++){
            const k=j*w+i;
            if(z>depth[k]){depth[k]=z;out.set(rgb,4*k)}
          }
        continue;
      }
      const tex=maps[o.texture],clip=o.uvClip;
      const det=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);
      if(Math.abs(det)<1e-9)continue;
      const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),x1=Math.min(w,Math.ceil(Math.max(a[0],b[0],c[0])));
      const y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y1=Math.min(h,Math.ceil(Math.max(a[1],b[1],c[1])));
      const ax=(b[1]-c[1])/det,ay=(c[0]-b[0])/det,bx=(c[1]-a[1])/det,by=(a[0]-c[0])/det;
      const widths=wire&&[Math.hypot(ax,ay),Math.hypot(bx,by),Math.hypot(ax+bx,ay+by)]
        .map((s,i)=>s*wire.wireWidth*ratio/2*(((wire.phase??0)<.5?mask:endMask??mask)>>i&1));
      const ink=wire&&[1,3,5].map(i=>parseInt(wire.wire.slice(i,i+2),16));
      const grad=k=>Math.hypot((a[k]-c[k])*ax+(b[k]-c[k])*bx,(a[k]-c[k])*ay+(b[k]-c[k])*by);
      const du=grid&&grad(6)*grid*.6,dv=grid&&grad(7)*grid*.6;
      for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
        const dx=x+.5-c[0],dy=y+.5-c[1],s=ax*dx+ay*dy,t=bx*dx+by*dy,r=1-s-t;
        if(Math.min(s,t,r)<-1e-8)continue;
        const A=s/a[2],B=t/b[2],C=r/c[2],z=A+B+C,k=y*w+x;
        if(z<=depth[k])continue;
        const u=(A*a[6]+B*b[6]+C*c[6])/z,v=(A*a[7]+B*b[7]+C*c[7])/z;
        let p;
        if(clip&&(u<clip[0]||v<clip[1]||u>=clip[2]||v>=clip[3]))continue;
        if(tex){
          p=4*(Math.floor(v*tex.height)*tex.width+Math.floor(u*tex.width));
          if(!tex.rgba[p+3])continue;
        }
        const dark=grid&&(Math.abs(u*grid-Math.round(u*grid))<du||Math.abs(v*grid-Math.round(v*grid))<dv);
        const edge=wire&&(s<widths[0]||t<widths[1]||r<widths[2]);
        for(let j=0;j<3;j++){
          const value=(A*a[3+j]+B*b[3+j]+C*c[3+j])/z;
          out[4*k+j]=edge?ink[j]:value*(tex?tex.rgba[p+j]/255:1)*(dark?.68:1);
        }
        out[4*k+3]=255;depth[k]=z;
      }
    }
    ctx.putImageData(image,0,0);
  }
  return {uniforms,sample,gpu,software};
}
