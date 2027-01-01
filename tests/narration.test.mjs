import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {parseRender,planDeck} from '../skills/htmaniml/scripts/lib/render.mjs';

const deck={lang:'en',scenes:[{steps:[{duration:0},{duration:950}]},{steps:[{duration:220}]}]};
const en={audio:'voice.wav',duration:20257,cues:[
  {step:'1.1',at:0},{step:'1.2',at:6324,duration:1320},{step:'2.1',at:15887,duration:0}
],captions:[
  {start:0,end:502,text:'Intro'},{start:5010,end:7500,text:'Over the first cut'},
  {start:14301,end:17658,text:'Over the second cut'},{start:18000,end:20000,text:'End'}
]};
const ko={audio:'voice.wav',duration:19307,cues:[
  {step:'1.1',at:0},{step:'1.2',at:7024},{step:'2.1',at:7825}
]};
function fixture(t){
  const dir=mkdtempSync(join(tmpdir(),'htmaniml-narration-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const path=join(dir,'cues.json');
  writeFileSync(join(dir,'voice.wav'),'placeholder for planning');
  return (tracks,...flags)=>{
    writeFileSync(path,JSON.stringify(tracks));
    return planDeck(deck,parseRender(['slides.html','out.mp4','--narration',path,...flags]));
  };
}

test('language-specific cuts, retiming and holds stay within a frame at 24, 30 and 60 fps',t=>{
  const plan=fixture(t);
  for(const [lang,track] of Object.entries({en,ko}))for(const fps of [24,30,60]){
    const movie=plan({en,ko},'--fps',String(fps),...lang==='en'?[]:['--lang',lang]);
    assert.equal(movie.narration.lang,lang);
    assert.equal(movie.frames,Math.ceil(track.duration*fps/1000));
    assert.deepEqual(movie.narration.windows.map(c=>c.motion),lang==='en'?[0,1320,0]:[0,801,220]);
    const samples=[...movie.samples()];
    assert.equal(samples.length,movie.captures);
    let frame=0;
    for(const [i,{step,at}] of track.cues.entries()){
      const group=samples.filter(s=>(s.scene+1)+'.'+(s.step+1)===step);
      assert.ok(Math.abs(frame-at*fps/1000)<1);
      assert.equal(group.at(-1).t,1);
      const motion=movie.narration.windows[i].motion;
      if(!motion)assert.equal(group.length,1);
      else assert.ok(Math.abs(frame+group.length-1-(at+motion)*fps/1000)<=1);
      frame+=group.length-1+group.at(-1).repeat;
    }
    assert.equal(frame,movie.frames);
  }
});

test('the first selected pose starts settled and both edges of its caption window are clipped',t=>{
  const plan=fixture(t);
  const single=plan({en},'--from','1.2','--to','1.2');
  assert.deepEqual([...single.samples()],[{scene:0,step:1,t:1,repeat:Math.ceil((15887-6324)*.03)}]);
  const {start,end,captions}=single.narration;
  assert.deepEqual([start,end],[6324,15887]);
  assert.deepEqual(captions,[
    {start:0,end:1176,text:'Over the first cut'},
    {start:7977,end:9563,text:'Over the second cut'}
  ]);
  const last=plan({en},'--from','1.2');
  assert.equal([...last.samples()][1].repeat,last.frames-single.frames);
  assert.equal(last.narration.end,en.duration);
});

test('narration rejects ambiguous schedules, invalid local inputs and unrenderable cues',t=>{
  const plan=fixture(t);
  assert.throws(()=>plan({ko}),/missing language/);
  assert.throws(()=>plan({en},'--hold','1'),/either --hold or --narration/);
  assert.throws(()=>parseRender(['a.mjs','a.mp4','--narration','']),/path/);
  const cues=(second)=>[en.cues[0],{...en.cues[1],...second},en.cues[2]];
  for(const [patch,error] of [
    ...['file:voice.wav','https://host/voice.wav','/abs.wav','C:\\voice.wav','\\\\share\\voice.wav',''].map(audio=>[{audio},/relative local/]),
    [{audio:'missing.wav'},/missing local/],[{duration:0},/positive integer/],
    [{duration:15500},/cue times/],[{cues:[]},/every step/],
    [{cues:[{step:'1.1',at:1},...en.cues.slice(1)]},/start at zero/],
    [{cues:cues({at:0})},/increase/],[{cues:cues({step:'1.1'})},/expected step "1.2"/],
    [{cues:cues({duration:-1})},/must fit/],[{cues:cues({duration:9564})},/must fit/],
    [{cues:cues({at:15886,duration:1})},/too close/],
    [{captions:[{start:0,end:5,text:' '} ]},/needs text/],
    [{captions:[{start:0,end:5,text:'Bad\n\ncue'}]},/blank lines/],
    [{captions:[en.captions[1],en.captions[0]]},/ordered/],
    [{captions:[{start:20250,end:20260,text:'Too late'}]},/inside duration/]
  ])assert.throws(()=>plan({en:{...en,...patch}}),error);
});
