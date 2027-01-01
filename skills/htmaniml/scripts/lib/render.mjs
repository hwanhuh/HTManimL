import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import {bundle} from './bundle.mjs';
import {readDeck} from './compile.mjs';
import {defaultJobs,writeMovie} from './movie.mjs';
import {planNarration,checkRecording,muxNarration} from './narration.mjs';

export const renderUsage=`  node deck.mjs render talk.html|talk.mjs movie.mp4
       [--from SCENE.STEP] [--to SCENE.STEP] [--hold 1200 | --narration cues.json] [--fps 30]
       [--size 1080p] [--theme dark|light] [--lang en] [--jobs N] [--crf 16] [--cache DIR]
  Scenes and steps start at 1. Times are milliseconds.
  --narration uses local audio, step cues and captions for the selected language.
  --cache reuses unchanged frames across exports.
  Requires Playwright Chromium and FFmpeg.`;

export function parseRender(args){
  const keys=['from','to','hold','fps','size','theme','lang','jobs','crf','cache','narration'];
  const {positionals:[input,output,...extra],values:v}=parseArgs({args,allowPositionals:true,
    options:Object.fromEntries(keys.map(key=>[key,{type:'string'}]))});
  if(!/\.(mjs|html?)$/i.test(input)||!/\.mp4$/i.test(output)||extra.length)throw Error(renderUsage);
  function integer(key,min,max,fallback){
    if(v[key]===undefined)return fallback;
    const n=Number(v[key]);
    if(!/^\d+$/.test(v[key])||n<min||n>max)throw Error(`--${key} expects an integer between ${min} and ${max}`);
    return n;
  }
  for(const key of ['cache','narration'])if(v[key]!==undefined&&!v[key].trim())throw Error('--'+key+' needs a path.');
  if(v.hold!==undefined&&v.narration!==undefined)throw Error('Use either --hold or --narration.');
  const size=v.size??'1080p';
  if(!/^(360|540|720|1080|1440|2160)p$/.test(size))throw Error('Choose --size 360p, 540p, 720p, 1080p, 1440p or 2160p.');
  if(v.theme!==undefined&&!['dark','light'].includes(v.theme))throw Error('Choose --theme dark or light.');
  const height=parseInt(size,10),width=height*16/9;
  return {input,output,...v,width,height,hold:integer('hold',0,600000,1200),
    fps:integer('fps',1,120,30),jobs:integer('jobs',1,16,defaultJobs),crf:integer('crf',0,51,16)};
}

// A clip opens on the selected pose. Every later step owns its arrival,
// including the first step of the next scene. Round cumulative boundaries
// so that fractional beats never accumulate a frame of drift per click.
export function planDeck(deck,{from,to,hold,fps,narration,lang=deck.lang}){
  const poses=deck.scenes.flatMap(({steps},scene)=>steps.map(({duration},step)=>
    ({scene,step,duration,id:(scene+1)+'.'+(step+1)})));
  function find(id,fallback){
    if(id===undefined)return fallback;
    const i=poses.findIndex(p=>p.id===id);
    if(i<0)throw Error('Unknown scene.step '+id+'. Use a one-based position such as 1.2.');
    return i;
  }
  const first=find(from,0),last=find(to,poses.length-1);
  if(last<first)throw Error('The end of the clip precedes its start.');
  const track=narration?planNarration(narration,lang,poses,first,last):null;
  // A narrated cut goes on the first frame at or after its cue. The final
  // fraction of a frame holds silence so the last syllable stays intact.
  const frame=ms=>track?Math.ceil(ms*fps/1000):Math.round(ms*fps/1000);
  let time=0,frames=0,captures=0;
  const posesToRender=poses.slice(first,last+1).map(({scene,step,duration},i)=>{
    if(!Number.isFinite(duration)||duration<0)throw Error('Invalid step duration.');
    const cue=track?.windows[i];
    const arrival=i?(cue?.motion??duration):0;
    const motion=arrival?Math.max(1,frame(time+arrival)-frames):0;
    time=cue?cue.end-track.start:time+arrival+hold;
    const available=frame(time)-frames;
    if(cue&&available<1)throw Error('Narration cues too close at step '+poses[first+i].id+'. Increase --fps or adjust the cues.');
    const count=Math.max(1,motion,available);
    frames+=count;
    captures+=Math.max(1,motion);
    return {scene,step,motion,repeat:count-Math.max(0,motion-1)};
  });
  if(!Number.isSafeInteger(frames))throw Error('Invalid movie length.');
  return {frames,captures,...(track?{narration:track}:{}),*samples(){
    for(const {scene,step,motion,repeat} of posesToRender){
      for(let i=1;i<motion;i++)yield {scene,step,t:i/motion};
      yield {scene,step,t:1,repeat};
    }
  }};
}

