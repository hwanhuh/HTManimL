import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright';
import {normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {expr} from '../skills/htmaniml/scripts/lib/bindings.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {review} from '../skills/htmaniml/scripts/lib/review.mjs';
import {observeExpectations} from '../skills/htmaniml/scripts/lib/review-expect.mjs';
import {circle,link,math,numberText,polyline,tex,text} from '../skills/htmaniml/scripts/lib/shapes.mjs';
import {view3d,sphere3d} from '../skills/htmaniml/scripts/lib/space.mjs';

// Draw the path with Bézier controls. Compute the printed reading separately.
// The injected drift only exceeds the stated tolerance at the centre sample.
function motion(fault){
  const pose=x=>({params:{x},nodes:[
    circle('source',160,500,18),
    circle('point',310+300*x,680-90*x*x+(fault==='point'&&x===1?2:0),12,
      {via:[160+300*x,680-90*x*(x-1)]}),
    link('wire','source','point',{gap:fault==='wire'?4:0}),
    numberText('height',1130,340,0,{precision:2,bind:{number:'square'}}),
    ...(x===2?[text('proof',1100,470,'Measure first')]:[])
  ]});
  return normalize({title:'Check a parabola',ease:'linear',scenes:[{title:'Check a parabola',derive:{square:expr.mul('x','x')},steps:[
    pose(0),
    {...pose(2),duration:1500,beats:[{...pose(1),at:.5}],caption:'The result',captionAt:fault==='order'?.1:.88,
      timeline:{tracks:[{target:'proof',from:350,to:600}]},
      expect:[
        {target:'point',at:[0,.17,.5,.86,1],equals:t=>[310+600*t,680-360*t**2],tolerance:.5},
        {target:'height',at:[0,.17,.5,.86,1],equals:t=>4*t*t,tolerance:.005},
        {target:'wire',anchor:'end',at:.5,distanceTo:'point',equals:12,tolerance:.1},
        {target:'@caption',after:'proof'}
      ]}
  ]}]});
}

test('review isolates drift, a detached connector and early evidence, then reopens the repaired frame',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'expect-geometry-')),html=join(dir,'test deck.html'),out=join(dir,'review');
  t.after(()=>rm(dir,{recursive:true,force:true}));
  let url;
  for(const fault of ['point','wire','order',null]){
    await writeFile(html,await bundle(motion(fault)));
    const run=review(html,out,{strict:true,viewport:{width:390,height:844}});
    if(fault)await assert.rejects(run,/unmet review expectation/);
    else await run;
    const report=JSON.parse(await readFile(join(out,'report.json'),'utf8'));
    const failed=report.checks.filter(c=>c.reasons.length);
    assert.deepEqual(failed.map(c=>c.rule.target),fault?[fault==='order'?'@caption':fault]:[]);
    assert.equal(report.checks.find(c=>c.rule.target==='height'&&c.rule.at===.5).actual.value,'1.00');
    const peak=report.measurements.find(m=>m.target==='point');
    assert.equal(peak.samples,5);
    if(fault==='point'){
      const {measurement,ms}=failed[0];
      assert.equal(ms,750);
      assert.equal(measurement.unit,'stage units');
      assert.deepEqual(measurement.expected,[610,590]);
      assert.ok(Math.abs(measurement.actual[1]-592)<.05);
      assert.ok(Math.abs(peak.maxError-2)<.05);
      assert.equal(peak.at,.5);
      url=failed[0].url;
      assert.equal(peak.url,url);
    }else assert.ok(peak.maxError<.05);
    if(fault==='wire')assert.ok(Math.abs(failed[0].measurement.error-4)<.05);
    if(fault==='order')assert.equal(new URLSearchParams(new URL(failed[0].url).hash.slice(1)).get('at'),String(failed[0].order.targetAt));
  }
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const p=await browser.newPage({offline:true,reducedMotion:'reduce'});
  await p.goto(url);
  const position=()=>p.evaluate(async()=>{
    await window.motionDeckReady;
    const api=window.motionDeck;
    return [api.sceneIndex,api.stepIndex,api.progress,api.paused,+document.querySelector('[data-id="point"]').getAttribute('cy')];
  });
  assert.deepEqual(await position(),[0,1,.5,true,590]);
  await p.reload();
  assert.deepEqual(await position(),[0,1,.5,true,590]);
  await p.evaluate(()=>motionDeck.next());
  assert.deepEqual(await position(),[0,1,1,false,320]);
});

