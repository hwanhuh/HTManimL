// Two immutable keyframes per draw. The vertex shader evaluates only the
// requested fraction, whether the playhead moved forward, backward or jumped.
// Build the point and vector programs independently. A field is a single
// triangle stream, with each group of nine vertices looking up one pair of
// xyz texels. Avoid thousands of tiny instances or nine copies of each row.
function glyphRenderer(gl,buffers,vector){
  const program=gl.createProgram();
  function shader(kind,code){
    const part=gl.createShader(kind);
    gl.shaderSource(part,code);gl.compileShader(part);
    if(!gl.getShaderParameter(part,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(part));
    gl.attachShader(program,part);gl.deleteShader(part);
  }
  shader(gl.VERTEX_SHADER,`#version 300 es
    ${vector?`uniform highp sampler2D rowsA, rowsB;`:`
    layout(location=0) in vec3 startA;
    layout(location=2) in vec3 startB;`}
    uniform float phase, size, distanceToTarget;
    uniform vec3 target;
    uniform mat3 basis;
    uniform vec2 f, halfScreen;

    vec4 project(vec3 world){
      vec3 v=basis*(world-target);
      float depth=distanceToTarget-v.z;
      float nearZ=distanceToTarget*.005,farZ=distanceToTarget*100.;
      float z=((farZ+nearZ)*depth-2.*nearZ*farZ)/(farZ-nearZ);
      return vec4(v.xy*f,z,depth);
    }
    void main(){
      ${!vector?`
      gl_Position=project(mix(startA,startB,phase));
      gl_PointSize=size;`:`
      int row=gl_VertexID/9,cols=textureSize(rowsA,0).x/2;
      ivec2 p=ivec2(2*(row%cols),row/cols),q=p+ivec2(1,0);
      vec4 a=project(mix(texelFetch(rowsA,p,0).xyz,texelFetch(rowsB,p,0).xyz,phase));
      vec4 b=project(mix(texelFetch(rowsA,q,0).xyz,texelFetch(rowsB,q,0).xyz,phase));
      // Both ends must be in front of the camera. Suppress zero-length
      // arrows, including a vector pointing directly at the viewer.
      gl_Position=vec4(2.,2.,2.,1.);
      if(abs(a.z)>=a.w||abs(b.z)>=b.w)return;
      vec3 tail=a.xyz/a.w,tip=b.xyz/b.w;
      vec2 delta=(tip.xy-tail.xy)*halfScreen;
      float len=length(delta);
      if(len<.001)return;
      vec2 normal=vec2(-delta.y,delta.x)/len/halfScreen;
      float head=min(.45*len,3.2*size);
      vec3 neck=mix(tip,tail,head/len);
      int k=gl_VertexID%9;
      vec3 vertex;
      float lift;
      if(k<6){
        vertex=k==0||k==1||k==3?tail:neck;
        lift=(k==0||k==3||k==5?-.5:.5)*size;
      }else{
        vertex=k==8?tip:neck;
        lift=k==8?0.:(k==6?-.58:.58)*head;
      }
      gl_Position=vec4(vertex.xy+normal*lift,vertex.z,1.);`}
    }`);
  shader(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    uniform vec3 tint;
    out vec4 result;
    void main(){result=vec4(tint,1.);}`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const names=['phase','size','distanceToTarget','target','basis','f','halfScreen','rowsA','rowsB','tint'];
  const u=Object.fromEntries(names.map(k=>[k,gl.getUniformLocation(program,k)]));
  const uploads=new Map(),layouts=new Map();
  const limit=vector?gl.getParameter(gl.MAX_TEXTURE_SIZE):0;
  function bindVector(index,unit){
    gl.activeTexture(gl.TEXTURE0+unit);
    if(uploads.has(index)){gl.bindTexture(gl.TEXTURE_2D,uploads.get(index));return}
    const tex=gl.createTexture(),data=buffers[index];
    // Keep both ends on one scanline. A partial last line needs at most
    // one spare segment per scanline, even on devices with wide textures.
    const count=data.length/6,height=Math.ceil(count/Math.floor(limit/2)),width=2*Math.ceil(count/height);
    if(height>limit)throw Error('Vector field exceeds texture storage');
    uploads.set(index,tex);gl.bindTexture(gl.TEXTURE_2D,tex);
    for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.NEAREST);
    const pixels=width*height*3===data.length?data:new Float32Array(width*height*3);
    if(pixels!==data)pixels.set(data);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB32F,width,height,0,gl.RGB,gl.FLOAT,pixels);
  }
  function bind(a,b){
    if(vector){
      gl.bindVertexArray(null);
      // Unit zero belongs to textured mesh materials.
      bindVector(a,1);bindVector(b,2);gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(u.rowsA,1);gl.uniform1i(u.rowsB,2);
      return;
    }
    const key=a+'/'+b;
    if(layouts.has(key)){gl.bindVertexArray(layouts.get(key));return}
    const vao=gl.createVertexArray();
    layouts.set(key,vao);gl.bindVertexArray(vao);
    for(const [slot,index] of [[0,a],[2,b]]){
      if(!uploads.has(index)){
        uploads.set(index,gl.createBuffer());
        gl.bindBuffer(gl.ARRAY_BUFFER,uploads.get(index));
        gl.bufferData(gl.ARRAY_BUFFER,buffers[index],gl.STATIC_DRAW);
      }else gl.bindBuffer(gl.ARRAY_BUFFER,uploads.get(index));
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot,3,gl.FLOAT,false,12,0);
    }
  }
  return (c,o,ratio,tint)=>{
    if(o.size<=0)return;
    gl.useProgram(program);
    bind(o.batch,o.batchTo??o.batch);
    gl.uniformMatrix3fv(u.basis,false,c.basis);gl.uniform2fv(u.f,c.f);
    gl.uniform3fv(u.target,c.target);gl.uniform1f(u.distanceToTarget,c.distance);
    gl.uniform2f(u.halfScreen,gl.drawingBufferWidth/2,gl.drawingBufferHeight/2);
    gl.uniform1f(u.phase,o.phase??0);
    gl.uniform3fv(u.tint,tint);gl.uniform1f(u.size,o.size*ratio);
    if(vector)gl.drawArrays(gl.TRIANGLES,0,9*o.count);
    else gl.drawArrays(gl.POINTS,0,o.count);
  };
}

// The CPU samples the same rows before perspective projection. Use the
// existing painter queue for occlusion. A lone, solid-color point cloud
// needs neither sorting nor a temporary record for every point.
function projectGlyphs(ctx,c,o,ratio,buffers,queue,alone){
  if(o.size<=0)return;
  const {width:w,height:h}=ctx.canvas;
  const a=buffers[o.batch],b=buffers[o.batchTo??o.batch],phase=o.phase??0;
  const vector=o.glyph==='vectors',stride=vector?6:3,size=o.size*ratio;
  const m=c.basis,[tx,ty,tz]=c.target,near=c.distance*.005,far=c.distance*100;
  let x,y,depth;
  function project(k){
    const p=a[k]+(b[k]-a[k])*phase-tx;
    const q=a[k+1]+(b[k+1]-a[k+1])*phase-ty;
    const r=a[k+2]+(b[k+2]-a[k+2])*phase-tz;
    depth=c.distance-(m[2]*p+m[5]*q+m[8]*r);
    if(depth<=near||depth>=far)return false;
    x=w*.5*(1+c.f[0]*(m[0]*p+m[3]*q+m[6]*r)/depth);
    y=h*.5*(1-c.f[1]*(m[1]*p+m[4]*q+m[7]*r)/depth);
    return true;
  }
  if(alone)ctx.fillStyle=o.color;
  for(let k=0;k<a.length;k+=stride){
    if(!project(k))continue;
    if(vector){
      const x0=x,y0=y,d=depth;
      if(project(k+3))queue.push([1.5*(d+depth),null,{arrow:true,x0,y0,x,y,depth0:d,depth1:depth,size,color:o.color}]);
    }else if(alone)ctx.fillRect(x-size/2,y-size/2,size,size);
    else if(queue.point)queue.point(3*depth,x,y,size,o.color);
    else queue.push([3*depth,null,{proxy:true,color:o.color,x,y,r:size/2}]);
  }
}

function paintArrow(ctx,{x0,y0,x,y,size,color}){
  const dx=x-x0,dy=y-y0,len=Math.hypot(dx,dy);
  if(len<.001)return;
  const head=Math.min(.45*len,3.2*size),nx=x-dx*head/len,ny=y-dy*head/len;
  const u=-dy*.58*head/len,v=dx*.58*head/len;
  ctx.strokeStyle=color;ctx.lineWidth=size;
  ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(nx,ny);ctx.stroke();
  ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(nx+u,ny+v);
  ctx.lineTo(x,y);ctx.lineTo(nx-u,ny-v);ctx.closePath();ctx.fill();
}

// Interleave clouds with meshes and arrows by depth. Store point coordinates
// directly, so each frame needs neither a tuple nor a proxy object per point.
function pointQueue(){
  let count=0,depth,x,y,size,order,scratch;
  const items=[];
  function reserve(n){
    if(depth?.length>=n)return;
    const capacity=Math.max(n,2*(depth?.length??0));
    function grow(old){
      const next=new Float64Array(capacity);
      if(old)next.set(old);
      return next;
    }
    depth=grow(depth);x=grow(x);y=grow(y);size=grow(size);
    order=new Uint32Array(capacity);scratch=new Uint32Array(capacity);
  }
  // Clipped depths are positive, so their IEEE 754 bits sort like unsigned
  // integers. Stable byte passes retain all 53 significant bits and leave
  // equal depths in insertion order, even across batches and mesh faces.
  const bins=new Uint32Array(256);
  const littleEndian=new Uint8Array(new Uint16Array([1]).buffer)[0]===1;
  function sort(){
    const bytes=new Uint8Array(depth.buffer);
    for(let i=0;i<count;i++)order[i]=i;
    for(let pass=0;pass<8;pass++){
      const offset=littleEndian?pass:7-pass;
      bins.fill(0);
      for(let i=0;i<count;i++)bins[bytes[i*8+offset]]++;
      let cursor=0;
      for(let i=255;i>=0;i--){
        const n=bins[i];bins[i]=cursor;cursor+=n;
      }
      for(let i=0;i<count;i++){
        const index=order[i];
        scratch[bins[bytes[index*8+offset]]++]=index;
      }
      const temp=order;order=scratch;scratch=temp;
    }
  }
  return {
    reset(n){count=0;reserve(n);return this},
    push(item){
      if(count===depth.length)reserve(count+1);
      depth[count]=item[0];items[count++]=item;
    },
    point(d,px,py,s,color){
      if(count===depth.length)reserve(count+1);
      depth[count]=d;x[count]=px;y[count]=py;size[count]=s;items[count++]=color;
    },
    // Draw consecutive points here, yielding other primitives to the mesh painter.
    *paintPoints(ctx){
      sort();
      let last;
      for(let j=0;j<count;j++){
        const i=order[j],item=items[i];
        if(typeof item!=='string'){last=null;yield item;continue}
        if(last!==item)ctx.fillStyle=last=item;
        const s=size[i];
        ctx.fillRect(x[i]-s/2,y[i]-s/2,s,s);
      }
      items.fill(null,0,count);
    }
  };
}
