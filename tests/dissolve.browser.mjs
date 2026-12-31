import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {audit,printAudit} from '../skills/htmaniml/scripts/lib/continuity.mjs';
import {circle,text,rect} from '../skills/htmaniml/scripts/lib/shapes.mjs';
import {view3d,box3d} from '../skills/htmaniml/scripts/lib/space.mjs';

const reason={transition:'dissolve',transitionReason:'The cube is an independent example.'};
const build=options=>normalize({title:'Change of scene',languages:['en','ko'],appearance:'auto',
  scenes:[
    {title:'Circle',steps:[{nodes:[circle('original',400,460,100),text('before',800,420,'Before')]}]},
    {title:'Cube',steps:[{duration:1100,nodes:[
      view3d('plane',220,160,700,560,{objects:[box3d('solid',[0,0,0],2)]}),
      text('after',1000,430,{en:'After',ko:'다음'})],...options},
      {nodes:[rect('other',780,300,210,220)]}]}
  ]});

test('a dissolve has two independent endpoints and a documented reason',()=>{
  const rows=audit(build(reason).scenes);
  assert.equal(rows[0].kind,'dissolve');
  assert.doesNotThrow(()=>printAudit(rows,true));
  for(const bad of [{duration:0},{transitionReason:'  '},{transition:'wrong'},{timeline:{}},{beats:[{at:.5,nodes:[]}]}])
    assert.throws(()=>build({...reason,...bad}),/transition/i);
});

test('a dissolve blends, survives a theme change and leaves no stale marks in either direction',async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setContent(await bundle(build(reason)));
  await page.evaluate(()=>window.motionDeckReady);
  const r=await page.evaluate(()=>{
    const stage=document.getElementById('stage');
    const ids=()=>[...stage.querySelectorAll('[data-id]')].map(n=>n.dataset.id);
    function sample(t){
      motionDeck.seek(t);
      return [...stage.querySelectorAll('.dissolve-layer')].map(n=>+n.dataset.weight);
    }
    const left=ids();
    motionDeck.go(1,0);
    const right=ids(),lo=sample(.25),half=sample(.5),hi=sample(.75),back=sample(.25);
    motionDeck.setTheme('dark');motionDeck.setLanguage('ko');
    const translated=stage.querySelector('[data-id="after"]').textContent;
    const canvas=stage.querySelector('canvas'),pixels=canvas.getContext('2d')
      .getImageData(0,0,canvas.width,canvas.height).data.some((v,i)=>i%4===3&&v>100);
    sample(0);const cleanLeft=ids();
    sample(.6);sample(1);const cleanRight=ids();
    motionDeck.go(1,1);const auto=sample(.5);
    const headings=stage.querySelectorAll('[data-id="@title"]').length;
    sample(1);
    return {lo,half,hi,back,translated,pixels,left,right,cleanLeft,cleanRight,auto,headings,last:ids()};
  });
  assert.deepEqual(r.lo,r.back);
  assert.ok(r.lo[0]>.5&&r.lo[0]<1&&r.hi[0]<.5&&r.hi[0]>0);
  assert.deepEqual(r.half,[.5,.5]);assert.deepEqual(r.auto,r.half);
  assert.equal(r.headings,1);
  assert.equal(r.translated,'다음');assert.ok(r.pixels);
  assert.deepEqual(r.left,r.cleanLeft);assert.deepEqual(r.right,r.cleanRight);
  assert.deepEqual(r.last.filter(id=>!id.startsWith('@')),['other']);
  assert.deepEqual(errors,[]);
});

test('a stale initial frame or a stalled renderer cannot skip a transition',async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({reducedMotion:'no-preference'});
  await page.setContent(await bundle(build(reason)));
  await page.evaluate(()=>window.motionDeckReady);
  const phases=await page.evaluate(()=>{
    let callback;
    window.requestAnimationFrame=fn=>{callback=fn;return 1};
    const sample=stamp=>{callback(stamp);return motionDeck.progress};
    motionDeck.next();
    const now=performance.now();
    const forward=[sample(now-3500),sample(now+16),sample(now+4300)];
    motionDeck.go(1,0);
    motionDeck.prev();
    const reverse=[sample(now+5000),sample(now+9300)];
    return {forward,reverse};
  });
  assert.equal(phases.forward[0],0);
  assert.ok(phases.forward[1]<=.02);
  assert.ok(phases.forward[2]>0&&phases.forward[2]<.1);
  assert.equal(phases.reverse[0],1);
  assert.ok(phases.reverse[1]>.9&&phases.reverse[1]<1);
});
