import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planDeck,parseRender} from '../skills/htmaniml/scripts/lib/render.mjs';

const scenes=(...rows)=>({scenes:rows.map(ds=>({steps:ds.map(duration=>({duration}))}))});
const parse=(...flags)=>parseRender(['slides.html','out.mp4',...flags]);
test('video settings and clip boundaries fail early',()=>{
  const opts=parse();
  assert.deepEqual([opts.width,opts.height,opts.fps,opts.crf,opts.hold],[1920,1080,30,16,1200]);
  assert.equal(parse('--size','2160p').width,3840);
  for(const flags of [['--hold','-1'],['--fps','0'],['--jobs','1.5'],['--size','999p'],
    ['--theme','red'],['--crf','52'],['--lang'],['--wat','anything']]){
    assert.throws(()=>parse(...flags));
  }
  assert.throws(()=>parseRender(['clip.mp4','clip.mp4']));
  assert.throws(()=>parseRender(['talk.mjs','talk.mjs']));
  assert.throws(()=>planDeck(scenes([0,100]),parse('--to','2.1')),/Unknown/);
  assert.throws(()=>planDeck(scenes([0,100]),parse('--from','1.2','--to','1.1')),/precedes/);
});

test('a range starts settled, retains scene transitions and captures each hold once',()=>{
  const plan=planDeck(scenes([0,3100],[300,0,500]),parse('--from','1.2','--to','2.2','--fps','10','--hold','200'));
  assert.equal(plan.frames,9);
  const samples=[...plan.samples()];
  assert.equal(plan.captures,samples.length);
  assert.deepEqual(samples,[
    {scene:0,step:1,t:1,repeat:2},
    {scene:1,step:0,t:1/3},{scene:1,step:0,t:2/3},{scene:1,step:0,t:1,repeat:3},
    {scene:1,step:1,t:1,repeat:2}
  ]);
});

test('cumulative frame rounding keeps long sequences on time and cuts visible',()=>{
  const plan=planDeck(scenes(Array(101).fill(155)),parse('--hold','125','--fps','24'));
  assert.equal(plan.frames,Math.round((100*.155+101*.125)*24));
  assert.equal([...plan.samples()].reduce((s,f)=>s+(f.repeat??1),0),plan.frames);
  const cuts=planDeck(scenes([0,0,0]),parse('--hold','0'));
  assert.equal(cuts.frames,3);
  assert.ok([...cuts.samples()].every(f=>f.t===1&&f.repeat===1));
});
