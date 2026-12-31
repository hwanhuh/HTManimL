// A canvas that has owned a WebGL context cannot switch to 2D. Keep that
// canvas in place for pointer capture, keyboard focus and context restoration.
// Only a failed layer needs a temporary, non-interactive drawing surface.
function heroSurface(canvas,options,gpu,software){
  let gl,backup,paint;
  function fallback(){
    if(backup)return;
    if(gl){
      backup=document.createElement('canvas');
      backup.setAttribute('aria-hidden','true');
      backup.style.pointerEvents='none';
      canvas.after(backup);
      canvas.style.opacity=0;
    }
    paint=software(backup||canvas);
    canvas.dataset.renderer='canvas2d';
  }
  function initialize(){
    try{
      gl=canvas.getContext('webgl2',options);
      if(!gl||gl.isContextLost())return fallback();
      paint=gpu(gl);
      backup?.remove();backup=null;
      canvas.dataset.renderer='webgl2';
    }catch(error){
      console.warn('Gallery renderer unavailable. Using Canvas 2D.',error);
      fallback();
    }
  }
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    fallback();refresh();
  });
  canvas.addEventListener('webglcontextrestored',()=>{initialize();refresh()});
  initialize();
  return {
    get accelerated(){return !!gl&&!backup},
    show(opacity){
      if(backup){
        if(backup.width!==canvas.width)backup.width=canvas.width;
        if(backup.height!==canvas.height)backup.height=canvas.height;
      }
      (backup||canvas).style.opacity=opacity;
    },
    draw(...args){paint(...args)}
  };
}

