import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync,execFileSync} from 'node:child_process';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {render} from '../skills/htmaniml/scripts/lib/render.mjs';

const bin=process.env.FFMPEG||'ffmpeg';
const encoders=spawnSync(bin,['-hide_banner','-encoders'],{encoding:'utf8'}).stdout;
const skip=!['libx264','aac','mov_text'].every(name=>encoders?.includes(name))&&'Optional FFmpeg encoders are missing';
const ffmpeg=(...args)=>execFileSync(bin,['-v','error',...args],{maxBuffer:8000000});
const video=file=>ffmpeg('-i',file,'-map','0:v','-pix_fmt','gray','-f','rawvideo','-');

test('cache reuses unaffected math transitions and rebuilds holds, audio and captions for a clip',{skip},async t=>{
  const dir=await mkdtemp(join(tmpdir(),'htmaniml-cache-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const input=join(dir,'talk.html'),output=join(dir,'movie.mp4');
  const args=[input,output,'--fps','8','--size','360p','--jobs','2'];
  const cached=[...args,'--cache',join(dir,'cache')];
  async function build(second){
    const pose=(value,x)=>({nodes:[{type:'math',id:'formula',value,x,y:450,size:170}]});
    const deck=normalize({title:'Test',duration:250,scenes:[
      {title:'One',steps:[pose('a',300),pose(second,600)]},
      {title:'Two',steps:[pose('c',900),pose('d',1200)]}
    ]});
    await writeFile(input,await bundle(deck));
  }
  const run=async(...extra)=>(await render([...cached,...extra])).cache;
  await build('b');
  assert.deepEqual(await run('--hold','125'),{hits:0,misses:7,reusedSteps:0,renderedSteps:4});
  const cold=video(output);
  assert.equal(cold.length,640*360*10);
  assert.deepEqual(await run('--hold','125'),{hits:7,misses:0,reusedSteps:4,renderedSteps:0});
  assert.ok(cold.equals(video(output)));

  // Reusing 'a' removes the old 'b' slot and renumbers both later formulas.
  // Only 1.2 and the cross-scene transition into 2.1 need browser work.
  await build('a');
  assert.deepEqual(await run('--hold','250'),{hits:3,misses:4,reusedSteps:2,renderedSteps:2});
  const edited=video(output);
  assert.equal(edited.length,640*360*14);
  await render([...args,'--hold','250']);
  assert.ok(edited.equals(video(output)));

  // The clip opens on a held frame, with its own cue-relative timestamps.
  const schedule=join(dir,'cues.json');
  ffmpeg('-f','lavfi','-i','sine=frequency=500:sample_rate=48000:duration=0.08',
    '-af','adelay=900,apad=whole_dur=1.75',join(dir,'pulse.wav'));
  await writeFile(schedule,JSON.stringify({en:{audio:'pulse.wav',duration:1750,
    cues:['1.1','1.2','2.1','2.2'].map((step,i)=>({step,at:[0,250,750,1250][i]})),
    captions:[{start:200,end:500,text:'Opening'},{start:800,end:1000,text:'Next'}]}}));
  assert.deepEqual(await run('--from','1.2','--to','2.1','--narration',schedule),
    {hits:3,misses:0,reusedSteps:2,renderedSteps:0});
  assert.equal(video(output).length,640*360*8);
  const subtitles=ffmpeg('-i',output,'-map','0:s','-f','srt','-').toString();
  assert.match(subtitles,/00:00:00,000 --> 00:00:00,250/);
  assert.match(subtitles,/00:00:00,550 --> 00:00:00,750/);
  const audio=ffmpeg('-i',output,'-map','0:a','-ac','1','-ar','48000','-f','s16le','-');
  const start=new Int16Array(audio.buffer,audio.byteOffset,audio.length/2).findIndex(n=>Math.abs(n)>1000);
  assert.ok(Math.abs(start/48000-.65)<.01,'the audio cue should start at 650 ms');
});
