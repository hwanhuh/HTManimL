import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {render} from '../skills/htmaniml/scripts/lib/render.mjs';
import {writeMovie} from '../skills/htmaniml/scripts/lib/movie.mjs';
import {muxNarration} from '../skills/htmaniml/scripts/lib/narration.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';

const ffmpeg=process.env.FFMPEG||'ffmpeg';
const encoders=spawnSync(ffmpeg,['-hide_banner','-encoders'],{encoding:'utf8'}).stdout;
const skip=!['libx264','aac','mov_text'].every(name=>encoders?.includes(name))&&'Optional FFmpeg encoders are missing';
const ff=(args,input)=>execFileSync(ffmpeg,['-v','error',...args],{input});

// Short noise bursts at known times reveal audio offset even when the
// container reports matching stream timestamps. Leave other samples silent.
function pulses(path,times){
  const samples=Buffer.alloc(48000*2*2);
  let seed=1;
  for(const ms of times)for(let i=ms*48;i<(ms+35)*48;i++){
    seed=seed*16807%2147483647;
    samples.writeInt16LE((seed%24000)-12000,2*i);
  }
  ff(['-f','s16le','-ar','48000','-ac','1','-i','pipe:0',path],samples);
}

test('MP4 cuts match audio pulses, clipped AAC and selectable captions start together',{skip},async t=>{
  const dir=await mkdtemp(join(tmpdir(),'htmaniml-voice-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const input=join(dir,'talk.mjs'),html=join(dir,'talk.html'),output=join(dir,'result.mp4'),json=join(dir,'cues.json');
  await writeFile(input,`export default ({rect})=>({
    title:'Cues',languages:['en','ko'],scenes:[{title:'Cuts',bare:true,
      steps:['#000000','#ffffff','#888888'].map(fill=>({
        duration:500,nodes:[rect('screen',0,0,1600,900,{fill})]
      }))}]
  })`);
  await writeFile(html,await bundle(await readDeck(input)));
  const cues=(...times)=>times.map((at,i)=>({at,step:'1.'+(i+1),duration:0}));
  const en={audio:'English take.wav',duration:1220,cues:cues(0,241,690),
    captions:[{start:241,end:690,text:'The first flash.'}]};
  const ko={audio:'한국어.wav',duration:1560,cues:cues(0,345,1015),
    captions:[{start:100,end:435,text:'시작'},{start:494,end:1175,text:'두 번째'},{start:1200,end:1400,text:'끝'}]};
  ko.cues[1].duration=400;
  pulses(join(dir,en.audio),[241,690]);
  pulses(join(dir,ko.audio),[40,419,1018]);
  await writeFile(json,JSON.stringify({en,ko}));
  const args=[output,'--narration',json,'--fps','24','--size','360p','--jobs','1'];
  const video=()=>ff(['-i',output,'-map','0:v','-vf','scale=1:1','-pix_fmt','gray','-f','rawvideo','-']);
  const captions=()=>ff(['-i',output,'-map','0:s','-f','srt','-']).toString().replaceAll('\r','');
  const sound=()=>{
    const bytes=ff(['-i',output,'-map','0:a','-f','s16le','-']);
    return new Int16Array(bytes.buffer,bytes.byteOffset,bytes.length/2);
  };
  const onset=(pcm,after=0)=>pcm.findIndex((x,i)=>i>=after*48&&Math.abs(x)>3000)/48;
  await render([input,...args]);
  const frames=video(),speech=sound();
  assert.equal(frames.length,30);
  assert.match(captions(),/00:00:00,241 --> 00:00:00,690\nThe first flash\./);
  for(const [at,index] of [[241,frames.findIndex(v=>v>225)],[690,frames.findIndex(v=>v>90&&v<160)]]){
    const peak=onset(speech,at-30);
    assert.ok(Math.abs(peak-at)<5);
    assert.ok(Math.abs(index-peak*24/1000)<1);
  }

  await render([html,...args,'--lang','ko','--from','1.2','--to','1.2']);
  const clip=video(),pcm=sound();
  assert.equal(clip.length,17);
  assert.ok(clip.every(x=>x>225));
  assert.ok(Math.abs(onset(pcm)-74)<5);
  assert.ok(pcm.length>=670*48);
  assert.ok(pcm.subarray(200*48).every(x=>Math.abs(x)<3000));
  assert.equal(captions().trim(),'1\n00:00:00,000 --> 00:00:00,090\n시작\n\n2\n00:00:00,149 --> 00:00:00,670\n두 번째');

  const complete=await readFile(output);
  await writeFile(json,JSON.stringify({en:{...en,audio:'talk.html'}}));
  await assert.rejects(render([html,...args]),/Narration failed in FFmpeg/);
  assert.ok((await readFile(output)).equals(complete));
  await writeFile(json,JSON.stringify({en:{...en,audio:'result.mp4'}}));
  await assert.rejects(render([html,...args]),/separate from the recording/);

  // A recording can disappear after preflight, while the video is encoding.
  const track={lang:'en',file:join(dir,'gone.wav'),start:0,end:100,captions:en.captions};
  const finish=(bin,file)=>muxNarration(bin,file,track,1,10);
  await assert.rejects(writeMovie(output,{width:640,height:360,fps:10,jobs:1,finish},
    {frames:1,captures:1,*samples(){yield {}}},async()=>()=>{}),/Narration failed in FFmpeg/);
  assert.ok((await readFile(output)).equals(complete));
  assert.ok(!(await readdir(dir)).some(name=>name.startsWith('.htmaniml-video-')));
});
