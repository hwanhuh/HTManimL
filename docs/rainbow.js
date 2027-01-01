const requested=new URLSearchParams(location.search).get('theme');
const theme=['dark','light'].includes(requested)?requested:
  matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';
document.documentElement.dataset.theme=theme;
document.addEventListener('DOMContentLoaded',()=>{
  const frame=document.querySelector('iframe'),slide=new URL(frame.dataset.slide,location.href);
  slide.searchParams.set('theme',theme);
  for(const link of document.querySelectorAll('a[href*="rainbow.html"]')){
    const url=new URL(link.href);
    url.searchParams.set('theme',theme);link.href=url.href;
  }
  // The native player also works when file URLs have opaque origins.
  if(location.protocol!=='file:')frame.addEventListener('load',async()=>{
    const player=frame.contentWindow;
    await player.motionDeckReady;
    const deck=player.motionDeck;
    if(!deck)return;
    const play=document.querySelector('#play'),scrub=document.querySelector('#scrub');
    const labels=[...document.querySelectorAll('.chapters button')];
    const last=labels.length-1,scene=deck.sceneIndex;
    const output=document.querySelector('output');
    const position=()=>deck.stepIndex===0?0:deck.stepIndex-1+deck.progress;
    let watching=0;
    function paint(){
      const at=position(),i=Math.round(at);
      scrub.value=Math.round(at*1000);
      output.textContent=labels[i].textContent;
      scrub.setAttribute('aria-valuetext',output.textContent);
      for(const [j,button] of labels.entries())button.setAttribute('aria-current',String(i===j));
      play.textContent=watching?'Pause':at===last?'Replay':'Play';
    }
    function stop(){
      cancelAnimationFrame(watching);watching=0;
      if(deck.running)deck.pause();
    }
    function seek(at){
      stop();
      const step=Math.ceil(at),t=step?at-step+1:1;
      if(deck.stepIndex===step)deck.seek(t);
      else deck.go(scene,step,t);
      paint();
    }
    function tick(){
      if(!deck.running){
        if(deck.progress===1&&deck.stepIndex<last){
          deck.go(scene,deck.stepIndex+1,0);
          deck.replay();
        }else{watching=0;paint();return}
      }
      watching=requestAnimationFrame(tick);paint();
    }
    play.onclick=()=>{
      if(watching){stop();paint();return}
      if(position()===last)seek(0);
      if(deck.progress<1)deck.resume();
      tick();
    };
    for(const [i,button] of labels.entries())button.onclick=()=>seek(i);
    scrub.oninput=()=>seek(Number(scrub.value)/1000);
    document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();paint()}});
    frame.tabIndex=-1;
    frame.classList.add('embedded');
    player.document.getElementById('navigation').style.display='none';
    player.dispatchEvent(new Event('resize'));
    document.querySelector('#native').hidden=true;
    for(const row of document.querySelectorAll('.controls div'))row.hidden=false;
    paint();
  },{once:true});
  frame.src=slide.href;
});