async function prepareDeck(page,url){
  await page.goto(url.href);
  await page.addStyleTag({content:
    '#navigation,#orientationTip,.md-score{display:none!important}#viewport{position:absolute;inset:0}'});
  await page.waitForFunction(()=>!!window.motionDeck);
  await page.evaluate(async()=>{
    const deck=JSON.parse(document.getElementById('motion-data').textContent);
    // Include images first used in later poses, before parallel sampling.
    const images=(deck.images??[]).map(src=>{const img=new Image();img.src=src;return img});
    await Promise.all([document.fonts.ready,...images.map(img=>img.decode())]);
    window.dispatchEvent(new Event('resize'));
    await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
    const stage=document.getElementById('stage').getBoundingClientRect();
    if(Math.abs(stage.width-innerWidth)>.1||Math.abs(stage.height-innerHeight)>.1)throw Error('The stage does not fill the video frame.');
    const requested=new URL(location.href).searchParams.get('theme');
    if(requested&&motionDeck.theme!==requested)throw Error('This talk has a fixed palette.');
  });
  return sample=>page.evaluate(({scene,step,t})=>{
    const player=window.motionDeck;
    if(player.sceneIndex!==scene||player.stepIndex!==step)player.go(scene,step);
    if(player.progress!==t)player.seek(t);
  },sample);
}

export async function render(args){
  if(args.length===1&&['--help','-h'].includes(args[0]))return console.log(renderUsage);
  const options=parseRender(args);
  const {input,output,lang,theme}=options;
  let folder,deck,html,path=resolve(input);
  try{
    if(/\.mjs$/i.test(input)){
      deck=await readDeck(path,lang);
      folder=await mkdtemp(join(tmpdir(),'htmaniml-'));
      path=join(folder,'talk.html');
      html=await bundle(deck);
      await writeFile(path,html);
    }else{
      html=await readFile(path,'utf8');
      const data=html.match(/<script id="motion-data" type="application\/json">([^<]+)<\/script>/);
      if(!data)throw Error('Expected a compiled HTManimL presentation.');
      deck=JSON.parse(data[1]);
    }
    if(lang!==undefined&&!deck.languages.includes(lang))throw Error('Choose --lang '+deck.languages.join(' or '));
    const url=pathToFileURL(path);
    if(theme)url.searchParams.set('theme',theme);
    if(lang)url.searchParams.set('lang',lang);
    const webgl=!!deck.meshes?.length;
    const plan=planDeck(deck,options);
    if(plan.narration){
      if([plan.narration.file,resolve(options.narration)].includes(resolve(output)))
        throw Error('Choose an output path separate from the recording and narration file.');
      await checkRecording(plan.narration);
      options.finish=(bin,file)=>muxNarration(bin,file,plan.narration,plan.frames,options.fps);
    }
    return await writeMovie(output,{...options,webgl,deck,html},plan,page=>prepareDeck(page,url));
  }finally{if(folder)await rm(folder,{recursive:true,force:true})}
}
