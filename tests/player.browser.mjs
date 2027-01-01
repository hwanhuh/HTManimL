import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {readDeck,normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {circle,rect,link,path,text,numberText} from '../skills/htmaniml/scripts/lib/shapes.mjs';

const {chromium}=createRequire(import.meta.url)('playwright');
test('offline playback and rendering',async t=>{
  const folder=await mkdtemp(join(tmpdir(),'htmaniml-'));
  t.after(()=>rm(folder,{recursive:true,force:true}));
  const browser=await chromium.launch({headless:true});
  t.after(()=>browser.close());
  const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:1280,height:800},hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  page.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())});
  const open=async (name,deck,hash='')=>{
    const file=join(folder,name+'.html');
    await writeFile(file,await bundle(deck));
    await page.goto(pathToFileURL(file).href+hash);
  };
  const pos=()=>page.evaluate(()=>[motionDeck.sceneIndex,motionDeck.stepIndex,motionDeck.progress,motionDeck.lang]);
  const node=id=>page.locator('[data-id="'+id+'"]');
  await t.test('direct entry, substeps, reverse, scrubbing, replay, language and keyboard',async()=>{
    await open('first',await readDeck('skills/htmaniml/examples/hanoi.mjs'),'?lang=en#scene=1&step=2');
    assert.deepEqual(await pos(),[0,1,1,'en']);
    const pose=()=>node('small').evaluate(el=>[+el.getAttribute('x'),+el.getAttribute('y')]);
    assert.deepEqual(await pose(),[696,606]);
    await page.evaluate(()=>motionDeck.seek(.28));
    assert.deepEqual(await pose(),[252,256]);
    await page.evaluate(()=>motionDeck.seek(.5));
    assert.deepEqual(await pose(),[474,256]);
    await page.evaluate(()=>motionDeck.seek(.72));
    assert.deepEqual(await pose(),[696,256]);
    await page.evaluate(()=>motionDeck.seek(.5));
    assert.deepEqual(await pose(),[474,256]);
    await page.keyboard.press('ArrowLeft');
    assert.deepEqual(await pos(),[0,0,1,'en']);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('l');
    assert.deepEqual(await pos(),[0,1,1,'ko']);
    await page.reload();
    assert.deepEqual(await pos(),[0,1,1,'ko']);
    await page.evaluate(()=>{motionDeck.replay();motionDeck.pause()});
    assert.equal(await page.evaluate(()=>motionDeck.paused),true);
    await page.evaluate(()=>motionDeck.resume());
    await page.waitForFunction(()=>motionDeck.progress>.05);
    await page.keyboard.press('End');
    assert.deepEqual(await pos(),[0,3,1,'ko']);
    await page.keyboard.press('o');
    assert.equal(await page.locator('dialog').isVisible(),true);
    await page.keyboard.press('Escape');
  });
  await t.test('stable IDs interpolate across scenes with paths, pivots, ports and independent exits',async()=>{
    const pose=end=>[
      rect('fixed',500,200,100,100),
      circle('moving',end?300:100,250,20,{fill:end?'#fff':'#000',via:[200,150]}),
      circle('orbit',600,200,6,{pivot:[600,300],angle:end?180:0}),
      link('edge','moving','fixed',{gap:0}),
      path('line',end?'M 4 6 L 14 16':'M 0 0 L 10 10'),
      !end&&text('exit',150,100,'late',{delay:.75,span:.25})
    ];
    await open('second',normalize({title:'Motion',ease:'linear',scenes:[false,true].map(end=>({
      title:String(end),steps:[{nodes:pose(end)}]}))}));
    await page.evaluate(()=>{motionDeck.go(1); motionDeck.seek(.5)});
    assert.equal(await node('moving').getAttribute('cy'),'200');
    assert.equal(await node('moving').getAttribute('fill'),'#808080');
    assert.equal(await node('line').getAttribute('d'),'M 2 3 L 12 13');
    assert.equal(await node('edge').getAttribute('d'),'M 220 200 L 500 250');
    assert.equal(await node('orbit').getAttribute('transform'),'rotate(90 600 300)');
    assert.equal(await node('exit').getAttribute('opacity'),'0');
    await page.evaluate(()=>motionDeck.seek(1));
    assert.equal(await node('exit').count(),0);
  });
  await t.test('phone and landscape layouts retain stage aspect, navigation and touch',async()=>{
    for(const [width,height] of [[320,568],[390,844],[844,390],[1600,900]]){
      await page.setViewportSize({width,height});
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
      const stage=await page.locator('#stage').boundingBox();
      const nav=await page.locator('#navigation').boundingBox();
      assert.ok(Math.abs(stage.width/stage.height-16/9)<.002 && stage.width<=width+.1);
      assert.ok(nav.y+nav.height<=height+.1 && nav.y>=stage.y+stage.height-.1);
      await page.evaluate(()=>motionDeck.go(0));
      await page.touchscreen.tap(stage.x+stage.width*.8,stage.y+stage.height*.5);
      assert.deepEqual(await pos(),[1,0,1,'en']);
    }
  });
  await t.test('scrubbing reuses controls and numeric spans while preserving deep links and stops',async()=>{
    const steps=[0,100,200].map(value=>({nodes:[numberText('value',600,400,value)]}));
    await open('scrub',normalize({title:'Scrub',ease:'linear',scenes:[{title:'Counts',steps}]}),
      '#scene=1&step=2&at=0.1');
    const result=await page.evaluate(async()=>{
      await window.motionDeckReady;
      const number=document.querySelector('[data-id="value"] tspan');
      const indicator=document.querySelector('#steps .active');
      motionDeck.seek(.75);
      const middle=[number.isConnected,number.textContent,indicator.isConnected,location.hash];
      motionDeck.go(0,2,.2);
      const next=[document.querySelector('#steps :nth-child(3)').className,location.hash];
      motionDeck.seek(1);
      return [middle,next,location.hash,document.querySelector('#next').disabled];
    });
    assert.deepEqual(result,[[true,'75',true,'#scene=1&step=2&at=0.75'],
      ['active','#scene=1&step=3&at=0.2'],'#scene=1&step=3',true]);
  });
  assert.deepEqual(errors,[]);
});
