(() => {
  'use strict';
  const root=document.documentElement, system=matchMedia('(prefers-color-scheme: dark)');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const key='htmaniml.theme', query=new URLSearchParams(location.search);
  const valid=m=>m==='light'||m==='dark';
  const read=()=>{try{return localStorage.getItem(key)}catch{}};
  let choice=query.get('theme')||read(),refresh=()=>{};
  const theme=()=>valid(choice)?choice:system.matches?'dark':'light';
  const normalEntry=!reduced.matches&&!query.has('start')&&!location.hash&&
    performance.getEntriesByType('navigation')[0]?.type!=='back_forward';
  // This script is deliberately parser-blocking. Gate the very first paint,
  // including Safari's pre-layout SVG paths, before the body is parsed.
  root.setAttribute('data-boot','');
  root.toggleAttribute('data-launch',normalEntry);
  const fontReady=Promise.race([
    Promise.all([530,760,800].map(w=>document.fonts.load(w+' 96px Manrope','HTManimL')))
      .then(faces=>faces.every(list=>list.length>0),()=>false),
    new Promise(resolve=>setTimeout(()=>resolve(false),1800))
  ]);
  let postersReady=false;
  function posters(mode){
    for(const img of document.querySelectorAll('[data-poster]')){
      const file=img.dataset.poster.replace(/-(light|dark)\.png$/,'-'+mode+'.png');
      if(img.getAttribute('src')!==file)img.src=file;
    }
  }
  function loadPosters(){
    if(postersReady)return;
    postersReady=true;posters(theme());
  }
  function showGallery(){
    root.removeAttribute('data-boot');
    root.removeAttribute('data-launch');
    for(const el of document.querySelectorAll('[inert]'))el.inert=false;
    loadPosters();
  }

  function update(){
    const mode=root.dataset.theme=theme();
    const toggle=document.querySelector('.theme');
    if(!toggle)return;
    toggle.title=mode==='dark'?'Light mode':'Dark mode';
    toggle.setAttribute('aria-label',toggle.title);
    for(const link of document.querySelectorAll('[data-talk]')){
      const url=new URL(link.href);
      if(valid(choice))url.searchParams.set('theme',mode);
      else url.searchParams.delete('theme');
      link.href=url.href;
    }
    if(postersReady)posters(mode);
    refresh();
  }
  update();
  document.addEventListener('DOMContentLoaded',async()=>{
    const get=s=>document.querySelector(s);
    // Reserve the full name up front. Move the final L while the four
    // coloured letters enter the space it leaves, without moving the nav.
    const brand=get('.brand'),infix=get('.infix'),last=get('.last');
    let spelling=[];
    function spell(){
      if(reduced.matches||!last.animate||spelling.some(a=>a.playState==='running'))return;
      const w=infix.getBoundingClientRect().width;
      const opt={duration:1950,easing:'linear'};
      spelling=[last.animate([
        {transform:'translateX('+(-w)+'px)',offset:0},
        {transform:'translateX('+(-w)+'px)',offset:.22,easing:'cubic-bezier(.36,0,.17,1)'},
        {transform:'translateX(0)',offset:.79},{transform:'translateX(0)'}
      ],opt),...[...infix.children].map((el,i)=>el.animate([
        {transform:'translateY(.42em)',opacity:0},
        {transform:'translateY(.42em)',opacity:0,offset:.32+i*.094,easing:'cubic-bezier(.28,.08,.18,1)'},
        {transform:'translateY(0)',opacity:1,offset:.63+i*.094},{transform:'translateY(0)',opacity:1}
      ],opt))];
    }
    brand.onpointerenter=()=>{if(spelling.every(a=>a.playState!=='running'))spell()};
    reduced.addEventListener('change',()=>{if(reduced.matches)spelling.forEach(a=>a.cancel())});
    get('.theme').onclick=()=>{
      choice=theme()==='light'?'dark':'light';
      try{localStorage.setItem(key,choice)}catch{}
      if(query.has('theme')){
        const url=new URL(location.href);
        url.searchParams.set('theme',choice);
        try{history.replaceState(null,'',url)}catch{}
      }
      update();
    };
    system.addEventListener('change',update);
    window.addEventListener('pageshow',event=>{
      if(event.persisted&&!query.has('theme')&&valid(read()))choice=read();
      update();
    });
    const link=get('.install-link'),copy=get('.copy-install'),command=get('.copy-command');
    // Only a source checkout has a local skill. Hosted galleries and the
    // standalone Pages branch use the repository selected at build time.
    const local=location.protocol==='file:'&&link.dataset.skill;
    if(local){
      link.href=local+'SKILL.md';
      command.hidden=true;
    }
    link.title=local?'Open the local htmaniml skill':'Open the HTManimL repository';
    const source=local?new URL('.',link.href).href:link.href;
    copy.title='Install the htmaniml skill from '+source+
      ' and use it to create an editable, animated HTML presentation I can open offline.\n\n'+
      'Follow a ray of sunlight through a raindrop to show why a rainbow appears at about 42°.';
    function enableCopy(button,value){
      const label=button.querySelector('[aria-live]'),original=label.textContent;
      let timer,revision=0;
      const reset=()=>{
        revision++;
        clearTimeout(timer);
        button.removeAttribute('data-copied');
        label.textContent=original;
      };
      button.onclick=async()=>{
        const text=typeof value==='function'?value():value;
        const current=revision;
        try{
          await navigator.clipboard.writeText(text);
        }catch{
          if(current!==revision)return;
          const field=document.createElement('textarea');
          field.value=text;field.className='clipboard';
          (button.closest('dialog')||document.body).append(field);field.select();
          let ok=false;
          try{ok=document.execCommand('copy')}catch{}
          field.remove();button.focus({preventScroll:true});
          if(!ok){window.prompt(original,text);return}
        }
        if(current!==revision)return;
        clearTimeout(timer);
        button.setAttribute('data-copied','');
        label.textContent='Copied!';
        timer=setTimeout(reset,2000);
      };
      return reset;
    }
    enableCopy(copy,copy.title);
    if(!local)enableCopy(command,command.querySelector('code').textContent);
    for(const button of document.querySelectorAll('.example-prompt')){
      enableCopy(button,button.querySelector('.request').textContent.trim());
    }
    const promptDialog=get('#prompt'),instruction=get('#prompt-text');
    const ref=get('.prompt-reference'),citation=ref.querySelector('a');
    const resetCopy=enableCopy(get('.copy-prompt'),()=>
      instruction.textContent+(ref.hidden?'':'\n\n'+citation.href));
    for(const btn of document.querySelectorAll('.see-prompt')){
      btn.hidden=false;
      btn.onclick=()=>{
        const {prompt,source,reference}=btn.dataset;
        resetCopy();
        get('#prompt-title').textContent=btn.closest('article').querySelector('h3').textContent;
        instruction.textContent=prompt;
        ref.hidden=!reference;
        if(reference){
          citation.href=reference;
          const label=btn.closest('article').querySelector('.problem-source');
          citation.querySelector('span').textContent=label?.title ||
            (reference.endsWith('.html')?'Original talk':'Source article');
        }else citation.removeAttribute('href');
        get('.prompt-source').href=local?new URL('../../'+source,link.href).href:link.href+'/blob/main/'+source;
        promptDialog.showModal();
        promptDialog.scrollTop=0;
      };
    }
    for(const btn of document.querySelectorAll('[data-show]')){
      btn.onclick=()=>get('#'+btn.dataset.show).showModal();
    }
    for(const d of document.querySelectorAll('dialog'))d.onclick=e=>{
      const r=d.getBoundingClientRect();
      if(e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))d.close();
    };
    const filter=get('select');
    filter.onchange=()=>{
      let count=0;
      for(const card of document.querySelectorAll('article')){
        card.hidden=!!filter.value&&filter.value!==card.dataset.category;
        if(!card.hidden)count++;
      }
      get('sup').textContent=count;
    };
    filter.onchange();
    // Start layout once. A late or failed face must not replace the type
    // midway through its hand-off from SVG outlines to particles.
    if(!await fontReady)root.setAttribute('data-system-font','');
    if(reduced.matches||window.scrollY>0)root.removeAttribute('data-launch');
    if(!root.hasAttribute('data-launch'))loadPosters();
    try{
      update();
      refresh=construction(get('.construction'),get('.spin'),get('.playhead'));
    }catch(error){
      showGallery();
      console.error(error);
    }finally{
      root.removeAttribute('data-boot');
    }
    const requested=document.getElementById(location.hash.slice(1));
    if(requested?.classList.contains('see-prompt')){
      requested.scrollIntoView({block:'center'});
      requested.focus({preventScroll:true});
      requested.click();
    }
  });

  // The stage never changes parents. Its ordinary layout box is the landing
  // point, even if the viewport rotates during the flight.
  function opening(stage,skip){
    const curtain=document.querySelector('.curtain'),exit=document.querySelector('.skip-intro');
    const cues=[
      ['.identity',5450,6350],['header',5670,6500],['.scene-caption',5900,6650],
      ['.install',5970,6820],['figcaption',6150,6880],
      ['#examples',6430,7300],['footer',6430,7300]
    ].map(([selector,from,to])=>[document.querySelector(selector),from,to]);
    let cx,cy,zoom,zoomBell;
    const abort=new AbortController(),options={signal:abort.signal};
    const step=(time,a,b)=>motionEase((time-a)/(b-a));
    function fit(){
      const box=stage.parentElement.getBoundingClientRect();
      const w=root.clientWidth,h=window.innerHeight;
      cx=w/2-box.left-box.width/2;
      cy=h/2-box.top-box.height/2;
      const height=h*.81/box.height;
      zoom=Math.min(2.45,height,w*(w<=700 ? .92 : .72)/box.width);
      zoomBell=Math.min(2.6,height,w*(w<=700 ? 1.28 : .85)/box.width);
    }
    function finish(){
      abort.abort();
      loadPosters();
      for(const [el] of cues){el.inert=false;el.style.removeProperty('--enter')}
      stage.inert=false;
      stage.style.removeProperty('transform');
      curtain.style.removeProperty('opacity');
      exit.style.removeProperty('opacity');
      root.removeAttribute('data-launch');
    }
    function sample(t){
      if(t>=7300){finish();return false}
      if(t>=3950)loadPosters();
      const flight=1-step(t,4890,6540);
      const scale=1+(zoom+(zoomBell-zoom)*step(t,3030,4990)-1)*flight;
      stage.style.transform='translate('+cx*flight+'px,'+cy*flight+'px) scale('+scale+')';
      curtain.style.opacity=1-step(t,5010,6450);
      exit.style.opacity=1-step(t,4800,5530);
      exit.hidden=t>=5530;
      for(const [el,a,b] of cues){
        const amount=step(t,a,b);
        el.style.setProperty('--enter',amount);
        el.inert=amount<.45;
      }
      return true;
    }
    // An early interaction with a control that is fading in must also
    // release the scroll lock, even when the first action is Pause.
    window.addEventListener('pointerdown',e=>{
      if(e.target.closest('header,.install,figcaption,#examples'))skip();
    },options);
    stage.inert=true;
    exit.hidden=false;
    fit();
    // The backdrop sits behind the page. A click anywhere, including the
    // skip button, still dismisses the opening without a hit-test overlay.
    window.addEventListener('click',skip,options);
    window.addEventListener('keydown',e=>{
      if(['Escape',' ','Enter','ArrowRight','ArrowDown'].includes(e.key)&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&
         (e.target===document.body||e.target===exit)){
        e.preventDefault();skip();
      }
    },options);
    window.addEventListener('wheel',e=>{if(Math.abs(e.deltaY)>3)skip()}, {passive:true,...options});
    window.addEventListener('touchmove',skip,{passive:true,...options});
    window.addEventListener('resize',fit,options);
    window.addEventListener('pagehide',skip,options);
    return {sample,fit,finish};
  }


  // Pure evaluators keep reverse, seek, dropped frames and replay equivalent.
function motionEase(t,ease){
  if(t<=0||t>=1)return t<=0?0:1;
  if(Array.isArray(ease)){
    const cubic=(u,a,b)=>3*(1-u)*u*((1-u)*a+u*b)+u*u*u;
    let lo=0,hi=1;
    for(let j=0;j<22;j++){
      const u=(lo+hi)/2;
      if(cubic(u,ease[0],ease[2])<t)lo=u;else hi=u;
    }
    return cubic((lo+hi)/2,ease[1],ease[3]);
  }
  if(ease==='linear')return t;
  if(ease==='in')return t*t*(2-t);
  if(ease==='out')return t*(1+t-t*t);
  if(ease==='cubic')return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
  return t*t*t*(10+t*(-15+6*t));
}
function trackAt(keys,ms){
  // Converting a playback fraction to milliseconds can round slightly
  // past a cue. Keep a scheduled zero exactly zero in the term inspector.
  const tolerance=Number.EPSILON*Math.max(1,keys.at(-1)[0])*4;
  if(ms<=keys[0][0]+tolerance)return keys[0][1];
  for(let i=1;i<keys.length;i++){
    const [end,b,ease]=keys[i], [start,a]=keys[i-1];
    if(Math.abs(ms-end)<=tolerance)return b;
    if(ms<end)return a+(b-a)*motionEase((ms-start)/(end-start),ease);
  }
  return keys.at(-1)[1];
}
function clocksFor(timeline,id){
  if(!timeline)return null;
  const rows=timeline.tracks.filter(r=>r.id===id);
  if(!rows.length)return null;
  const common=new Map(),parts=new Map();
  for(const {channel,object,term,keys} of rows){
    const part=object??term;
    if(part==null)common.set(channel,keys);
    else{
      if(!parts.has(part))parts.set(part,new Map());
      parts.get(part).set(channel,keys);
    }
  }
  return (channel,t,fallback,part)=>{
    const keys=parts.get(part)?.get(channel)??common.get(channel);
    return keys?trackAt(keys,t*timeline.duration):fallback;
  };
}

  // The presentation and gallery share this deterministic 3D scene.
// Coordinates are in the original 1120-unit orthographic camera.
function splatField(add){
  const {cos,sin,PI,exp,round,sqrt,abs,pow,max,min,floor,ceil}=Math;
  const N=1120,T=2*PI;
  let seed=3054;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const rand=()=>2*rnd()-1, norm=()=>rand()+rand()+rand();
  const mix=(a,b,t)=>a.map((x,i)=>x*(1-t)+b[i]*t);
  const ice=[185,247,249], sky=[35,182,221], deep=[17,58,140], purple=[119,81,220],
    gold=[255,181,95], red=[250,72,73], white=[255,248,226], reef=[254,111,74];
  function transform([x,y,z]){
    const b=.31, c=.38, v=y*cos(b)+z*sin(b);
    return [665+x*cos(c)-v*sin(c),388+x*sin(c)+v*cos(c),z*cos(b)-y*sin(b)];
  }
  function emit(pos,col,alpha,r,s=r,dir=0){
    let [x,y,z]=transform(pos);
    const angle=dir+.38, c=cos(angle),b=sin(angle);
    if(x<6||y<6||x>N-6||y>N-6)return;
    add(x,y,z,col,alpha,r,s,c,b);
  }
  function stream(pos,steps,sty){
    for(let i=0;i<steps;i++){
      const t=i/steps,a=pos(t),b=pos(t+.0001),angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
      sty(t,a,angle);
    }
  }
  const cap=(u,t)=>{
    const k=sin(u*PI/2), scallops=cos(16*t+.65*sin(t*4));
    const r=(291+5*sin(5*t)+6*cos(8*t)+6*scallops)*k;
    return [r*cos(t),-240*cos(u*PI/2)+7*scallops*k**8+5*sin(t*3),r*sin(t)];
  };
  // The bell is thin, with an irregular stippled surface and sixteen ribs.
  for(let i=0;i<21000;i++){
    const t=rnd()*T,u=pow(rnd(),.68),p=cap(u,t);
    const k=sin(u*PI/2),f=k*sin(t)*cos(.31)-cos(u*PI/2)*sin(.31);
    const stripe=(.5+.5*cos(16*t+.65*sin(t*4)))**6;
    let rgb=mix(deep,sky,.42+.38*cos(t*2+u*4)+.2*stripe);
    rgb=mix(rgb,purple,.4*(1-cos(t+u))*.5);
    rgb=mix(rgb,ice,min(1,.82*exp(-abs(f)*9)+.23*stripe+.27*pow(1-u,3)));
    const s=2+rnd()*7;
    emit(p,rgb,.055+.1*rnd(),s*1.6,s,t+PI/2);
    if(rnd()<.22)emit(p,mix(rgb,ice,.68),.23+rnd()*.45,rnd()*1.6+.55);
  }
  for(let i=0;i<16;i++)for(let j=-1;j<2;j++){
    const t=i*T/16+.018*j-.03*sin(i*T/4);
    stream(u=>cap(u,t+.08*sin(u*4+t)),195,(u,p,d)=>{
      emit(p,mix(ice,sky,u),.16,3.4,1.1,d);
      if(rnd()<.22)emit(p,ice,.65,.7+1.3*rnd());
    });
  }
  // A bright double rim, with luminous dots on its scalloped edge.
  for(let j=0;j<8;j++)stream(u=>cap(1-.004*j+.011*sin(u*T*32+j*.18),u*T),1350,(u,p,d)=>{
    const v=.5+.5*sin(u*T*8+j*.25);
    emit(p,j<3?mix(reef,gold,v):mix(purple,sky,v),.26,3.7,1.9,d);
    if(rnd()<.12)emit(p,white,.83,1.1+rnd()*2);
  });
  // The warm central stomach and four petal-like structures.
  for(let i=0;i<4800;i++){
    const a=T*rnd(),u=rnd(),r=(43+116*(.5+.5*cos(4*a))**.7)*sqrt(u);
    emit([r*cos(a),-76*(1-u)-8+norm()*10,r*sin(a)],mix(red,gold,rnd()),.18,5+rnd()*7,3+rnd()*5,a);
  }
  // Voluminous ruffled arms spiral under the bell.
  for(let j=0;j<9;j++){
    const a=j*T/9, length=340+195*rnd(), phase=T*rnd(), rr=30+rnd()*95;
    const arm=t=>[rr*cos(a+2.6*t)+44*sin(7*t+phase)*t-86*t*t,length*t-18,
      rr*sin(a+2.6*t)+39*cos(6*t+phase)];
    for(let i=0;i<1800;i++){
      const t=rnd(),s=rnd(),p=arm(t),d=25*t+phase+2.5*sin(15*t+phase);
      const width=(1.25-t)*s*(26+17*cos(59*t+phase));
      p[0]+=width*cos(d)+norm()*3;p[2]+=width*sin(d)+norm()*3;p[1]+=width*sin(d*3)*.53;
      let col=mix(j%3?reef:purple,j%3?white:ice,s**2.3);
      emit(p,col,.12+rnd()*.22,(4+rnd()*5)*(1.15-.8*t),1+rnd()*2,d);
      if(rnd()<.08)emit(p,white,.64,.9+rnd()*1.4);
    }
  }
  // Long stinging filaments. The final arch sweeps with the current.
  for(let j=0;j<76;j++){
    const a=T*rnd(),phase=rnd()*T,length=170+500*rnd(),r=220+66*rnd();
    const col=j%4===0?gold:j%3===0?ice:j%2?sky:reef;
    const arm=t=>[r*cos(a)*(1-t*.47)+35*sin(t*10+phase)*t+100*sin(t*4.35+phase)*t-95*t*t,
      length*t-9+10*sin(t*10+phase),r*sin(a)*(1-t*.46)+48*cos(t*7+phase)];
    stream(arm,235,(u,p,d)=>{
      const s=(.3+rnd()*.93)*(1.3-u*.83);
      emit(p,col,.42,2.7,s,d);
      if(rnd()<.027)emit(p,white,.68,s*1.65);
    });
  }
  for(let j=0;j<750;j++){
    const t=T*rnd(), r=325+185*rnd();
    const p=[r*cos(t),110+r*sin(t),rand()*270], s=1+3*rnd()**4;
    emit(p,j%4?sky:reef,.16+rnd()*.45,s);
  }
}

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
    const cue=cues.find(([,b])=>time<=b)??[total,total+1,0,0];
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

})();
