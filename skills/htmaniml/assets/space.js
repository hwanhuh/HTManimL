// One WebGL2 context serves every viewport in the presentation. No free-running
// loop. A seek, a step transition or a user orbit requests a fresh sample.
function createSpace(meshes,fields,batches=[],textures) {
  const maps=textures?.length?createTextures(textures):null;
  const offsets=batches.map(encoded=>{
    const data=atob(encoded),raw=new Uint8Array(data.length);
    for(let i=0;i<raw.length;i++)raw[i]=data.charCodeAt(i);
    return new Float32Array(raw.buffer);
  });
  const samplers=new Map();
  function deform(o){
    if(o.field==null)return o;
    // Each sample owns mutable scratch buffers. Consume it before sampling
    // the same field for another object at a different stagger phase.
    if(!samplers.has(o.field))samplers.set(o.field,fieldSampler(fields[o.field]));
    return {...o,dynamic:samplers.get(o.field)(o.phase)};
  }
  const rgb=hex=>[1,3,5].map(j=>parseInt(hex.slice(j,j+2),16)/255);
  const canvas=document.createElement('canvas');
  function device(){
    const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true});
    if(!gl)return null;
    // A context can succeed even if the compositor drops WebGL → 2D
    // copies. Probe once here so we never synchronously read every frame.
    gl.clearColor(1,0,1,1);gl.clear(gl.COLOR_BUFFER_BIT);
    const probe=document.createElement('canvas');
    probe.width=probe.height=1;
    const dest=probe.getContext('2d');
    dest.drawImage(canvas,0,0,1,1);
    const rgba=dest.getImageData(0,0,1,1).data;
    if(rgba[0]<200||rgba[2]<200||rgba[3]<200)return null;
    const prog=gl.createProgram();
    function shader(type,code){
      const s=gl.createShader(type);
      gl.shaderSource(s,code);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(prog,s);gl.deleteShader(s);
    }
    shader(gl.VERTEX_SHADER,`#version 300 es
      layout(location=0) in vec3 vertex;
      layout(location=1) in vec3 normal;
      layout(location=2) in vec2 uv;
      layout(location=3) in vec3 pigment;
      layout(location=4) in vec3 otherVertex;
      layout(location=5) in vec3 otherNormal;
      layout(location=6) in vec2 otherUV;
      layout(location=7) in vec3 otherColor;
      layout(location=8) in vec3 instanceOffset;
      layout(location=9) in vec3 edges;
      layout(location=10) in vec3 otherEdges;
      out vec3 bary;
      flat out vec3 edgeWeight;
      uniform float phase;
      uniform mat3 basis, rot;
      uniform vec3 offset, scale, tint;
      uniform vec2 f;
      uniform float distanceToTarget;
      out vec3 N, P, base;
      out vec2 coord;
      void main(){
        int k=gl_VertexID%3;
        bary=vec3(k==0?1.:0.,k==1?1.:0.,k==2?1.:0.);
        edgeWeight=mix(edges,otherEdges,phase);
        P=basis*(rot*(mix(vertex,otherVertex,phase)*scale)+offset+instanceOffset)-vec3(0.,0.,distanceToTarget);
        N=basis*rot*(mix(normal,otherNormal,phase)/scale);
        coord=mix(uv,otherUV,phase);
        base=tint*mix(pigment,otherColor,phase);
        float nearZ=distanceToTarget*0.005, farZ=distanceToTarget*100.;
        float z=(-(farZ+nearZ)*P.z-2.*nearZ*farZ)/(farZ-nearZ);
        gl_Position=vec4(P.xy*f,z,-P.z);
      }`);
    shader(gl.FRAGMENT_SHADER,`#version 300 es
      precision highp float;
      ${maps?.uniforms??''}
      uniform float grid,wireWidth;
      uniform vec3 wireColor;
      in vec3 bary;
      flat in vec3 edgeWeight;
      in vec3 N, P, base;
      in vec2 coord;
      out vec4 result;
      void main(){
        vec3 v=normalize(-P), n=normalize(N);
        if(dot(n,v)<0.)n=-n;
        vec3 l=normalize(vec3(-0.46,0.79,0.62));
        float light=0.48+0.54*max(dot(l,n),0.)+0.13*max(n.x,0.);
        float rim=pow(1.-max(0.,dot(n,v)),3.);
        float spec=pow(max(0.,dot(n,normalize(l+v))),32.);
        vec3 albedo=base;
        ${maps?.sample??''}
        vec3 c=albedo*light+vec3(0.11*rim+0.15*spec);
        if(grid>0.){
          vec2 u=coord*grid;
          vec2 d=abs(fract(u-0.5)-0.5)/max(fwidth(u),vec2(0.00001));
          c*=0.64+0.36*smoothstep(0.,1.25,min(d.x,d.y));
        }
        if(wireWidth>0.){
          vec3 dx=dFdx(bary),dy=dFdy(bary);
          vec3 dist=bary/max(sqrt(dx*dx+dy*dy),vec3(.000001));
          vec3 coverage=1.-smoothstep(vec3(wireWidth*.5-.55),vec3(wireWidth*.5+.55),dist);
          vec3 mask=coverage*edgeWeight;
          c=mix(c,wireColor,max(mask.x,max(mask.y,mask.z))*min(wireWidth,1.));
        }
        result=vec4(c,1.);
      }`);
    gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const loc=name=>gl.getUniformLocation(prog,name);
    const u=Object.fromEntries('basis rot offset scale tint f distanceToTarget grid phase wireColor wireWidth'.split(' ').map(k=>[k,loc(k)]));
    const applyTexture=maps?.gpu(gl,prog);
    const vaos=new Map(),buffers=new Map();
    function buffer(i,kind){
      const key=i+':'+kind;
      const index=kind===gl.ELEMENT_ARRAY_BUFFER;
      if(!buffers.has(key)){
        const m=meshes[i],buf=gl.createBuffer();
        buffers.set(key,buf);gl.bindBuffer(kind,buf);
        gl.bufferData(kind,index?new Uint32Array(m.indices):new Float32Array(m.vertices),gl.STATIC_DRAW);
      }else gl.bindBuffer(kind,buffers.get(key));
    }
    // Expand only outlined meshes, once per geometry, on first use. Keep
    // the indexed data in the deck for exact morphs and camera calculations.
    function corners(i,slot){
      const key='corners/'+i;
      if(!buffers.has(key)){
        const {vertices,indices,edges}=meshes[i];
        const data=new Float32Array(indices.length*14);
        for(let j=0;j<indices.length;j++){
          const mask=edges?.[Math.floor(j/3)]??7;
          for(let k=0;k<11;k++)data[j*14+k]=vertices[indices[j]*11+k];
          for(let k=0;k<3;k++)data[j*14+11+k]=(mask>>k)&1;
        }
        buffers.set(key,gl.createBuffer());
        gl.bindBuffer(gl.ARRAY_BUFFER,buffers.get(key));
        gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
      }else gl.bindBuffer(gl.ARRAY_BUFFER,buffers.get(key));
      gl.enableVertexAttribArray(slot);gl.vertexAttribPointer(slot,3,gl.FLOAT,false,56,44);
    }
    function bind(i,j=i,batch,wire){
      const key=i+'/'+j+'/'+batch+'/'+wire;
      if(vaos.has(key)){gl.bindVertexArray(vaos.get(key));return}
      const vao=gl.createVertexArray();
      vaos.set(key,vao);gl.bindVertexArray(vao);
      for(const [mesh,base] of [[i,0],[j,4]]){
        if(wire)corners(mesh,base?10:9);else buffer(mesh,gl.ARRAY_BUFFER);
        for(const [slot,len,at] of [[0,3,0],[1,3,3],[2,2,6],[3,3,8]]){
          gl.enableVertexAttribArray(slot+base);gl.vertexAttribPointer(slot+base,len,gl.FLOAT,false,wire?56:44,at*4);
        }
      }
      if(batch!=null){
        const buf=gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER,buf);
        gl.bufferData(gl.ARRAY_BUFFER,offsets[batch],gl.STATIC_DRAW);
        gl.enableVertexAttribArray(8);gl.vertexAttribPointer(8,3,gl.FLOAT,false,12,0);
        gl.vertexAttribDivisor(8,1);
      }
      if(!wire)buffer(i,gl.ELEMENT_ARRAY_BUFFER);
    }
    // Dynamic fields share one VAO and a pair of streaming buffers. They
    // never enter the immutable mesh cache, even during long scrubs.
    let stream,drawVectors,drawPoints;
    function upload(mesh){
      if(!stream){
        stream={vao:gl.createVertexArray(),v:gl.createBuffer(),i:gl.createBuffer()};
        gl.bindVertexArray(stream.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER,stream.v);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,stream.i);
        for(const base of [0,4])for(const [slot,len,at] of [[0,3,0],[1,3,3],[2,2,6],[3,3,8]]){
          gl.enableVertexAttribArray(slot+base);gl.vertexAttribPointer(slot+base,len,gl.FLOAT,false,44,at*4);
        }
      }
      gl.bindVertexArray(stream.vao);
      if(stream.mesh!==mesh){
        gl.bindBuffer(gl.ARRAY_BUFFER,stream.v);
        gl.bufferData(gl.ARRAY_BUFFER,mesh.vertices,gl.STREAM_DRAW);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.indices,gl.STREAM_DRAW);
        stream.mesh=mesh;
      }
    }
    return (ctx,c,objects,ratio)=>{
      if(gl.isContextLost())return false;
      const {width,height}=ctx.canvas;
      if(canvas.width!==width)canvas.width=width;
      if(canvas.height!==height)canvas.height=height;
      gl.viewport(0,0,width,height);gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix3fv(u.basis,false,c.basis);gl.uniform2fv(u.f,c.f);
      gl.uniform1f(u.distanceToTarget,c.distance);
      for(const instance of objects){
        const o=deform(instance);
        if(o.glyph){
          const draw=o.glyph==='vectors'?(drawVectors??=glyphRenderer(gl,offsets,true))
            :(drawPoints??=glyphRenderer(gl,offsets,false));
          draw(c,o,ratio,rgb(o.color));
          gl.useProgram(prog);
          continue;
        }
        if(Math.max(...o.scale)<.0001)continue;
        const wire=o.wireWidth>0;
        if(o.dynamic)upload(o.dynamic);else bind(o.mesh,o.meshTo,o.batch,wire);
        applyTexture?.(o);
        gl.uniform1f(u.wireWidth,wire?o.wireWidth*ratio:0);
        if(wire)gl.uniform3fv(u.wireColor,rgb(o.wire));
        gl.uniform1f(u.phase,o.phase??0);
        gl.uniformMatrix3fv(u.rot,false,rotate(o.rotation));
        gl.uniform3fv(u.offset,o.position.map((x,i)=>x-c.target[i]));
        gl.uniform3fv(u.scale,o.scale);
        gl.uniform3fv(u.tint,rgb(o.color));gl.uniform1f(u.grid,o.grid);
        if(wire)gl.drawArraysInstanced(gl.TRIANGLES,0,meshes[o.mesh].indices.length,o.count??1);
        else if(o.batch!=null)gl.drawElementsInstanced(gl.TRIANGLES,meshes[o.mesh].indices.length,gl.UNSIGNED_INT,0,o.count);
        else gl.drawElements(gl.TRIANGLES,(o.dynamic??meshes[o.mesh]).indices.length,gl.UNSIGNED_INT,0);
      }
      ctx.drawImage(canvas,0,0);
      return true;
    };
  }

  // Painter-sorted fallback for browsers without WebGL. Approximate intersections
  // and flat lighting are intentional. The camera follows the authored timeline.
  function* expand(objects){
    for(const o of objects){
      if(o.batch==null||o.glyph){yield o;continue}
      const xyz=offsets[o.batch];
      // Limit triangle sorting on devices without WebGL. Retain every
      // center as a depth-sorted footprint when the face budget is large.
      const proxy=!o.wireWidth&&o.count*meshes[o.mesh].indices.length>90000;
      for(let i=0;i<xyz.length;i+=3)yield {...o,proxy,position:[xyz[i],xyz[i+1],xyz[i+2]]};
    }
  }
  let pointPainter;
  function software(ctx,c,objects,ratio){
    const mapped=maps&&objects.some(o=>o.uvClip);
    const {width:w,height:h}=ctx.canvas;
    // The fixed cost of radix sorting is only worthwhile for large clouds.
    const mixed=!mapped&&objects.length>1&&objects.some(o=>o.glyph==='points'&&o.count>=512);
    const triangles=mixed?(pointPainter??=pointQueue()).reset(objects.reduce((n,o)=>n+(o.count??1),0)):[];
    for(const instance of expand(objects)){
      const o=deform(instance);
      if(o.glyph){
        projectGlyphs(ctx,c,o,ratio,offsets,triangles,objects.length===1);
        continue;
      }
      if(o.proxy){
        const [x,y,z]=mv(c.basis,o.position.map((v,j)=>v-c.target[j])),d=c.distance-z;
        if(d>c.distance*.005&&d<c.distance*100)triangles.push([3*d,null,{proxy:true,color:o.color,
          x:w/2*(1+c.f[0]*x/d),y:h/2*(1-c.f[1]*y/d),r:Math.max(.5,h*.25*c.f[1]*Math.max(...o.scale)/d)}]);
        continue;
      }
      if(Math.max(...o.scale)<.0001)continue;
      const {vertices:raw,indices,kind,edges}=o.dynamic??meshes[o.mesh],R=mul(c.basis,rotate(o.rotation));
      const dest=meshes[o.meshTo]?.vertices;
      const v=dest?raw.map((x,i)=>x+(dest[i]-x)*o.phase):raw;
      const center=mv(c.basis,o.position.map((x,i)=>x-c.target[i])),pts=[],tint=rgb(o.color);
      // Project small round markers as shaded disks in the fallback.
      if(!mapped&&!o.wireWidth&&!dest&&kind==='sphere'&&o.scale[0]===o.scale[1]&&o.scale[1]===o.scale[2]&&!o.grid){
        const depth=c.distance-center[2];
        if(depth>c.distance*.005)triangles.push([3*depth,null,{
          x:w/2*(1+c.f[0]*center[0]/depth), y:h/2*(1-c.f[1]*center[1]/depth),
          r:h*.5*c.f[1]*o.scale[0]/depth, color:o.color}]);
        continue;
      }
      // Project positions and inverse-scaled normals directly from each
      // packed row. Keep only the final vertex referenced by the painter.
      const [sx,sy,sz]=o.scale,[xx,yx,zx,xy,yy,zy,xz,yz,zz]=R;
      for(let i=0;i<v.length;i+=11){
        const x=sx*v[i],y=sy*v[i+1],z=sz*v[i+2];
        const px=xx*x+xy*y+xz*z+center[0],py=yx*x+yy*y+yz*z+center[1];
        const d=c.distance-(zx*x+zy*y+zz*z+center[2]);
        const a=v[i+3]/sx,b=v[i+4]/sy,e=v[i+5]/sz;
        const nx=xx*a+xy*b+xz*e,ny=yx*a+yy*b+yz*e,nz=zx*a+zy*b+zz*e;
        const l=.49+.54*Math.abs(nx*-.42+ny*.7+nz*.56)/(Math.hypot(nx,ny,nz)||1);
        pts.push([w/2*(1+c.f[0]*px/d),h/2*(1-c.f[1]*py/d),d,
          255*tint[0]*l*v[i+8],255*tint[1]*l*v[i+9],255*tint[2]*l*v[i+10],v[i+6],v[i+7]]);
      }
      for(let k=0;k<indices.length;k+=3){
        const a=pts[indices[k]],b=pts[indices[k+1]],d=pts[indices[k+2]];
        if(Math.min(a[2],b[2],d[2])>c.distance*.005)triangles.push([a[2]+b[2]+d[2],a,b,d,o.grid,
          o.wireWidth>0?o:null,edges?.[k/3]??7,dest?meshes[o.meshTo].edges?.[k/3]??7:null,o]);
      }
    }
    if(mapped)return maps.software(ctx,triangles,ratio);
    const ordered=mixed?triangles.paintPoints(ctx):triangles.sort((a,b)=>b[0]-a[0]);
    for(const [,a,b,d,grid,wire,mask,endMask] of ordered){
      if(!a){
        const {x,y,r,color}=b;
        if(b.arrow){paintArrow(ctx,b);continue}
        if(b.proxy){ctx.fillStyle=color;ctx.fillRect(x-r,y-r,r*2,r*2);continue}
        const g=ctx.createRadialGradient(x-.35*r,y-.45*r,0,x,y,r);
        g.addColorStop(0,'#ffffff');g.addColorStop(.36,color);
        g.addColorStop(1,'rgb('+rgb(color).map(v=>Math.round(119*v)).join(',')+')');
        ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fill();
        continue;
      }
      const fill=[Math.round((a[3]+b[3]+d[3])/3),Math.round((a[4]+b[4]+d[4])/3),Math.round((a[5]+b[5]+d[5])/3)];
      ctx.strokeStyle=ctx.fillStyle='rgb('+fill.join(',')+')';ctx.lineWidth=.65;
      ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(d[0],d[1]);ctx.closePath();ctx.fill();ctx.stroke();
      if(grid>0){
        // Slice a projected face at regular UV intervals. Perspective weights
        // keep lines continuous across each quad's internal diagonal.
        ctx.beginPath();ctx.lineWidth=1.05;ctx.strokeStyle='rgba(0,0,0,.32)';
        for(const k of [6,7]){
          const lo=Math.min(a[k],b[k],d[k]),hi=Math.max(a[k],b[k],d[k]);
          for(let j=Math.max(1,Math.ceil(lo*grid));j<=hi*grid&&j<grid;j++){
            const value=j/grid, hits=[];
            for(const [r,s] of [[a,b],[b,d],[d,a]]){
              if(r[k]===s[k]||value<Math.min(r[k],s[k])||value>Math.max(r[k],s[k]))continue;
              const t=(value-r[k])/(s[k]-r[k]),w=t*s[2]/((1-t)*r[2]+t*s[2]);
              hits.push([r[0]+(s[0]-r[0])*w,r[1]+(s[1]-r[1])*w]);
            }
            if(hits.length>=2){ctx.moveTo(...hits[0]);ctx.lineTo(...hits[1])}
          }
        }
        ctx.stroke();
      }
      if(wire){
        ctx.lineWidth=wire.wireWidth*ratio;
        const pts=[a,b,d];
        for(let j=0;j<3;j++){
          const weight=(mask>>j)&1;
          const alpha=endMask==null?weight:weight+(((endMask>>j)&1)-weight)*wire.phase;
          if(alpha===0)continue;
          // Shared edges get drawn twice. Blend into the face color once
          // instead of accumulating two translucent strokes.
          ctx.strokeStyle=alpha===1?wire.wire:'rgb('+rgb(wire.wire).map((v,i)=>
            Math.round(fill[i]+alpha*(255*v-fill[i]))).join(',')+')';
          const p=pts[(j+1)%3],q=pts[(j+2)%3];
          ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);ctx.stroke();
        }
      }
    }
  }
  let draw;
  try{draw=device()}catch(err){console.warn('3D fallback',err.message)}
  // A restored context can report success while returning empty frames on
  // some headless drivers. Keep the fallback until this document is reloaded.
  canvas.addEventListener('webglcontextlost',()=>{draw=null});
  function paint(el,n){
    const target=el.firstElementChild,ctx=el._ctx;
    const ratio=Math.min(n.renderScale??(draw?1.5:1),2048/Math.max(n.w,n.h));
    const w=Math.max(1,Math.round(n.w*ratio)),h=Math.max(1,Math.round(n.h*ratio));
    // The visible canvas already owns the last image. A caption, opacity
    // change or CSS translation need not clear and redraw a static model.
    // Only unbound constant poses keep their references across samples.
    const prev=el._raster,[yaw,pitch]=el._orbit;
    if(prev&&target.width===w&&target.height===h&&prev.draw===draw&&prev.w===n.w&&prev.h===n.h&&prev.ratio===ratio&&
        prev.camera===n.camera&&prev.objects===n.objects&&prev.yaw===yaw&&prev.pitch===pitch)return;
    if(target.width!==w)target.width=w;
    if(target.height!==h)target.height=h;
    const c=view(n.camera,el._orbit,n.w/n.h);
    ctx.clearRect(0,0,w,h);
    const objects=n.objects;
    let accelerated=false;
    try{accelerated=draw?.(ctx,c,objects,ratio)}catch(err){console.warn('3D fallback',err.message)}
    if(!accelerated){draw=null;software(ctx,c,objects,ratio)}
    el._raster={draw,w:n.w,h:n.h,ratio,camera:n.camera,objects,yaw,pitch};
    const backend=accelerated?'webgl2':'canvas2d';
    if(target.dataset.renderer!==backend)target.dataset.renderer=backend;
  }
  function attach(el){
    const target=document.createElement('canvas');
    target.style.cssText='display:block;width:100%;height:100%';
    el.append(target);el._ctx=target.getContext('2d',{willReadFrequently:!draw});el._orbit=[0,0];
    // Compute the projected origin on demand. The canvas's measured centre
    // already incorporates the outer camera, rotation pivot and page layout.
    el._project=id=>{
      const n=el._current,o=n.objects.find(o=>o.id===id);
      if(!o||o.batch!=null||!o.scale.some(v=>v>0))return null;
      const p=projectPoint({...n,x:0,y:0,angle:0},o.position,el._orbit);
      if(!p||p[0]<0||p[0]>n.w||p[1]<0||p[1]>n.h)return null;
      const style=getComputedStyle(el),box=el.getBoundingClientRect();
      const stage=document.getElementById('stage').getBoundingClientRect();
      const delta=new DOMPoint((p[0]/n.w-.5)*parseFloat(style.width),(p[1]/n.h-.5)*parseFloat(style.height));
      const d=style.transform==='none'?delta:delta.matrixTransform(new DOMMatrix(style.transform));
      return [(box.x+box.width/2+d.x-stage.x)*1600/stage.width,(box.y+box.height/2+d.y-stage.y)*900/stage.height];
    };
    let drag;
    target.onpointerdown=e=>{
      if(!el._current.interactive||!e.isPrimary||e.button!==0)return;
      e.stopPropagation();target.setPointerCapture(e.pointerId);
      drag=[e.pointerId,e.clientX,e.clientY,...el._orbit];
    };
    target.onpointermove=e=>{
      if(!drag||drag[0]!==e.pointerId)return;
      el._orbit=[drag[3]-(e.clientX-drag[1])*.42,drag[4]+(e.clientY-drag[2])*.34];
      paint(el,el._current);el._notify?.();
    };
    target.onlostpointercapture=target.onpointercancel=target.onpointerup=()=>{drag=null};
    target.ondblclick=()=>{el._orbit=[0,0];paint(el,el._current);el._notify?.()};
  }
  function render(el,n,notify){
    if(!el.firstElementChild)attach(el);
    el._notify=notify;
    const prev=el._current,target=el.firstElementChild;
    el._current=n;
    if(!prev||prev.interactive!==n.interactive){
      target.style.touchAction=n.interactive?'none':'auto';
      target.style.cursor=n.interactive?'grab':'inherit';
    }
    if(!prev||prev.label!==n.label)target.setAttribute('aria-label',n.label||'3D');
    paint(el,n);
  }
  render.buffers=offsets;
  return render;
}
