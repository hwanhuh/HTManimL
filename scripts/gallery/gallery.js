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


  // @motion-runtime
  // @cloud
  // @construction
})();
