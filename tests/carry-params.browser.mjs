import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {expr} from '../skills/htmaniml/scripts/lib/bindings.mjs';
import {axes,plot} from '../skills/htmaniml/scripts/lib/primitives.mjs';
import {circle,numberText} from '../skills/htmaniml/scripts/lib/shapes.mjs';
import recipe from '../skills/htmaniml/references/recipes/carry-params.mjs';

async function open(t){
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({reducedMotion:'reduce'}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  t.after(()=>assert.deepEqual(errors,[]));
  return page;
}

test('a direct link, forward and reverse seeks match the same parabola within one scene',async t=>{
  const page=await open(t);
  const directory=mkdtempSync(join(tmpdir(),'htmaniml-carry-'));
  t.after(()=>rmSync(directory,{recursive:true,force:true}));
  const source=recipe({axes,plot,circle,numberText,expr});
  const [a,b]=source.scenes;
  const {carryParams,...arrival}=b.steps[0];
  const single={...source,scenes:[{...a,steps:[...a.steps,arrival]}]};
  const legacy={...source,scenes:[a,{...b,steps:[arrival]}]};
  const samples=[0,.25,.5,.75,1,...Array.from({length:20},(_,i)=>((i+1)*Math.SQRT2)%1)].sort((a,b)=>a-b);
  async function run(name,deck,hash){
    const path=join(directory,name+'.html');
    writeFileSync(path,await bundle(normalize(deck)));
    await page.goto(pathToFileURL(path).href+hash+'&at=0.5');
    return page.evaluate(async times=>{
      await window.motionDeckReady;
      const point=()=>document.querySelector('[data-id="point"]');
      const read=()=>({t:motionDeck.progress,x:+point().getAttribute('cx'),y:+point().getAttribute('cy'),
        label:document.querySelector('[data-id="height"]').textContent,values:motionDeck.values});
      const at=t=>{motionDeck.seek(t);return read()};
      return {entry:read(),forward:times.map(at),backward:times.reverse().map(at)};
    },samples);
  }
  const cross=await run('cross',source,'#scene=2&step=1');
  assert.deepEqual(cross,await run('within',single,'#scene=1&step=2'));
  assert.deepEqual(cross.forward,cross.backward.reverse());
  assert.deepEqual(cross.entry,cross.forward.find(f=>f.t===.5));
  assert.equal(cross.entry.label,'u² ≈ 1.00');
  for(const {t,x,y,label,values} of cross.forward){
    assert.ok(Math.hypot(x-280-800*t,y-700+400*t*t)<=.5);
    assert.ok(Math.abs(Number(label.split(' ').at(-1))-4*t*t)<=.005);
    assert.equal(values.u,2*t);
  }
  const {entry}=await run('legacy',legacy,'#scene=2&step=1');
  assert.equal(entry.label,'u² ≈ 2.00');
  assert.equal(entry.y,500);
});

test('first-beat tracks can hold and reverse while a changed formula blends on its own clock',async t=>{
  const page=await open(t);
  const {add,mul}=expr;
  const nodes=[circle('point',0,400,12,{bind:{x:add(200,'value',mul('pad','pad'))}})];
  const deck=normalize({title:'Tracks',ease:'linear',scenes:[
    {title:'Square',derive:{value:mul('u','u')},steps:[{nodes,params:{u:0,pad:2}}]},
    {title:'Cube',derive:{value:mul('u','u','u')},steps:[{
      nodes,carryParams:['u'],duration:2000,params:{u:4,pad:10},
      beats:[{at:.5,nodes,params:{u:2,pad:8},timeline:{tracks:[
        {target:'@param.u',from:200,to:800,keys:[[400,.5],[500,.5],[600,.25]]},
        {target:'point',from:200,to:600}
      ]}}],
      timeline:{tracks:[{target:'@param.u',from:250,to:750}]}
    }]}
  ]});
  await page.setContent(await bundle(deck));
  const samples=await page.evaluate(async()=>{
    await window.motionDeckReady;
    motionDeck.go(1,0);
    return [.05,.15,.2,.25,.3,.4,.5,.625,.75,.875,1,.15].map(t=>{
      motionDeck.seek(t);
      const {u,pad,value}=motionDeck.values;
      return [u,pad,value,+document.querySelector('[data-id="point"]').getAttribute('cx')];
    });
  });
  for(const [i,[u,pad,value,x]] of samples.entries()){
    const expected=[0,.5,1,1,.5,2,2,2,3,4,4,.5][i],blend=[0,.25,.5,.75,1,1,1,1,1,1,1,.25][i];
    assert.equal(u,expected);
    assert.equal(value,u**3);
    assert.equal(pad,[8,8,8,8,8,8,8,8.5,9,9.5,10,8][i]);
    const start=u**2+2**2,end=u**3+pad**2;
    assert.equal(x,200+(1-blend)*start+blend*end);
  }
});

test('an explicit moving input keeps separate fading marks live without a shared ID',async t=>{
  const page=await open(t);
  const dot=id=>circle(id,0,400,10,{bind:{x:expr.mul(100,'u','u')}});
  const deck=normalize({title:'Fade',ease:'linear',scenes:[
    {bare:true,title:'A',steps:[{nodes:[dot('old')],params:{u:0}}]},
    {bare:true,title:'B',steps:[{nodes:[dot('new')],params:{u:2},carryParams:['u']}]}
  ]});
  await page.setContent(await bundle(deck));
  const samples=await page.evaluate(async()=>{
    await window.motionDeckReady;
    return [[.25,'old'],[.75,'new']].map(([t,id])=>{
      motionDeck.go(1,0,t);
      return [motionDeck.values.u,+document.querySelector('[data-id="'+id+'"]').getAttribute('cx')];
    });
  });
  assert.deepEqual(samples,[[.5,25],[1.5,225]]);
});
