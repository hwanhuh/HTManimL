// Manual benchmark. Compare like-for-like builds with the same Chromium and
// display settings. Frame cadence is refresh-limited. Script and layout time
// often reveal savings even when both versions meet the display deadline.
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';

const cases=[
  ['fractions',1,2],['bf16-triton',2,3],['flash-attention',3,3],
  ['kernel-fusion',5,2],['flow-matching',6,3],['fourier-drawing',5,2],
  ['spatial',2,2],['dolly',1,5],['gwn',6,2]
];
const folders=process.argv.slice(2);
if(!folders.length)folders.push('examples');
const viewport={width:1280,height:820};
const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader']});
const rounded=n=>+n.toFixed(3);
function stats(samples){
  const ordered=[...samples].sort((a,b)=>a-b);
  const percentile=p=>rounded(ordered[Math.ceil(ordered.length*p)-1]);
  return {median:percentile(.5),p95:percentile(.95)};
}
async function measure(folder,[name,scene,step]){
  const p=await browser.newPage({viewport,colorScheme:'dark',reducedMotion:'no-preference'});
  const errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  try{
    const cdp=await p.context().newCDPSession(p);
    await cdp.send('Performance.enable');
    async function metrics(){
      return Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
    }
    const url=pathToFileURL(resolve(folder,name+'.html'));
    url.search='lang=en&theme=dark';
    await p.goto(url.href);
    const backend=await p.evaluate(async([i,j])=>{
      await window.motionDeckReady;
      await document.fonts.ready;
      const d=window.motionDeck;
      d.go(i,j,.12);
      if(d.sceneIndex!==i||d.stepIndex!==j||d.progress!==.12)throw Error('Missing animated step');
      for(let k=0;k<8;k++)d.seek((k+1)/10);
      d.seek(0);
      await new Promise(requestAnimationFrame);
      return [...document.querySelectorAll('#stage canvas')].map(c=>c.dataset.renderer);
    },[scene-1,step-1]);
    // Exercise the real player clock. The observer does not force layout or
    // read back the canvas while measuring visible playback.
    const before=await metrics();
    const intervals=await p.evaluate(async()=>{
      const d=window.motionDeck,intervals=[];
      d.replay();
      let start,last,prev=-1;
      do{
        const now=await new Promise(requestAnimationFrame);
        start??=now;
        if(d.progress!==prev){
          if(last!==undefined)intervals.push(now-last);
          last=now;prev=d.progress;
        }
        if(now-start>=1400)break;
      }while(d.running);
      d.pause();
      return intervals;
    });
    const after=await metrics();
    if(intervals.length<2)throw Error('Too few playback samples for '+name);
    const frames=intervals.length+1;
    const cost=key=>(after[key]-before[key])*1000/frames;
    // A separate seek pass includes navigation UI and a synchronous geometry
    // read per sample. GPU completion is measured by benchmark-3d.mjs.
    const seeks=await p.evaluate(()=>{
      const stage=document.getElementById('stage'),values=[];
      for(let i=0;i<60;i++){
        const t=(i+.5)/60,begin=performance.now();
        window.motionDeck.seek(t);
        stage.getBoundingClientRect();
        values.push(performance.now()-begin);
      }
      return values;
    });
    if(errors.length)throw Error(name+' / '+errors.join(', '));
    const script=cost('ScriptDuration'),layout=cost('LayoutDuration')+cost('RecalcStyleDuration');
    return {name,scene,step,folder,backend,frames,intervalMs:stats(intervals),scriptMs:rounded(script),
      layoutMs:rounded(layout),taskMs:rounded(cost('TaskDuration')),seekMs:stats(seeks)};
  }finally{await p.close()}
}
try{
  console.log(JSON.stringify({browser:browser.version(),viewport,platform:process.platform,arch:process.arch}));
  for(const [index,entry] of cases.entries()){
    // Alternate which build runs first to limit order bias.
    for(const folder of index%2?folders.toReversed():folders)
      console.log(JSON.stringify(await measure(folder,entry)));
  }
}finally{await browser.close()}
