// One continuous surface. The circle has radius r. Its centre travels along
// a path of length 2πR. Bending the path changes its curvature, not its length.
function construction(stage,button,slider){
  const canvas=stage.querySelector('canvas'),overlay=stage.querySelector('.construction-lines');
  const subtitle=stage.closest('figure').querySelector('.scene-caption');
  const {sin,cos,PI}=Math,TAU=2*PI,R=1.08,r=.465,total=Number(slider.max);
  const between=(a,b,t)=>a+(b-a)*t;
  const ease=(time,start,end)=>motionEase((time-start)/(end-start));
  const poseNames=['Torus','Circle','Tube','Torus','Two radii','Paired strips balance',
    'Unrolling the tube','Area equals 4 π squared R r','Torus','Gaussian splatting','Torus surface area'];
  // The product heading stays in place. Only this caption belongs to the
  // playhead. Each phrase has a plain lead-in and an accented ending.
  const scenes=[
    [['HTML'],['meets','animation.']],
    [['Start','with'],['a','circle.']],
    [['Sweep','the','circle'],['into','a','tube.']],
    [['Bend','the','tube'],['into','a','torus.']],
    [['A','torus.'],['Two','radii.']],
    [['Outside','shrinks.'],['Inside','grows.']],
    [['Unroll'],['the','tube.']],
    [['Same','area.'],['Now','flat.']],
    [['A','torus'],['in','motion.']],
    [['90,476','splats.'],['One','jellyfish.']],
    [['What’s','the','area'],['of','a','torus?']]
  ];
  const headings=[[-7550,-6030,0,9],[-2630,-1200,9,10],[1180,2500,10,1],[3940,5360,1,2],[7300,8770,2,3],
                  [10550,11700,3,4],[12050,13250,4,5],[14850,16000,5,6],
                  [17200,18420,6,7],[20300,21700,7,8],[23200,24800,8,0]];
  // The short film goes straight from the particle ring to the area proof.
  const promoHeadings=[[-2630,-1200,9,10],[12050,13250,10,5],[14850,16000,5,6],
                       [17200,18420,6,7],[23200,24800,7,0]];
  const stem=w=>w.replace(/[.?]$/,'');
  const layer=document.createElement('span');
  layer.className='words';
  subtitle.append(layer);
  const glyphs=new Map(),layouts=[];
  const span=(s,parent)=>{
    const el=document.createElement('span');
    el.textContent=s;parent.append(el);return el;
  };
  function measure(){
    const ruler=span('',subtitle);ruler.className='ruler';
    const rows=scenes.map(parts=>{
      const row=span('',ruler);row.className='row';
      const words=[];
      parts.forEach((part,accent)=>part.forEach(word=>{
        if(words.length)row.append(' ');
        const key=stem(word);
        if(!glyphs.has(key)){
          const el=span(stem(word),layer);
          span('',el);
          glyphs.set(key,el);
        }
        words.push({key,accent,punctuation:word.slice(stem(word).length),el:span(word,row)});
      }));
      return {row,words};
    });
    const width=subtitle.clientWidth;
    layouts.length=0;
    for(const {row,words} of rows){
      const box=row.getBoundingClientRect(),layout=new Map();
      const k=Math.min(1,width/Math.max(1,box.width));
      const left=(width-box.width*k)/2;
      for(const {key,el,accent,punctuation} of words){
        layout.set(key,{x:left+(el.getBoundingClientRect().left-box.left)*k,k,accent,punctuation});
      }
      layouts.push(layout);
    }
    ruler.remove();
  }
  function caption(time,cues){
    const cue=cues.find(([a,b])=>time<=b)??[total,total+1,0,0];
    const [start,end,i,j]=cue,t=ease(time,start,end);
    const stagger=[0,4,5,7,9,10].includes(i);
    for(const [key,el] of glyphs){
      const a=layouts[i].get(key),b=layouts[j].get(key);
      if(!a&&!b){el.hidden=true;continue}
      // Keep one phrase readable as the other arrives.
      const u=stagger?ease(time,start+(a||b).accent*320,end-320+(a||b).accent*320):t;
      const move=a&&b;
      const age=move?1:a?1-u:u;
      const opacity=move?1:Math.max(0,age*1.8-.8)**1.5;
      if(!opacity){el.hidden=true;continue}
      const from=a||b,to=b||a;
      const x=between(from.x,to.x,t);
      const y=move?-Math.min(9,Math.abs(to.x-from.x)*.1)*sin(PI*t):0;
      el.hidden=false;
      el.style.transform='translate3d('+x+'px,'+(y+(a?-1:1)*(1-opacity)*6)+'px,0) scale('+between(from.k,to.k,t)+')';
      el.style.opacity=opacity;
      const color=between(from.accent,to.accent,t);
      el.style.color=color===1?'var(--accent)':color===0?'var(--ink)':
        'color-mix(in srgb, var(--accent) '+color*100+'%, var(--ink))';
      const mark=el.firstElementChild;
      const punctuation=t<.5?from.punctuation:to.punctuation;
      if(mark.textContent!==punctuation)mark.textContent=punctuation;
      mark.style.opacity=from.punctuation===to.punctuation?1:Math.abs(1-2*t);
    }
    return t<.5?i:j;
  }

  // The same clock drives the type, camera, profile and construction lines.
  // One short band remains when the sweep retracts, keeping the profile
  // legible while the camera turns from the ring to its cross section.
  const lens=[
    // time, yaw, pitch, roll, projection scale
    [0,-.29,-.83,.22,.339],
    [1250,-.10,-.85,.39,.327],
    [1920,-.46,-.63,.37,.292],
    [2570,-.91,-.32,.22,.432],
    [3380,-1.22,-.14,.04,.754],
    [4090,-1.26,-.11,.01,.754],
    [4960,-1.10,-.09,.09,.541],
    [5620,-.88,-.105,.21,.279],
    [6550,-.73,-.12,.28,.195],
    [7480,-.67,-.10,.29,.193],
    [8510,-.48,-.38,.27,.184],
    [9100,-.36,-.55,.24,.205],
    [9620,-.36,-.70,.07,.267],
    [10950,-.48,-.87,-.28,.347],
    [11850,-.38,-.81,-.04,.333],
    [13000,-.03,-.06,.02,.218],
    [13500,0,0,0,.215],
    [14200,.22,-.32,.1,.18],
    [14900,.29,-.22,.1,.136],
    [15500,.14,-.11,.04,.137],
    [16400,.20,-.49,.12,.131],
    [17400,0,0,0,.14],
    [18500,0,0,0,.14],
    [20100,0,0,0,.146],
    [21100,-.44,-.30,.25,.148],
    [21800,-.36,-.58,.15,.17],
    [22350,-.25,-.7,-.07,.226],
    [23200,-.36,-.84,.13,.335],
    [24000,-.29,-.83,.22,.339]
  ];
  function camera(time){
    let i=1;
    while(i<lens.length-1&&time>lens[i][0])i++;
    const a=lens[i-1],b=lens[i],u=(time-a[0])/(b[0]-a[0]);
    // Interpolate keyframe velocities as well as positions. Limit the slopes
    // at extrema so stops, including the first and last, cannot overshoot.
    function tangent(j,k){
      const prev=lens[j-1],now=lens[j],next=lens[j+1];
      if(!prev||!next)return 0;
      const left=(now[k]-prev[k])/(now[0]-prev[0]);
      const right=(next[k]-now[k])/(next[0]-now[0]);
      return left*right>0?2*left*right/(left+right):0;
    }
    return [1,2,3,4].map(k=>between(a[k],b[k],u*u*(3-2*u))+
      u*(1-u)*(b[0]-a[0])*((1-u)*tangent(i-1,k)-u*tangent(i,k)));
  }
  const rotation=(yaw,pitch,roll)=>{
    const m=[];
    for(const [a,b,c] of [[1,0,0],[0,1,0],[0,0,1]]){
      const x=a*cos(yaw)+c*sin(yaw),z=c*cos(yaw)-a*sin(yaw);
      const y=b*cos(pitch)-z*sin(pitch);
      m.push(x*cos(roll)-y*sin(roll),x*sin(roll)+y*cos(roll),b*sin(pitch)+z*cos(pitch));
    }
    return m;
  };
  function geometry(time){
    const close=ease(time,1270,3260),grow=ease(time,4290,6500);
    const bend=1-ease(time,3150,3660)+ease(time,7610,10850)
      -ease(time,13400,15600)+ease(time,21050,23300);
    const rollup=1-ease(time,15450,17500)+ease(time,20150,21350);
    const pair=ease(time,11900,12700)-ease(time,15450,16500);
    const lift=trackAt([[0,0],[11500,0],[13000,.115],[15000,.115],[16100,0],
      [17500,.04],[18500,.10],[20150,.10],[21200,0]],time);
    const sweep=1-.978*(close-grow);
    const [az,el,roll,k]=camera(time),m=rotation(az+yaw,el+pitch,roll);
    const arc=PI*sweep*bend,shift=bend>.0001?R/bend*(1-cos(arc))/2:0;
    const zoom=Math.min(width,height*1.32)*k/1.32;
    const focus=trackAt([[0,0],[4540,0],[5800,-.096],[7380,-.078],[8800,-.02],[9880,0]],time);
    const dx=focus*Math.min(width,height*1.32);
    const g={bend,sweep,arc,shift,m,zoom,dx,dy:-lift*height,rollup,pair};
    // The directed camera has a fixed scale at every cue. If the viewer
    // turns a long tube upright, leave enough room for both open ends.
    if(yaw||pitch){
      let fit=1;
      for(let i=-16;i<=16;i++)for(let j=0;j<=16;j++){
        const [x,y]=project(g,point(g,i/16,TAU*(j/16-.25)));
        const u=x-width/2-dx,v=y-height/2-g.dy;
        fit=Math.min(fit,(width/2-9-Math.sign(u)*dx)/Math.max(.1,Math.abs(u)),
          (height/2-12-Math.sign(v)*g.dy)/Math.max(.1,Math.abs(v)));
      }
      g.zoom*=fit;
    }
    return g;
  }
  function project({m,zoom,dx,dy},[a,b,c]){
    const f=zoom/(1-.083*(m[2]*a+m[5]*b+m[8]*c));
    return [width/2+dx+f*(m[0]*a+m[3]*b+m[6]*c),height/2+dy-f*(m[1]*a+m[4]*b+m[7]*c)];
  }
  function point(g,t,v,radius=r){
    // Cut the profile along its back seam and reduce its curvature to zero.
    // Its arc length stays 2πr, including at the flat limit.
    const w=v-PI/2,k=g.rollup,angle=g.arc*t;
    const dy=k<.0001?-radius*w:-radius*sin(k*w)/k;
    const z=k<.0001?0:radius*(cos(k*w)-.5*(1+cos(k*PI)))/k;
    const q=g.bend>.0001?R/g.bend:0;
    return [q?(q+dy)*sin(angle):PI*R*g.sweep*t,g.shift+dy*cos(angle)+q*(cos(angle)-1),z];
  }

  function gpu(gl){
    const program=gl.createProgram();
    for(const [kind,src] of [[gl.VERTEX_SHADER,`#version 300 es
      in vec2 param;
      uniform mat3 rot;
      uniform vec2 scale;
      uniform vec2 pan;
      uniform float rollup;
      uniform vec4 surface;
      out vec3 normal,world;
      out vec2 st;
      out float cavity;
      const float PI=3.14159265,R=${R},r=${r};
      void main(){
        float b=surface.x,s=surface.y;
        float t=2.*param.x-1.,u=t*surface.z,w=2.*PI*(param.y-.5),v=w*rollup;
        vec3 outward=vec3(sin(u),cos(u),0.);
        vec3 axis=vec3(PI*R*s*t,0.,0.);
        if(b>.0001)axis=vec3(R/b*sin(u),R/b*(cos(u)-1.)+surface.w,0.);
        vec3 n=-sin(v)*outward+vec3(0.,0.,cos(v));
        vec3 profile=-w*outward;
        if(rollup>.0001)profile=(n-vec3(0.,0.,.5*(1.+cos(rollup*PI))))/rollup;
        vec3 p=rot*(axis+profile*r);
        gl_Position=vec4(scale*p.xy,-p.z*.17,1.-p.z*.083);
        gl_Position.xy+=pan*gl_Position.w;
        normal=rot*n;
        world=p;
        cavity=b*max(0.,sin(v));
        st=param;
      }`],[gl.FRAGMENT_SHADER,`#version 300 es
      precision highp float;
      in vec3 normal,world;
      in vec2 st;
      in float cavity;
      uniform vec4 surface;
      uniform float dark,pair;
      out vec4 col;
      void main(){
        vec3 eye=normalize(vec3(0.,0.,1.)-.083*world);
        vec3 N=normalize(normal);
        float inside=step(dot(N,eye),0.);
        N=mix(N,-N,inside);
        vec3 light=normalize(vec3(-.39,.84,.49));
        float key=dot(N,light);
        float edge=pow(1.-max(0.,dot(eye,N)),3.);
        vec3 deep=vec3(.012,.15,.17),mid=vec3(.024,.59,.475),high=vec3(.64,.962,.81);
        vec3 paint=mix(deep,mid,smoothstep(-.86,.54,key));
        paint=mix(paint,high,smoothstep(.22,1.,key));
        paint+=vec3(.21,.24,.19)*pow(max(0.,dot(N,normalize(eye+light))),23.);
        paint*=1.-.32*cavity-.03*cavity*cavity;
        paint=mix(paint,paint*.44+vec3(0.,.055,.069),inside);
        paint+=vec3(.12,.24,.25)*edge+dark*.042;
        vec2 uv=vec2((st.x-.5)*surface.y*52.,st.y*20.);
        vec2 fw=max(vec2(.00001),fwidth(uv));
        vec2 dist=abs(fract(uv-.5)-.5)/fw;
        vec2 line=(1.-smoothstep(vec2(.06),vec2(1.22),dist))*(1.-smoothstep(vec2(.25),vec2(.95),fw));
        paint=mix(paint,vec3(.012,.139,.145),max(line.x,line.y)*.64);
        float seam=min(st.x,1.-st.x)*surface.y;
        float thickness=mix(.009,.003,smoothstep(.0,.18,surface.y));
        float smoothness=max(.00002,fwidth(st.x)*surface.y);
        float band=1.-smoothstep(thickness-.5*smoothness,thickness+.5*smoothness,seam);
        vec3 amber=mix(vec3(.78,.26,.055),vec3(1.,.79,.39),smoothstep(-.68,.9,key));
        float delta=abs(abs(st.y-.5)-.25);
        float paired=1.-smoothstep(.045,.059+fwidth(st.y),delta);
        vec3 strip=st.y<.5?vec3(1.,.65,.17):vec3(.19,.76,1.);
        paint=mix(paint,strip,paired*pair);
        paint=mix(paint,amber,band);
        col=vec4(paint,1.);
      }`]]){
      const shader=gl.createShader(kind);
      gl.shaderSource(shader,src);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const U=208,V=80,points=[],indices=[];
    for(let i=0;i<=U;i++)for(let j=0;j<=V;j++){
      points.push(i/U,j/V);
      if(i<U&&j<V){
        const a=i*(V+1)+j,b=a+V+1;
        indices.push(a,b,a+1,a+1,b,b+1);
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(points),gl.STATIC_DRAW);
    const input=gl.getAttribLocation(program,'param');
    gl.enableVertexAttribArray(input);
    gl.vertexAttribPointer(input,2,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
    gl.enable(gl.DEPTH_TEST);
    const loc=name=>gl.getUniformLocation(program,name);
    const rollup=loc('rollup'),pair=loc('pair');
    const pan=loc('pan'),m=loc('rot'),scale=loc('scale'),surface=loc('surface'),dark=loc('dark');
    return g=>{
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(dark,theme()==='dark'?1:0);
      gl.uniform2f(pan,2*g.dx/width,-2*g.dy/height);
      gl.uniform1f(rollup,g.rollup);gl.uniform1f(pair,g.pair);
      gl.uniform2f(scale,2*g.zoom/width,2*g.zoom/height);
      gl.uniformMatrix3fv(m,false,g.m);
      gl.uniform4f(surface,g.bend,g.sweep,g.arc,g.shift);
      gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
    };
  }

  function software(canvas){
    const ctx=canvas.getContext('2d');
    return g=>{
      ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
      ctx.clearRect(0,0,width,height);
      const faces=[],U=Math.max(2,Math.round(52*g.sweep)),V=40;
      let prev;
      for(let i=0;i<=U;i++){
        const row=[];
        for(let j=0;j<=V;j++){
          const pos=point(g,2*i/U-1,TAU*(j/V-.25)),m=g.m;
          row.push([...project(g,pos),pos[0]*m[2]+pos[1]*m[5]+pos[2]*m[8]]);
          if(i&&j){
            const q=[prev[j-1],prev[j],row[j],row[j-1]];
            const u=(2*(i-.5)/U-1)*g.arc,v=((j-.5)/V-.5)*TAU*g.rollup+PI/2;
            const a=sin(u)*cos(v),b=cos(u)*cos(v),c=sin(v);
            const x=a*m[0]+b*m[3]+c*m[6],y=a*m[1]+b*m[4]+c*m[7],z=a*m[2]+b*m[5]+c*m[8];
            const light=(z>0?.54:.23)+(z>0?1:-.47)*(-.14*x+.32*y+.19*z);
            const colour='hsl(164 57% '+Math.max(11,light*85)+'%)';
            const strip=Math.abs(Math.abs((j-.5)/V-.5)-.25)<.033?(j<V/2?'#ffa72f':'#30c0ff'):null;
            faces.push({q,colour,strip,edge:i===1?0:i===U?2:-1,depth:q.reduce((s,p)=>s+p[2],0)});
          }
        }
        prev=row;
      }
      faces.sort((a,b)=>a.depth-b.depth);
      for(const {q,colour,strip,edge} of faces){
        ctx.beginPath();
        for(const [x,y] of q)ctx.lineTo(x,y);
        ctx.closePath();
        ctx.fillStyle=colour;ctx.fill();
        if(strip&&g.pair){ctx.globalAlpha=g.pair;ctx.fillStyle=strip;ctx.fill();ctx.globalAlpha=1}
        ctx.strokeStyle='#105e50bb';ctx.lineWidth=.7;ctx.stroke();
        if(edge>=0){
          ctx.beginPath();
          ctx.moveTo(...q[edge].slice(0,2));ctx.lineTo(...q[edge+1].slice(0,2));
          ctx.lineWidth=2.3;ctx.strokeStyle='#ef9943';ctx.stroke();
        }
      }
    };
  }
  const small=overlay.querySelector('.small'),large=overlay.querySelector('.large');
  const length=overlay.querySelector('.length'),guide=overlay.querySelector('.guide');
  const byClass=name=>overlay.querySelector('.'+name);
  const pair=byClass('pair'),outer=byClass('outside'),inner=byClass('inside');
  const termNodes=[length,byClass('times'),byClass('side'),byClass('equals'),byClass('result')];
  function surfaceArea(g,time,size){
    // At offset d opposite strip lengths are 2π(R ± bd). Their sum stays
    // 4πR for every d as the axis straightens (bend b from 1 to 0).
    const line=(el,pts)=>el.setAttribute('d','M'+pts.map(x=>x.join(',')).join('L'));
    const glyph=(el,x,y,k,opacity)=>{
      el.style.display=opacity>.001?'':'none';
      if(opacity<=.001)return;
      el.style.opacity=opacity;
      el.querySelector('.math').setAttribute('transform','translate('+x+' '+y+') scale('+k+')');
    };
    const show=ease(time,12000,12700)-ease(time,15100,15700);
    pair.style.display=show>.001?'':'none';
    if(show>.001){
      pair.style.opacity=show;
      const separate=1-ease(time,14600,15550);
      const labels=1-ease(time,13500,14000);
      const span=Math.min(width*.315,height*.428),cx=width/2;
      for(const sign of [1,-1]){
        const half=span*(1+sign*g.bend*r/R);
        const y=height*(.856-sign*separate*.080);
        const label=byClass(sign===1?'longer':'shorter');
        const k=.025*size,bar=sign===1?outer:inner;
        const gap=labels*(k*Number(label.querySelector('.math').dataset.width)/2+9*size);
        bar.setAttribute('d','M'+(cx-half)+','+y+'H'+(cx-gap)+'M'+(cx+gap)+','+y+'H'+(cx+half));
        glyph(label,cx,y,k,labels);
      }
    }
    if(time<14950||time>21200)return;
    const travel=ease(time,17550,18800),simplify=ease(time,18550,19350);
    const fade=1-ease(time,20500,21100);
    // Start revealing the result once it fits even in a narrow player.
    const scales=[ease(time,15250,16000),travel,ease(time,16600,17450),
                  ease(time,18600,19250),ease(time,18970,19480)];
    // Dimension lines are projected from the actual cuts, including when
    // the visitor rotates the sheet by hand. Their labels become the factors.
    const ll=project(g,point(g,-1,1.5*PI)),lr=project(g,point(g,1,1.5*PI));
    const ur=project(g,point(g,1,-.5*PI));
    const a=project(g,point(g,-1,0,0)),b=project(g,point(g,1,0,0));
    const edge=(p,q)=>p.map((v,i)=>between(v,q[i],ease(time,16000,17300)));
    const endpoints=[[edge([a[0],a[1]+r*g.zoom],ll),edge([b[0],b[1]+r*g.zoom],lr)],[lr,ur]];
    const anchors=[];
    endpoints.forEach(([a,b],i)=>{
      const vec=[b[0]-a[0],b[1]-a[1]],norm=Math.hypot(...vec)||1;
      const move=(p,d)=>[p[0]-vec[1]*d*size/norm,p[1]+vec[0]*d*size/norm];
      const path=termNodes[2*i].querySelector('path');
      const delta=15;
      const A=move(a,delta),B=move(b,delta);
      line(path,[move(A,-5),move(A,5),A,B,move(B,-5),move(B,5)]);
      path.style.opacity=1-travel;
      anchors.push(move([(a[0]+b[0])/2,(a[1]+b[1])/2],delta+(i?31:20)));
    });
    // The product first settles in the centre. Then make room for its value.
    const k=Math.min(.043,width/11500,height/7800);
    const widths=termNodes.map(el=>Number(el.querySelector('.math').dataset.width)*k);
    const gap=420*k;
    let x=(width-(widths[0]+widths[1]+widths[2]+2*gap)
           -(widths[3]+widths[4]+2*gap)*simplify)/2;
    const y=height*.827;
    termNodes.forEach((el,i)=>{
      const cx=x+widths[i]/2;
      x+=widths[i]+gap;
      const start=i===0?anchors[0]:i===2?anchors[1]:[cx,y];
      const lift=sin(travel*PI)*size*(i===0?18:-10);
      glyph(el,between(start[0],cx,travel),between(start[1],y,travel)+lift,
        between(size*.026,k,travel),scales[i]*fade);
    });
  }
  function annotate(g,time){
    const size=Math.min(1.1,Math.max(.70,width/570)),unit=size*.026;
    function mark(group,opacity,path,location){
      group.style.display=opacity<.001?'none':'';
      group.style.opacity=opacity;
      if(opacity<.001)return;
      group.querySelector('path').setAttribute('d','M'+path.map(x=>x.join(',')).join('L'));
      group.querySelector('circle')?.setAttribute('transform','translate('+path[0].join(' ')+')');
      group.querySelector('.math').setAttribute('transform','translate('+location.join(' ')+') scale('+unit+')');
    }
    const draw=p=>project(g,p);
    const axis=t=>draw(point(g,t,0,0));
    const torus=1-ease(time,1270,1870)+ease(time,10300,11450)-ease(time,11950,12600)+ease(time,22600,23600);
    const disc=ease(time,2760,3300)-ease(time,4300,5400);
    const pipe=ease(time,6060,6670)-ease(time,7490,8140);
    const centre=axis(1),rim=draw(point(g,1,between(.68,-.86,torus)));
    const mid=(a,b,x=.5)=>a.map((v,i)=>between(v,b[i],x));
    const offset=(p,x,y)=>[p[0]+size*x,p[1]+size*y];
    const outward=(a,b,extra)=>{
      const d=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
      return mid(a,b,1+extra*size/d);
    };
    const tip=outward(centre,rim,12);
    mark(small,Math.max(torus,disc,pipe),[centre,tip],outward(centre,rim,29));
    const origin=draw([0,0,0]),along=axis(.35);
    mark(large,torus,[origin,along],offset(mid(origin,along,.30),-9,-11));
    guide.style.display=disc>0?'':'none';
    guide.style.opacity=disc;
    if(disc>0){
      const p=axis(0),d=32*size;
      guide.setAttribute('d','M'+(p[0]-d)+','+p[1]+'h'+2*d+'M'+p[0]+','+(p[1]-d)+'v'+2*d);
    }
    const a=axis(-1),b=axis(1),dy=1.13*r*g.zoom+16*size;
    const A=[a[0],a[1]+dy],B=[b[0],b[1]+dy];
    mark(length,pipe,[offset(A,0,-6),offset(A,0,6),A,B,offset(B,0,-6),offset(B,0,6)],
      offset(mid(A,B),0,18));
    length.querySelector('path').style.opacity=1;
    if(time<14950||time>21200){
      for(const el of termNodes.slice(1))el.style.display='none';
    }
    surfaceArea(g,time,size);
  }
  // Keep the stage interactive without spending frames below the fold.
  const clouds=stage.querySelector('.splat-field'),chapters=[...document.querySelectorAll('[data-chapter]')];
  const starts={intro:0,splats:6000,torus:12000};
  const initial=query.get('start');
  let width=0,height=0,frame=0,last=0,pitch=0,yaw=0;
  let elapsed=Object.hasOwn(starts,initial)?starts[initial]:reduced.matches?starts.splats:0;
  let previousSection;
  let launch=root.hasAttribute('data-launch')?opening(stage,skipIntro):null;
  const scatter=openingCloud(clouds);
  let playing=!reduced.matches,visible=true,drag=null;
  const surface=heroSurface(canvas,{antialias:true,alpha:true,premultipliedAlpha:false},gpu,software);
  function skipIntro(){
    if(!launch)return;
    const focused=document.activeElement?.classList.contains('skip-intro');
    launch.finish();launch=null;
    elapsed=Math.max(elapsed,starts.splats);
    last=0;draw();schedule();
    if(focused)document.querySelector('.copy-install').focus({preventScroll:true});
  }
  function draw(){
    if(!width||!height)return;
    if(launch&&!launch.sample(elapsed))launch=null;
    const time=elapsed-starts.torus;
    // At the cut, project both the particles and the lit surface through
    // the same camera. This skips the construction without a pose jump.
    const promo=stage.hasAttribute('data-promo');
    const stamp=Math.max(promo?10950:0,Math.min(24000,time));
    const g=geometry(stamp);
    const shell=ease(elapsed,11050,12000)-ease(elapsed,35350,36000);
    const dust=1-ease(elapsed,11420,12000)+ease(elapsed,35000,35700);
    surface.show(shell);overlay.style.opacity=shell;
    scatter.surface.show(dust);
    if(shell>0){surface.draw(g);annotate(g,stamp)}
    // Until the first annotate call these paths are in unscaled TeX units.
    overlay.toggleAttribute('data-drawn',shell>0);
    if(dust>0){
      // The particle ring and the lit surface use the same projection.
      const fixed=g.m;
      const atSurface=(x,y,z)=>{
        const h=fixed[2]*x+fixed[5]*y+fixed[8]*z,scale=g.zoom/(1-.083*h);
        return [scale*(fixed[0]*x+fixed[3]*y+fixed[6]*z),
               -scale*(fixed[1]*x+fixed[4]*y+fixed[7]*z),h*225];
      };
      scatter.draw(elapsed,width,height,(a,b)=>rotation(a+yaw,b+pitch,0),atSurface,promo);
    }
    const i=caption(time,promo?promoHeadings:headings),section=elapsed<3800||elapsed>36700?'intro':elapsed<10450?'splats':'torus';
    if(section!==previousSection){
      previousSection=section;
      for(const tab of chapters)tab.setAttribute('aria-pressed',String(tab.dataset.chapter===section));
      stage.toggleAttribute('data-intro',section==='intro');
      canvas.title=section==='intro'?'HTML → HTManimL':'Drag to rotate · Double-click to reset';
    }
    const label=section==='intro'?'HTML to HTManimL':section==='splats'?'Gaussian splatting':poseNames[i];
    slider.value=elapsed;
    slider.style.setProperty('--played',elapsed/total*100+'%');
    slider.setAttribute('aria-valuetext',label+', '+(elapsed/1000).toFixed(1)+' seconds');
  }
  function tick(now){
    frame=0;
    if(!last||now-last>=(surface.accelerated&&scatter.surface.accelerated?1000/61:1000/28)){
      if(last)elapsed=(elapsed+Math.min(90,now-last))%total;
      last=now;draw();
    }
    schedule();
  }
  function schedule(){
    if((launch||visible)&&playing&&!document.hidden&&!drag&&!document.querySelector('dialog[open]')){
      if(!frame)frame=requestAnimationFrame(tick);
    }else{cancelAnimationFrame(frame);frame=last=0}
  }
  function run(on){
    playing=on;
    button.toggleAttribute('data-paused',!on);
    button.title=on?'Pause animation':'Play animation';
    button.setAttribute('aria-label',button.title);
    schedule();
  }
  function resize(){
    width=stage.clientWidth;height=stage.clientHeight;
    const ratio=Math.min(2,devicePixelRatio||1);
    canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
    // Limit the fallback renderer to a single sample per screen pixel.
    const res=scatter.surface.accelerated?ratio:1;
    clouds.width=Math.round(width*res);clouds.height=Math.round(height*res);
    overlay.setAttribute('viewBox','0 0 '+width+' '+height);
    measure();launch?.fit();draw();
  }
  function seek(value){
    skipIntro();run(false);elapsed=Number(value);draw();
  }
  for(const tab of chapters)tab.onclick=()=>{
    skipIntro();elapsed=starts[tab.dataset.chapter];
    if(reduced.matches&&tab.dataset.chapter==='intro')elapsed=2100;
    last=0;pitch=yaw=0;
    draw();run(!reduced.matches);
  };
  slider.oninput=()=>seek(slider.value);
  slider.onpointerdown=()=>{skipIntro();run(false)};
  slider.onkeydown=e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();seek(Math.min(total,Math.max(0,elapsed+(e.key==='ArrowLeft'?-250:250))));
    }
  };
  canvas.onpointerdown=e=>{
    if(previousSection==='intro'||!e.isPrimary||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,pitch,yaw};schedule();
  };
  canvas.onpointermove=e=>{
    if(!drag||!e.isPrimary)return;
    yaw=drag.yaw+(e.clientX-drag.x)*.009;pitch=drag.pitch+(e.clientY-drag.y)*.009;draw();
  };
  canvas.onlostpointercapture=()=>{drag=null;schedule()};
  canvas.ondblclick=()=>{pitch=yaw=0;draw()};
  canvas.onkeydown=e=>{
    const actions={ArrowRight:()=>yaw+=.16,ArrowLeft:()=>yaw-=.16,ArrowUp:()=>pitch-=.16,ArrowDown:()=>pitch+=.16,
      Home:canvas.ondblclick,' ':()=>run(!playing)};
    if(Object.hasOwn(actions,e.key)){e.preventDefault();actions[e.key]();draw()}
  };
  button.onclick=()=>{skipIntro();run(!playing)};
  reduced.addEventListener('change',()=>{if(reduced.matches)skipIntro();run(!reduced.matches)});
  document.addEventListener('visibilitychange',schedule);
  for(const dialog of document.querySelectorAll('dialog'))dialog.addEventListener('close',schedule);
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;schedule()}).observe(stage);
  resize();run(playing);return draw;
}
