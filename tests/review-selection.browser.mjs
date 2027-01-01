import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {review} from '../skills/htmaniml/scripts/lib/review.mjs';
import {circle,text,polyline} from '../skills/htmaniml/scripts/lib/shapes.mjs';

const talk=(early=false)=>{
  const nodes=draw=>[circle('source',300,420,40),polyline('trace',[[300,420],[900,420]],{strokeWidth:7,draw})];
  const label=text('answer',1050,420,'Arrived');
  return normalize({title:'Evidence',scenes:[
    {title:'Trace',steps:[{nodes:nodes(0),expect:[{target:'source',visible:false}]}]},
    {title:'Trace',steps:[{duration:2000,beats:[{at:.7,nodes:[...nodes(1),early&&label]}],
      nodes:[...nodes(1),label],expect:[{target:'answer',afterDraw:'trace'}]}]}
  ]});
};

test('focused comparison keeps the incoming pose, filters other checks and catches a premature result',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'review-selection-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const file=join(dir,'new.html'),old=join(dir,'old.html'),out=join(dir,'out');
  const report=async()=>JSON.parse(await readFile(join(out,'report.json'),'utf8'));
  await writeFile(file,await bundle(talk()));
  await writeFile(old,await bundle(talk(true)));
  await review(file,out,{only:'2.1',compare:old,strict:true});
  const data=await report();
  assert.deepEqual(data.frames.map(({scene,step,t})=>[scene,step,t]),[[2,1,0],[2,1,.7],[2,1,1]]);
  assert.equal(data.checks.length,1);
  assert.equal(data.checks[0].order.evidenceAt,.7);
  assert.ok(data.outputs.includes('compare-1.png')&&data.outputs.includes('bridges-1.png'));
  await assert.rejects(review(old,out,{only:'2',strict:true}),/unmet review/);
  assert.ok(!(await readdir(out)).includes('compare-1.png'));
  assert.equal((await report()).checks[0].order.passed,false);
  for(const only of ['0','bad','1.0','2.2','3'])await assert.rejects(review(file,out,{only}),/existing scene/);
});
