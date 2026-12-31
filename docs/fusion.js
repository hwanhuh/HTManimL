const requested=new URLSearchParams(location.search).get('theme');
const theme=['dark','light'].includes(requested)?requested:
  matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';
document.documentElement.dataset.theme=theme;
document.addEventListener('DOMContentLoaded',()=>{
  const frame=document.querySelector('iframe'),button=document.querySelector('.controls button');
  const slide=new URL(frame.dataset.slide,location.href);
  slide.searchParams.set('theme',theme);
  for(const link of document.querySelectorAll('a[href*="fusion-story.html"]'))link.href=slide.href;
  // Local files can have separate opaque origins. Keep the native controls
  // on file: so the figure works without any cross-frame access.
  if(location.protocol==='file:'){
    document.querySelector('.controls span').textContent='Advance one step to fuse the kernels.';
  }else{
    frame.addEventListener('load',async()=>{
      const player=frame.contentWindow;
      await player.motionDeckReady;
      const deck=player.motionDeck;
      if(!deck)return;
      frame.tabIndex=-1;
      frame.classList.add('embedded');
      frame.contentDocument.getElementById('navigation').style.display='none';
      player.dispatchEvent(new Event('resize'));
      button.hidden=false;
      button.onclick=()=>{
        if(deck.sceneIndex===2){
          deck.go(1,3);
          button.textContent='Fuse the kernels →';
        }else{
          deck.next();
          button.textContent='Show three kernels';
        }
      };
    },{once:true});
  }
  frame.src=slide.href;
});
