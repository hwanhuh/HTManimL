// Manual workload, never a timing threshold for CI. Each sample includes
// synchronous pixel readback and waits for the next animation frame.
import {chromium} from 'playwright';
import {normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {points3d,vectors3d,view3d} from '../skills/htmaniml/scripts/lib/space.mjs';

const samples=40,warmup=8;
const held=process.argv.includes('--held');
const renderScale=process.argv.includes('--scale')?Number(process.argv[process.argv.indexOf('--scale')+1]):undefined;
function grid(cols,rows,shift){
  return Array.from({length:cols*rows},(_,i)=>{
    const x=7*(i%cols/cols-.5),y=4*(Math.floor(i/cols)/rows-.5);
    return [x+shift*Math.sin(y*2)*.25,y,.5*Math.cos(x+y+shift)];
  });
}
function pose(progress,kind){
  // Move the panel across the stage while the model and lens stay fixed.
  const t=held?0:progress,x=held?80+160*progress:160;
  const from=grid(50,40,t),to=from.map(([x,y,z])=>[x+.1*Math.cos(y+t),y+.1*Math.sin(x+t),z]);
  const objects=[
    kind!=='points'&&vectors3d('wind',from,to,{width:1.6}),
    kind!=='vectors'&&points3d('dust',grid(250,200,t),{size:2,color:'$accent2'})
  ];
  return {duration:2500,ease:'linear',nodes:[view3d('v',x,90,1280,720,{
    renderScale,camera:{yaw:-12+t*24,pitch:12,distance:8},objects
  })]};
}
const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader']});
try{
  console.log(JSON.stringify({browser:browser.version(),platform:process.platform,arch:process.arch,
    samples,warmup,renderScale,held,points:50000,vectors:2000,stage:[1600,900],panel:[1280,720]}));
  for(const kind of held?['both']:['vectors','points','both']){
    const deck=normalize({title:'Benchmark',scenes:[{title:kind,bare:true,steps:[pose(0,kind),pose(1,kind)]}]});
    const html=await bundle(deck);
    for(const software of [false,true]){
      const page=await browser.newPage({viewport:{width:1600,height:900}});
      if(software)await page.evaluate(()=>{
        const get=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(type,...args){
          return type==='webgl2'?null:get.call(this,type,...args);
        };
      });
      await page.setContent(html);
      const stats=await page.evaluate(async({warmup,samples})=>{
        await window.motionDeckReady;
        motionDeck.go(0,1,.15);
        const canvas=document.querySelector('#stage canvas'),ctx=canvas.getContext('2d');
        const next=()=>new Promise(resolve=>requestAnimationFrame(resolve)),times=[],intervals=[];
        await next();
        for(let i=-warmup;i<samples;i++){
          const start=performance.now();
          motionDeck.seek(.5+.49*Math.sin(i*.17));
          ctx.getImageData(canvas.width/2,canvas.height/2,1,1);
          const read=performance.now();
          await next();
          if(i>=0){times.push(read-start);intervals.push(performance.now()-start)}
        }
        const summary=a=>{
          a.sort((a,b)=>a-b);
          return {medianMs:+a[Math.floor(a.length/2)].toFixed(2),p95Ms:+a[Math.ceil(a.length*.95)-1].toFixed(2)};
        };
        return {backend:canvas.dataset.renderer,pixels:[canvas.width,canvas.height],
          seekAndReadback:summary(times),includingAnimationFrame:summary(intervals)};
      },{warmup,samples});
      if(stats.backend!==(software?'canvas2d':'webgl2'))throw Error('Unexpected renderer: '+stats.backend);
      console.log(JSON.stringify({kind,htmlBytes:Buffer.byteLength(html),...stats}));
      await page.close();
    }
  }
}finally{await browser.close()}
