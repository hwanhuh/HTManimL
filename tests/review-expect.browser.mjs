import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright';
import {normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {review} from '../skills/htmaniml/scripts/lib/review.mjs';
import {math,numberText,tex} from '../skills/htmaniml/scripts/lib/shapes.mjs';

const source=(bad=false)=>normalize({title:'Frequency',appearance:'auto',scenes:[{
  title:'Check two frequencies',steps:[
    {nodes:[math('rule',200,310,tex`H(X)=-\sum_v p_v\log_2 p_v`),numberText('val',500,550,1)]},
    {duration:2000,captionAt:bad ? .62 : .82,ease:'linear',caption:'Read the results.',
      nodes:[math('rule',200,310,tex`H(E)=-\tfrac68\log_2\tfrac68-\tfrac28\log_2\tfrac28\approx${bad?'8.10':'0.81'}`),
        math('other',1000,310,tex`H(F)=-8\cdot\tfrac18\log_2\tfrac18=3`,{size:48,maxWidth:bad?72:475}),
        numberText('val',500,550,9)],
      timeline:{tracks:[{target:'other',label:'Substitute',from:bad?1500:100,to:bad?1900:750}]},
      expect:[{target:'val',at:.125,equals:2,tolerance:1e-5},{target:'@caption',after:'other'}]}
  ]
}]});

test('actual rendered readings, order and minimum size are checked, dropout and gaps are advisory',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'expect-review-')),html=join(dir,'deck.html'),out=join(dir,'out');
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const checks=join(dir,'expect.json');
  await writeFile(checks,JSON.stringify([
    {scene:1,step:2,target:'rule',contains:'0.81'},
    {scene:1,step:2,target:'other',minHeight:16}
  ]));
  const report=async()=>JSON.parse(await readFile(join(out,'report.json'),'utf8'));
  const options={midpoints:true,strict:true,theme:'dark',viewport:{width:1280,height:720},expect:checks};
  await writeFile(html,await bundle(source(true)));
  await assert.rejects(review(html,out,options),/3 unmet review expectation/);
  const bad=await report(),reasons=bad.checks.flatMap(c=>c.reasons);
  assert.equal(bad.theme,'dark');
  assert.deepEqual(bad.viewport,options.viewport);
  assert.ok(reasons.some(r=>/8\.10/.test(r)));
  assert.ok(reasons.some(r=>/height/.test(r)));
  assert.ok(reasons.some(r=>/before @caption/.test(r)));
  assert.ok(bad.risks.some(r=>r.kind==='math-dropout'&&r.target==='rule'));
  assert.ok(bad.risks.some(r=>r.kind==='track-gap'));
  assert.equal(bad.checks[0].actual.value,'2');
  assert.ok(bad.frames.some(f=>f.t===.125));
  assert.ok((await readdir(out)).includes('attention-1.png'));
  await writeFile(html,await bundle(source()));
  await review(html,out,{...options,theme:'light'});
  const good=await report();
  assert.equal(good.theme,'light');
  assert.ok(good.risks.some(r=>r.kind==='math-dropout'));
  assert.deepEqual(good.checks.flatMap(c=>c.reasons),[]);
  assert.ok(good.checks[1].order.evidenceAt<good.checks[1].order.targetAt);
  await review(html,out,{strict:true,viewport:{width:390,height:844}});
  const phone=await report();
  assert.equal(phone.viewport.width,390);
  assert.equal(phone.checks.length,2);
  assert.ok(!(await readdir(out)).includes('attention-1.png'));
});

test('an inspector track identifies the actual node beside the author label',async t=>{
  const b=await chromium.launch();t.after(()=>b.close());
  const p=await b.newPage({reducedMotion:'reduce'});
  await p.setContent(await bundle(source()));
  await p.evaluate(async()=>{await window.motionDeckReady;motionDeck.go(0,1);motionDeck.timeline(true)});
  const label=p.locator('.score-names [data-target="other"]');
  assert.match(await label.textContent(),/Substitute.*other/);
  assert.match(await p.locator('.score-bar[data-target="other"] i').getAttribute('title'),/other.*100–750/);
});