// Each particle has three homes: the typeset word, a 3D Gaussian in the
// example's original camera and a point on the actual torus. The whole
// sequence is a function of the playhead, including the return to HTML.
function openingCloud(canvas){
  const {sin,cos,PI,min,max}=Math,tau=2*PI;
  const ease=a=>{a=min(1,max(0,a));return a*a*(3-2*a)};
  const mix=(a,b,t)=>a+(b-a)*t;
  const points=[], buckets=1024;
  const frac=n=>n-Math.floor(n);
  const random=i=>frac(sin(i*31.423+24.653)*45731.711);
  // The same artist seed drives both renderers. Keep the sort linear
  // through an orbit by binning the depth of the moving splats.
  splatField((x,y,z,col,a,r,s,c,b)=>{
    const i=points.length,seed=random(i),p=random(i+92484),q=random(i+188000);
    const angle=PI*2*p,theta=q*tau,radius=1.08+.465*cos(theta);
    const tint=(.5+.5*sin(theta))*(.78+.22*sin(angle));
    points.push({x:x-560,y:y-552,z,r,s,c,b,a,R:col[0],G:col[1],B:col[2],seed,p,q,
      // Normalize the source cloud to the example's orthographic view.
      turnX:radius*sin(angle),turnY:radius*cos(angle),turnZ:.465*sin(theta),tint,
      // Stagger the sweep from the bell toward the ends of the tentacles.
      order:Math.max(0,Math.min(1,.4*seed+.6*y/1120)),
      left:0,right:0,row:0,letter:0,slip:0,dx:0,dy:0,rad:0,fade:0});
  });
  // Read the actual face once. Tracking and centering are measured separately
  // for HTML and HTManimL so the L can travel without stretching its outline.
  // Keep the lettering sharp until it breaks up. The outlines and
  // particles share a baseline, individual advances and the same clock.
  const ns='http://www.w3.org/2000/svg';
  const lettering=document.createElementNS(ns,'svg');
  lettering.setAttribute('class','intro-type');
  lettering.setAttribute('aria-hidden','true');
  canvas.after(lettering);
  const glyphs=Array.from('HTManimL',(char,i)=>{
    const el=document.createElementNS(ns,'text');
    el.textContent=char;
    el.setAttribute('fill',i>=3&&i<7?'var(--accent)':'var(--ink)');
    lettering.append(el);
    return el;
  });
  let letters,full,short;
  function typeset(){
    const tmp=document.createElement('canvas');
    tmp.width=340;tmp.height=320;
    const ctx=tmp.getContext('2d',{willReadFrequently:true});
    ctx.font='800 240px '+getComputedStyle(root).getPropertyValue('--face');
    const chars=Array.from('HTManimL',char=>{
      ctx.clearRect(0,0,340,320);
      ctx.fillText(char,20,247);
      const pixels=ctx.getImageData(0,0,340,320).data,mask=[];
      for(let i=3;i<pixels.length;i+=4)if(pixels[i]>128)mask.push(i>>2);
      return {mask,advance:ctx.measureText(char).width-5};
    });
    function line(indices,w){
      let pen=0;
      for(const index of indices){chars[index][w]=pen;pen+=chars[index].advance}
      return pen+5;
    }
    letters=chars;
    full=line([0,1,2,3,4,5,6,7],'start');short=line([0,1,2,7],'compact');
    const bins=chars.reduce((n,c)=>n+c.mask.length,0);
    for(let i=0;i<points.length;i++){
      const d=points[i];
      let cursor=random(i+300001)*bins,k=0;
      while(k<7&&cursor>=chars[k].mask.length)cursor-=chars[k++].mask.length;
      const letter=chars[k],pixel=letter.mask[Math.floor(cursor)]||0;
      const x=pixel%340-20,y=Math.floor(pixel/340)-161;
      d.row=y/full;
      d.left=letter.compact==null?0:(letter.compact+x-short/2)/full;
      d.right=(letter.start+x-full/2)/full;
      d.letter=k;
      const distance=Math.pow(max(0,(d.seed-.983)/.017),1.4);
      d.slip=distance;
      d.dx=distance*(d.p-.5)*.51;
      d.dy=distance*(d.q-.5)*.57;
      d.rad=(1.08+random(i+221133)*1.65)*(1+distance*.18);
      d.fade=distance?.28+.69*d.p:1;
    }
  }
  // Interleaved point data in CSS pixels. Both renderers use the same
  // camera, sorting, trajectories and opacity. Only the brushes differ.
  const stride=10,vertices=new Float32Array(stride*points.length);
  const order=new Uint32Array(points.length),next=new Int32Array(points.length),first=new Int32Array(buckets);
  function webgl(gl){
    const program=gl.createProgram();
    for(const [type,source] of [
      [gl.VERTEX_SHADER,`#version 300 es
        layout(location=0) in vec2 pos;
        layout(location=1) in vec4 ellipse;
        layout(location=2) in vec4 rgba;
        uniform vec3 size;
        out vec4 color,axes;
        void main(){
          gl_Position=vec4(2.*pos.x/size.x,-2.*pos.y/size.y,0.,1.);
          float extent=max(1.15,max(ellipse.x,ellipse.y)*5.5);
          gl_PointSize=extent*size.z;
          axes=vec4(extent/ellipse.xy,ellipse.zw);
          color=rgba;
        }`],
      [gl.FRAGMENT_SHADER,`#version 300 es
        precision highp float;
        in vec4 color,axes;
        out vec4 ink;
        void main(){
          vec2 d=gl_PointCoord-.5;
          vec2 q=vec2(dot(d,axes.zw),dot(d,vec2(-axes.w,axes.z)))*axes.xy;
          float a=color.a*exp(-.5*dot(q,q));
          ink=vec4(color.rgb*a,a);
        }`]
    ]){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,vertices.byteLength,gl.DYNAMIC_DRAW);
    for(const [i,n,offset] of [[0,2,0],[1,4,2],[2,4,6]]){
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i,n,gl.FLOAT,false,4*stride,4*offset);
    }
    const size=gl.getUniformLocation(program,'size');
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,order.byteLength,gl.DYNAMIC_DRAW);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    return (w,h,n)=>{
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform3f(size,w,h,canvas.width/w);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,vertices,0,n*stride);
      gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER,0,order,0,n);
      gl.drawElements(gl.POINTS,n,gl.UNSIGNED_INT,0);
    };
  }
  function software(canvas){
    // Composite straight into one image buffer. Issuing thousands of
    // individual ellipse draws can stall a browser without WebGL.
    const ctx=canvas.getContext('2d');
    const falloff=Float32Array.from({length:1025},(_,i)=>Math.exp(-i/256));
    let pixels;
    return (w,h,n)=>{
      const width=canvas.width,height=canvas.height,ratio=width/w;
      if(!pixels||pixels.width!==width||pixels.height!==height)pixels=ctx.createImageData(width,height);
      const data=pixels.data;
      data.fill(0);
      for(let i=0;i<n;i++){
        const k=order[i]*stride;
        const x=vertices[k]*ratio+width/2-.5,y=vertices[k+1]*ratio+height/2-.5;
        const rx=vertices[k+2]*ratio,ry=vertices[k+3]*ratio,c=vertices[k+4],s=vertices[k+5];
        const red=vertices[k+6]*255,green=vertices[k+7]*255,blue=vertices[k+8]*255;
        const r=2.8*max(rx,ry),right=min(width-1,x+r),bottom=min(height-1,y+r);
        const left=max(0,Math.ceil(x-r)),top=max(0,Math.ceil(y-r));
        for(let row=top;row<=bottom;row++)for(let col=left;col<=right;col++){
          const u=((col-x)*c+(row-y)*s)/rx,v=((row-y)*c-(col-x)*s)/ry;
          const dist=128*(u*u+v*v);
          if(dist>=1024)continue;
          const a=vertices[k+9]*falloff[dist|0];
          const j=(row*width+col)*4,alpha=255*a+data[j+3]*(1-a),weight=255*a/alpha;
          data[j]+=(red-data[j])*weight;
          data[j+1]+=(green-data[j+1])*weight;
          data[j+2]+=(blue-data[j+2])*weight;
          data[j+3]=alpha;
        }
      }
      ctx.putImageData(pixels,0,0);
    };
  }

  // Preserve a seek's final frame. In WebKit the compositor can otherwise
  // hold the previous particle frame until another draw is submitted.
  const surface=heroSurface(canvas,{alpha:true,premultipliedAlpha:true,
    antialias:false,preserveDrawingBuffer:true},webgl,software);
  typeset();
  function draw(t,w,h,rotation,projectTorus,endOnName=false){
    const gl=surface.accelerated;
    const dark=root.hasAttribute('data-launch')||theme()==='dark',returning=t>=35000;
    // The looping gallery returns to HTML. A finite film can instead land
    // on the fully opened lettering, with the same particle destinations.
    const intro=returning?(endOnName?2100:0):t,open=motionEase((intro-285)/1390);
    const elapsed=t*.001,swim=sin(elapsed*2.05),life=ease((t-3480)/1850);
    const bell=Math.min(w/1030,h/1025);
    const angle=.63*sin((elapsed-5.4)*1.31),tilt=.18*sin((elapsed-5.4)*1.54);
    const m=rotation(angle,tilt),cx=105,cy=-116;
    const logo=Math.min(w*.945,h*1.55);
    const size=Math.max(.55,logo/550),spacing=mix(1.39,1,open);
    const shift=sin(tau*t/38000);
    // Keep a dense wordmark, then let all 90,476 splats into the picture.
    const step=gl&&t>=2510?1:4;
    const present=[],loose=[];
    const showType=t<3800||t>36900;
    lettering.style.visibility=showType?'visible':'hidden';
    if(showType)lettering.setAttribute('viewBox',[-w/2,-h/2,w,h].join(' '));
    for(let i=0;i<8;i++){
      const extra=i>=3&&i<7;
      const a=present[i]=extra?motionEase((intro-965-(i-3)*119)/565):1;
      const f=loose[i]=returning?1-motionEase((t-37000)/950):motionEase((t-2170-i*130)/700);
      if(!showType)continue;
      const x=extra?letters[i].start-full/2+(1-open)*full*.27:mix(letters[i].compact-short/2,letters[i].start-full/2,open);
      const y=86+(1-a)*.105*full/spacing;
      glyphs[i].setAttribute('transform','scale('+logo*spacing/full+') translate('+x+' '+y+')');
      glyphs[i].setAttribute('opacity',a*(1-f));
    }
    first.fill(-1);
    let n=0;
    for(let i=0;i<points.length;i+=step){
      const p=points[i],k=p.letter,extra=k>2&&k<7;
      const appear=present[k];
      const jelly=returning?0:ease((t-2510-k*130-p.order*520)/1320);
      const ring=returning?1-ease((t-35800-p.order*590)/1580):ease((t-9080-p.order*870)/1700);
      const text=(1-jelly)*(1-ring);
      if(text===1&&(!appear||i%4!==0&&gl||!p.slip&&!loose[k]))continue;
      let x=0,y=0,z=0,red=0,green=0,blue=0,rx=0,ry=0,c=1,b=0,alpha=0;
      if(text>0){
        const drift=shift*p.slip*.098;
        const letterX=extra?p.right+(1-open)*.27:mix(p.left,p.right,open);
        x=logo*(letterX*spacing+p.dx+drift*(p.q-.5));
        y=logo*(p.row*spacing+p.dy+(1-appear)*.105+drift*(p.p-.5));
        const color=k>=3&&k<=6;
        const u=p.row+.15+.45*(letterX+.5);
        const sparkle=p.slip*.89;
        red=mix(color?(dark?85:8):dark?234-65*u:27,255,sparkle);
        green=mix(color?(dark?215:120)+25*p.q:dark?240:41+35*u,138,sparkle);
        blue=mix(color?(dark?178:94)+30*p.p:dark?242:50+92*u,81,sparkle);
        alpha=appear*p.fade*(gl&&i%4!==0?0:p.slip?1:loose[k]);
        rx=ry=size*p.rad*.58*spacing;
      }
      if(jelly>0&&ring<1){
        const tail=ease((p.y+112)/580);
        const wave=tail*life,breath=1+.037*swim*(1-tail)*life;
        const X=(p.x-cx)*breath+wave*(48*sin(p.y*.010-2.1*elapsed)+35*swim);
        const Y=(p.y-cy)*(1-.025*swim*life)+life*(15*cos(elapsed*2.05)+wave*12);
        const Z=p.z*breath+wave*24*cos(p.y*.01-2*elapsed);
        const tx=m[0]*X+m[3]*Y+m[6]*Z+cx,ty=m[1]*X+m[4]*Y+m[7]*Z+cy;
        z=m[2]*X+m[5]*Y+m[8]*Z;
        const arc=4*jelly*(1-jelly),wind=54+99*p.seed;
        x=mix(x,tx*bell,jelly)+arc*(p.q-.5)*wind*size;
        y=mix(y,ty*bell,jelly)+arc*(p.p-.5)*wind*size;
        red=mix(red,p.R,jelly);green=mix(green,p.G,jelly);blue=mix(blue,p.B,jelly);
        const radius=bell*(gl?1:1.15);
        rx=mix(rx,max(.52,p.r*radius),jelly);ry=mix(ry,max(.48,p.s*radius),jelly);
        c=p.c;b=p.b;
        const edge=min(1,max(0,min(w/2-Math.abs(x),h/2-Math.abs(y))/(28*size)));
        alpha=mix(alpha,min(1,p.a*(gl?1:2.8))*edge,jelly);
      }
      if(ring>0){
        const end=projectTorus(p.turnX,p.turnY,p.turnZ);
        const arc=4*ring*(1-ring);
        x=mix(x,end[0],ring)+arc*(p.seed-.5)*124*size;
        y=mix(y,end[1],ring)+arc*(p.p-.5)*124*size;
        z=mix(z,end[2],ring);
        const a=p.tint;
        red=mix(red,7+111*a,ring);green=mix(green,78+142*a,ring);blue=mix(blue,68+117*a,ring);
        rx=mix(rx,1.40*size,ring);ry=mix(ry,1.40*size,ring);
        alpha=mix(alpha,gl?.24:.77,ring);
      }
      if(alpha<.003)continue;
      const j=n*stride;
      vertices[j]=x;vertices[j+1]=y;vertices[j+2]=rx;vertices[j+3]=ry;vertices[j+4]=c;
      vertices[j+5]=b;vertices[j+6]=red/255;vertices[j+7]=green/255;vertices[j+8]=blue/255;
      vertices[j+9]=alpha;
      const bin=Math.min(buckets-1,Math.max(0,Math.floor(512+z)));
      next[n]=first[bin];first[bin]=n++;
    }
    let cursor=0;
    for(const head of first)for(let i=head;i!==-1;i=next[i])order[cursor++]=i;
    surface.draw(w,h,n);
  }
  return {surface,draw};
}
