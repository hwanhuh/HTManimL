// No color filters. Only presentation paints participate. Image pixels, text,
// geometry buffers, user data and the position of the camera stay intact.
function appearanceFor(deck){
  const root=document.documentElement, system=matchMedia('(prefers-color-scheme: dark)');
  const key='htmaniml.theme', isMode=m=>m==='light'||m==='dark';
  const query=new URLSearchParams(location.search).get('theme');
  let saved;
  try{saved=localStorage.getItem(key)}catch{}
  let selected=isMode(query)?query:isMode(saved)?saved:null;
  const systemMode=()=>system.matches?'dark':'light';
  let mode;
  const links=[];
  function bind(o,k){
    const pair=deck.appearance[o[k]?.toLowerCase()];
    if(pair)links.push([o,k,pair]);
  }
  function formula(item){
    if(typeof item==='string')return;
    const [,attrs,children]=item;
    bind(attrs,'fill');bind(attrs,'stroke');
    children.forEach(formula);
  }
  if(deck.appearance){
    for(const k in deck.theme)if(!['font','mono'].includes(k))bind(deck.theme,k);
    for(const scene of deck.scenes)for(const step of scene.steps){
      for(const pose of [step,...(step.beats??[])])for(const node of pose.nodes){
        bind(node,'fill');bind(node,'stroke');
        if(node.type==='view3d')for(const material of node.objects){bind(material,'color');bind(material,'wire')}
      }
    }
    for(const {kind,rows} of deck.bindingTables??[])if(kind==='paint')
      for(let i=0;i<rows.length;i++)bind(rows,i);
    for(const f of deck.formulas)f.parts.forEach(formula);
  }
  function apply(next){
    mode=next;
    for(const [obj,k,pair] of links)obj[k]=pair[mode==='dark'?1:0];
    root.dataset.theme=mode;
    root.style.setProperty('--paper',deck.theme.bg);
  }
  const [r,g,b]=[1,3,5].map(i=>parseInt(deck.theme.bg.slice(i,i+2),16));
  apply(deck.appearance?(selected||systemMode()):(.213*r+.715*g+.072*b>145?'light':'dark'));
  return {
    get mode(){return mode},
    change(next,remember=true){
      if(!deck.appearance||!isMode(next))return false;
      if(remember){
        selected=next;
        try{localStorage.setItem(key,next)}catch{}
        // Keep an explicitly shared theme accurate after toggling.
        const url=new URL(location.href);
        if(url.searchParams.has('theme')){
          url.searchParams.set('theme',next);
          try{history.replaceState(history.state,'',url)}catch{}
        }
      }
      if(mode===next)return false;
      apply(next);return true;
    },
    follow(fn){
      if(deck.appearance)system.addEventListener?.('change',()=>{if(!selected)fn(systemMode(),false)});
    }
  };
}
