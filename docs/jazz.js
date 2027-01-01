const requested=new URLSearchParams(location.search).get('theme');
const theme=['dark','light'].includes(requested)?requested:
  matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';
document.documentElement.dataset.theme=theme;
document.addEventListener('DOMContentLoaded',()=>{
  const frame=document.querySelector('iframe');
  const slide=new URL(frame.dataset.slide,location.href);
  slide.searchParams.set('theme',theme);
  for(const link of document.querySelectorAll('a[href*="jazz-modes.html"]'))link.href=slide.href;

  // Keep the native player on file URLs, where frames can have opaque origins.
  // On the web, keep the controls inside the frame so a tap unlocks its audio.
  if(location.protocol!=='file:')frame.addEventListener('load',async()=>{
    const player=frame.contentWindow,doc=frame.contentDocument;
    if(!doc)return;
    await player.motionDeckReady;
    const bar=doc.getElementById('listening-bar');
    if(!bar)return;
    const select=doc.getElementById('listening-choice');
    const replay=doc.getElementById('listening-replay');
    const style=doc.createElement('style');
    style.textContent=`
      #navigation,#orientationTip,#listening-bar :is(select,label,#listening-replay,#listening-status){display:none!important}
      #viewport{pointer-events:none}
      #listening-bar{height:60px;box-sizing:border-box;padding:4px 5px 10px;gap:8px}
      #listening-bar button{font-size:clamp(12px,2vw,14px);min-height:40px;background:var(--ui-panel);border-color:var(--ui-rule)}
      #listening-bar button[aria-pressed=true]{color:var(--ui-accent);background:var(--ui-active);border-color:transparent}
      #listening-bar button svg{width:16px}
      #listening-mute span{display:none}
      @media(max-width:360px){#listening-bar{gap:4px}#listening-bar button{padding:4px 6px;gap:4px}}
    `;
    doc.head.append(style);
    doc.getElementById('viewport').inert=true;
    player.addEventListener('keydown',event=>{
      if(!['Enter',' ','Tab'].includes(event.key)||!bar.contains(event.target))event.stopPropagation();
    },true);
    for(const {value,label} of select.options){
      if(value==='upper')continue;
      const button=doc.createElement('button');
      const icon=replay.querySelector('svg').cloneNode(true);
      button.append(icon,label);
      button.dataset.voice=value;
      bar.insertBefore(button,select);
      const sync=()=>{
        const active=bar.dataset.playing==='true'&&select.value===value;
        button.setAttribute('aria-pressed',String(active));
        icon.querySelector('path').setAttribute('d',active?'M5 5h14v14H5z':'M5 4l14 8-14 8z');
      };
      button.onclick=()=>{
        if(select.value===value)replay.click();
        else{
          select.value=value;
          select.dispatchEvent(new player.Event('change'));
        }
      };
      new MutationObserver(sync).observe(bar,{attributes:true,attributeFilter:['data-playing']});
      sync();
    }
    bar.prepend(bar.querySelector('[data-voice="color"]'));
    document.querySelector('.illustration').classList.add('embedded');
    player.dispatchEvent(new Event('resize'));
  },{once:true});
  frame.src=slide.href;
});
