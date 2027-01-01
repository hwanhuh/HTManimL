import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {review} from '../skills/htmaniml/scripts/lib/review.mjs';
import {circle,text,polyline,line} from '../skills/htmaniml/scripts/lib/shapes.mjs';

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

test('label scan finds sustained overlap off the quartiles and permits a brief crossing in flight',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'review-labels-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const file=join(dir,'labels.html'),out=join(dir,'review');
  const report=async()=>JSON.parse(await readFile(join(out,'report.json'),'utf8'));
  const scene=(duration,x)=>({title:'Tree',bare:true,steps:[200,1400].map(at=>({
    duration,ease:'linear',nodes:[circle('tree',800,600,60),
      text('fixed',x,400,'Node',{size:28}),text('moving',at,400,'Leaf',{size:28})]
  }))});
  await writeFile(file,await bundle(normalize({title:'Tree',scenes:[scene(3200,650)]})));
  const options={midpoints:true,strict:true};
  await review(file,out,options);
  await assert.rejects(review(file,out,{...options,scanLabels:true}),/overlapping content/);
  const {labelSpans,frames}=await report();
  assert.equal(labelSpans.length,1);
  const {at,name,from,to}=labelSpans[0];
  assert.ok(from>.25&&to<.5&&(to-from)*3200>=140);
  assert.ok(frames.some(f=>f.t===at&&f.flags.includes(name)));
  await writeFile(file,await bundle(normalize({title:'Tree',scenes:[scene(600,800)]})));
  await review(file,out,{...options,scanLabels:true});
  const brief=await report();
  assert.deepEqual(brief.labelSpans,[]);
  assert.ok(brief.frames.some(f=>f.t===.5&&f.notes?.some(s=>s.includes('check text overlap'))));
});

test('label scan sees the stroke of a clock hand over a number and respects depth and rotation',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'review-stroke-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const file=join(dir,'dial.html'),out=join(dir,'review');
  const hand=(id,length,angle=0)=>line(id,500,450,500,450-length,
    {strokeWidth:10,pivot:[500,450],angle});
  const dial=async(...hands)=>{
    const nodes=[hand('behind',218),text('twelve',500,245,'12',{align:'middle',size:43}),
      text('three',705,450,'3',{align:'middle',size:43}),
      // A taller glyph used to put both neighboring probe rows outside the stroke.
      text('nine',295,450,'9',{align:'middle',size:48}),...hands];
    await writeFile(file,await bundle(normalize({title:'Dial',scenes:[
      {title:'Clock',bare:true,steps:[{nodes}]}
    ]})));
  };
  const options={scanLabels:true,strict:true};
  await dial(hand('short',176),hand('diagonal',320,45));
  await review(file,out,options);
  await dial(hand('minute',214),hand('hour',214,90),hand('second',214,-90));
  await assert.rejects(review(file,out,options),/overlapping content/);
  const {frames}=JSON.parse(await readFile(join(out,'report.json'),'utf8'));
  assert.deepEqual(frames[0].flags,[
    'label covered: twelve by line minute','label covered: three by line hour',
    'label covered: nine by line second'
  ]);
});
