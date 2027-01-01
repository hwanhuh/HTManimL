// Render the two listens in the article with one clock for the keyboard and audio.
// Rebuild from the editable example. No microphone, live capture or external notes.
import {execFileSync} from 'node:child_process';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {writeMovie} from '../skills/htmaniml/scripts/lib/movie.mjs';
import {getPlan} from '../examples/jazz-modes/listen.mjs';

const fps=60, sampleRate=48000;
const deck=await readDeck('examples/jazz-modes.mjs');
const extension=await readFile('examples/jazz-modes/listen.mjs','utf8');
const tmp=await mkdtemp(join(tmpdir(),'htmaniml-jazz-'));
const html=join(tmp,'clip.html');
const move=deck.scenes[5].steps[2].duration/1000;
const passes=[],notes=[];
let time=0.6+move;
for(const choice of ['color','full']){
  passes.push({choice,start:time});
  time+=.56;
  for(const event of getPlan(6,3,choice).events){
    notes.push({...event,start:time});
    time+=event.duration+event.gap;
  }
  time+=.55;
}
const frames=Math.ceil((time+1.05)*fps);
const samples=[];
for(let i=0;i<frames;i++){
  const t=i/fps;
  const p=Math.max(0,Math.min(1,(t-.6)/move));
  const pass=passes.findLastIndex(({start})=>t>=start);
  const note=notes.findIndex(e=>t>=e.start&&t<e.start+e.duration);
  const fade=pass===1?Math.max(0,1-(t-passes[1].start)/.42):pass===0?1:0;
  const pose={p,pass,note,fade};
  const last=samples.at(-1);
  if(last&&Object.keys(pose).every(k=>pose[k]===last[k]))last.repeat++;
  else samples.push({...pose,repeat:1});
}

let soundtrack;
async function finish(bin,file){
  const result=file+'.mux.mp4';
  execFileSync(bin,['-loglevel','error','-nostdin','-i',file,'-f','f32le','-ar',String(sampleRate),
    '-ac','1','-i','pipe:0','-c:v','copy','-c:a','aac','-b:a','160k','-movflags','+faststart',result],
    {input:await soundtrack});
  return result;
}

async function prepare(page){
  await page.goto(pathToFileURL(html).href+'?theme=dark&lang=en#scene=6&step=3');
  await page.waitForFunction(()=>window.clipTools);
  await page.addStyleTag({content:`
    #navigation,#listening-bar,#orientationTip,#stage [data-id="@caption"]{display:none!important}
    #cue{position:fixed;bottom:5.5%;width:100%;color:var(--ui-text);font:570 33px/1.4 Manrope,sans-serif;text-align:center}
    #cue strong{color:#ffb66c;font-weight:740}
    #cue span{margin-left:22px}
  `});
  await page.evaluate(async()=>{
    const cue=document.createElement('div');
    cue.id='cue';
    cue.innerHTML='<strong></strong><span></span>';
    document.body.append(cue);
    await document.fonts.ready;
    window.dispatchEvent(new Event('resize'));
  });
  soundtrack??=page.evaluate(async({sampleRate,frames,fps,notes})=>{
    const ctx=new OfflineAudioContext(1,frames*sampleRate/fps,sampleRate);
    const {tone}=clipTools.createInstrument(ctx,.78);
    for(const e of notes){
      for(const pitch of e.pitches)tone(pitch,e.start,e.duration,.23/Math.sqrt(e.pitches.length));
    }
    const pcm=new Uint8Array((await ctx.startRendering()).getChannelData(0).buffer);
    const chunks=[];
    for(let i=0;i<pcm.length;i+=16384)chunks.push(String.fromCharCode(...pcm.subarray(i,i+16384)));
    return btoa(chunks.join(''));
  },{sampleRate,frames,fps,notes}).then(b64=>Buffer.from(b64,'base64'));
  return async({p,pass,note,fade})=>page.evaluate(({p,pass,event,fade})=>{
    motionDeck.seek(p);
    const stage=document.getElementById('stage');
    clipTools.markSounding(stage,event);
    const cue=document.getElementById('cue');
    const [label,hint]=[
      ['Listen for A♭','Can you keep the top note still as the chord changes?'],
      ['Top voice only','Two A♭s, then a half step down to G.'],
      ['All voices','The same A♭ is the lowered fifth of Dm7♭5 and the ♭9 of G7.']
    ][pass+1];
    cue.firstChild.textContent=label;
    cue.lastChild.textContent=hint;
    for(const el of stage.querySelectorAll('[data-id^="v-0-"],[data-id^="v-1-"],[data-id^="voice-0-"],[data-id^="voice-1-"]'))el.style.opacity=1-.76*fade;
  },{p,pass,event:notes[note],fade});
}

try{
  await writeFile(html,await bundle(deck,{extension:extension+'\nwindow.clipTools={createInstrument,markSounding};'}));
  await writeMovie(process.argv[2]||'docs/jazz.mp4',{width:1920,height:1080,fps,finish},
    {frames,captures:samples.length,samples:()=>samples},prepare);
}finally{await rm(tmp,{recursive:true,force:true})}