test('read the painted tip, equation term edges and projected origins under a moving camera',async t=>{
  const pose=u=>({camera2d:{zoom:1+.2*u},nodes:[
    polyline('trace',[[450,330],[670,330],[670,550]],{draw:.25+.75*u,angle:30,pivot:[450,330]}),
    circle('pen',0,0,8,{follow:'trace'}),
    math('eq',1020,370,u?tex`\term{q}{Q}K^\top`:tex`\term{q}{Q}`,{size:86}),
    link('edge','eq','pen',{sourceTerm:'q',sourceSide:'bottom',gap:0}),
    view3d('world',450,250,700,400,{angle:20,camera:{yaw:0,pitch:0,distance:4,fov:90},
      objects:[sphere3d('ball',[u,0,0],.2)]})
  ]});
  const at=[.15,.6,.23,1],expect=[
    {target:'trace',at,anchor:'end',distanceTo:'pen',equals:0,tolerance:.1},
    {target:'edge',at,anchor:'start',distanceTo:{target:'eq',term:'q',anchor:'bottom'},equals:0,tolerance:.1},
    {target:'world',object:'ball',at,equals:t=>{
      const r=50*t*1.2**t;
      return [800+r*Math.cos(Math.PI/9),450+r*Math.sin(Math.PI/9)];
    },tolerance:.15}
  ];
  const deck=normalize({title:'Live geometry',ease:'linear',scenes:[{title:'Demo',steps:[pose(0),{...pose(1),expect}]}]});
  const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.setContent(await bundle(deck));
  await page.evaluate(()=>window.motionDeckReady);
  const checks=await page.evaluate(observeExpectations,{i:0,j:1,expect:deck.scenes[0].steps[1].expect,times:[]});
  assert.equal(checks.length,12);
  assert.deepEqual(checks.flatMap(c=>c.reasons),[]);
});

test('the inspector traces a connector through a bound endpoint to its current inputs and track',async t=>{
  const pose=x=>({params:{x,z:12},nodes:[
    circle('origin',130,520,10),circle('point',0,280,12,{bind:{x:'square'}}),
    circle('other',520,0,10,{bind:{y:'z'}}),link('wire','origin','point')
  ]});
  const deck=normalize({title:'Inspect',scenes:[{title:'Test',derive:{square:expr.mul('x','x')},
    steps:[pose(20),{...pose(30),duration:1500,timeline:{tracks:[
      {target:'@param.x',from:300,to:1200,ease:'linear'},{target:'@param.z'}
    ]}}]}]});
  const b=await chromium.launch();
  t.after(()=>b.close());
  const p=await b.newPage();
  await p.setContent(await bundle(deck));
  await p.evaluate(async()=>{await window.motionDeckReady;motionDeck.go(0,1);motionDeck.seek(.5);motionDeck.timeline(true)});
  await p.locator('.score-inputs select').selectOption('wire');
  const reading=()=>p.locator('.score-inputs span').textContent();
  assert.match(await reading(),/x = 25 .* square = 625 .* @param.x 300–1200 ms/);
  assert.doesNotMatch(await reading(),/param.z/);
  assert.equal(await p.locator('.score-names .score-related').getAttribute('data-target'),'@param.x');
  await p.evaluate(()=>motionDeck.seek(.2));
  assert.match(await reading(),/x = 20 .* square = 400/);
  await p.locator('.score-inputs select').selectOption('other');
  assert.match(await reading(),/z = 12 .* @param.z/);
});
