// Each page samples its own clock. Only the encoder sees presentation order.
import {spawn,spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {availableParallelism} from 'node:os';
import {dirname,join,resolve} from 'node:path';
import {mkdir,mkdtemp,rename,rm} from 'node:fs/promises';
import {pipeline} from 'node:stream/promises';
import {renderCache} from './render-cache.mjs';

export const defaultJobs=Math.min(6,Math.max(1,Math.floor(availableParallelism()/2)));

function chromium(){
  for(const req of [createRequire(import.meta.url),createRequire(resolve('package.json'))]){
    try{return req('playwright').chromium}catch{}
  }
  throw Error('Install Playwright in the working project and run npx playwright install chromium.');
}

function encoder(){
  const bin=process.env.FFMPEG||'ffmpeg';
  const check=spawnSync(bin,['-hide_banner','-encoders'],{encoding:'utf8'});
  if(check.error)throw Error('Cannot run FFmpeg. Install it on PATH or set FFMPEG to its executable.');
  if(check.status!==0||!/\blibx264\b/.test(check.stdout))throw Error('FFmpeg needs the libx264 encoder.');
  return bin;
}

// Keep at most one capture in flight per page. Refill a slot before yielding
// a hold. Slow frames and encoder backpressure cannot grow an unbounded queue.
async function* ordered(workers,samples){
  const queue=[];
  let slot=0;
  for(const sample of samples){
    const previous=queue.length===workers.length?await queue.shift():null;
    const worker=workers[slot++%workers.length];
    // Observe failures immediately, including those behind an earlier frame.
    queue.push(worker(sample).catch(error=>({error})));
    if(previous)yield previous;
  }
  for(const result of queue)yield await result;
}

async function encode(bin,file,{fps,crf},frames){
  const child=spawn(bin,['-nostdin','-loglevel','error','-y',
    '-f','image2pipe','-framerate',String(fps),'-c:v','png','-i','pipe:0',
    '-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
    '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',
    '-an','-c:v','libx264','-threads','6','-preset','fast','-crf',String(crf),
    '-movflags','+faststart',file],{stdio:['pipe','ignore','pipe']});
  let log='';
  child.stderr.on('data',data=>{log=(log+data).slice(-1600)});
  const closed=new Promise(done=>{
    child.once('error',error=>done({error}));
    child.once('close',(code,signal)=>done({code,signal}));
  });
  try{
    await pipeline(frames,child.stdin);
    const {code,signal,error}=await closed;
    if(error)throw error;
    if(code!==0)throw Error('FFmpeg exited with '+(signal??code));
  }catch(error){
    child.kill();
    await closed;
    throw log?Error(error.message+'\n'+log.trim()):error;
  }
}

// prepare(page) returns a function which paints one sample synchronously in
// the page, including any WebGL passes. Frames are lossless until H.264.
export async function writeMovie(output,options,plan,prepare){
  const {width,height,fps,jobs=defaultJobs,crf=16,webgl=false,finish}=options;
  if(!/\.mp4$/i.test(output))throw Error('Choose an .mp4 output file.');
  const started=performance.now(),bin=encoder();
  const folder=dirname(resolve(output));
  await mkdir(folder,{recursive:true});
  const tmp=await mkdtemp(join(folder,'.htmaniml-video-'));
  const file=join(tmp,'video.mp4');
  const browsers=[];
  try{
    // CPU compositing prevents stale 256px tiles when SVG math moves over
    // WebGL. SwiftShader still renders the actual 3D scene on headless hosts.
    const count=Math.min(jobs,plan.captures);
    // Chromium shares one GPU process between tabs. Split costly software
    // 3D draws across processes only on machines with spare CPU cores.
    const groups=webgl?Math.min(count,Math.ceil(availableParallelism()/16)):1;
    const engine=chromium();
    const launched=await Promise.allSettled(Array.from({length:groups},async()=>{
      const browser=await engine.launch({args:['--use-gl=angle','--use-angle=swiftshader',
        '--enable-unsafe-swiftshader','--disable-gpu-compositing','--disable-gpu-rasterization']});
      browsers.push(browser);
    }));
    for(const result of launched)if(result.status==='rejected')throw result.reason;
    console.log(`${width}×${height} · ${fps} fps · ${plan.frames} frames · ${count} workers`);
    const cache=options.cache?renderCache(options,browsers[0].version()):null;
    async function createWorker(browser){
      const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',offline:true});
      page.setDefaultTimeout(15000);
      let failure;
      page.on('pageerror',error=>{failure??=error});
      page.on('console',msg=>{if(msg.type()==='error')failure??=Error(msg.text().slice(0,250))});
      const paint=await prepare(page);
      const session=await page.context().newCDPSession(page);
      return async sample=>{
        await paint(sample);
        const {data}=await session.send('Page.captureScreenshot',{format:'png',optimizeForSpeed:true});
        if(failure)throw failure;
        return Buffer.from(data,'base64');
      };
    }
    // A fully cached clip never needs to open a page or initialize WebGL.
    const workers=Array.from({length:count},(_,i)=>{
      let worker;
      async function capture(sample){
        worker??=await createWorker(browsers[i%groups]);
        return worker(sample);
      }
      return async sample=>({
        bytes:await (cache?cache.capture(sample,capture):capture(sample)),
        repeat:sample.repeat??1
      });
    });
    let written=0,progress=0;
    async function* images(){
      for await(const {error,bytes,repeat} of ordered(workers,plan.samples())){
        if(error)throw error;
        for(let i=0;i<repeat;i++)yield bytes;
        written+=repeat;
        if(written/plan.frames>=progress+.1){
          progress=Math.floor(written/plan.frames*10)/10;
          console.log(`${Math.round(progress*100)}%  ${written}/${plan.frames}`);
        }
      }
      if(written!==plan.frames)throw Error('Incomplete frame sequence');
    }
    await encode(bin,file,{fps,crf},images());
    const completed=finish?await finish(bin,file):file;
    await rename(completed,output);
    const stats=cache?.stats;
    if(stats)console.log(`Cache · ${stats.hits} hits · ${stats.misses} misses · ${stats.reusedSteps} steps reused · ${stats.renderedSteps} steps rendered`);
    const seconds=written/fps,wall=(performance.now()-started)/1000;
    console.log(`Wrote ${output} · ${seconds.toFixed(2)}s in ${wall.toFixed(2)}s · ${(seconds/wall).toFixed(2)}× realtime`);
    if(stats)return {cache:stats};
  }finally{
    try{await Promise.all(browsers.map(browser=>browser.close()))}finally{await rm(tmp,{recursive:true,force:true})}
  }
}
