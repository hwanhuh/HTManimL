import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {circle} from '../skills/htmaniml/scripts/lib/shapes.mjs';

const pose=x=>({nodes:[circle('dot',x,450,30)]});
const beats=[.2,.5,.8].map(at=>({at,...pose(100+500*at)}));
const deck=normalize({title:'Player events',appearance:'auto',languages:['en','ko'],scenes:[
  {title:'Start',steps:[pose(100)]},
  {title:'Move',steps:[
    // One tick crosses all three beats. The long step leaves time for interaction.
    {...pose(600),duration:1,beats},
    {...pose(1100),duration:30000,beats:[{at:.5,...pose(850)}]},
    {...pose(100),duration:0,cutReason:'Reset the dot.'}
  ]}
]});
const types=events=>events.map(e=>e.type);
const marks=events=>events.filter(e=>e.type!=='progress'||e.progress===0||e.progress===1)
  .map(e=>[e.type,e.progress,e.beatIndex]);

test('player events follow the transport and the incoming step clock',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'htmaniml-events-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const file=join(dir,'events.html');
  const html=await bundle(deck);
  await writeFile(file,html);
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  // Observe even the initial hash restoration, before an ordinary subscriber
  // installed after motionDeckReady could see events.
  await page.addInitScript(()=>{
    window.events=[];
    Object.defineProperty(window,'motionDeck',{configurable:true,set(api){
      Object.defineProperty(window,'motionDeck',{value:api,configurable:true,writable:true});
      for(const type of ['stepenter','stepcomplete','beatenter','beatcomplete','progress','replay',
        'pause','resume','cancel','seek','scrub'])api.on(type,event=>events.push(event));
    }});
  });
  const open=async suffix=>{
    await page.goto(pathToFileURL(file).href+suffix);
    await page.evaluate(async()=>{await window.motionDeckReady});
  };
  const take=()=>page.evaluate(()=>events.splice(0));
  const stop=()=>page.waitForFunction(()=>!motionDeck.running);
  await t.test('real clicks and reverse keys deliver every boundary once, in order',async()=>{
    await open('');
    assert.deepEqual((await take()).map(e=>[e.type,e.source,e.silent]),[['seek','hash',true]]);
    await page.click('#next');
    await stop();
    const forward=await take();
    assert.deepEqual(marks(forward),[
      ['stepenter',0,null],['beatenter',0,0],['beatcomplete',.2,0],['beatenter',.2,1],
      ['beatcomplete',.5,1],['beatenter',.5,2],['beatcomplete',.8,2],['progress',1,null],['stepcomplete',1,null]
    ]);
    assert.ok(forward.every(e=>e.sceneIndex===1&&e.stepIndex===0&&e.direction===1&&!e.silent&&
      e.action==='next'&&e.source==='controls'&&e.rate===1&&e.duration===1&&!e.paused));
    await page.keyboard.press('ArrowLeft');
    await stop();
    const reverse=await take();
    assert.deepEqual(marks(reverse),[
      ['stepenter',1,null],['beatenter',.8,2],['beatcomplete',.5,2],['beatenter',.5,1],
      ['beatcomplete',.2,1],['beatenter',.2,0],['beatcomplete',0,0],['progress',0,null],['stepcomplete',0,null]
    ]);
    assert.ok(reverse.every(e=>e.sceneIndex===1&&e.direction===-1&&e.silent&&e.action==='prev'&&e.source==='keyboard'));
    assert.equal(await page.evaluate(()=>motionDeck.sceneIndex),0);
  });
  await t.test('direct entry, autoplay, review sampling and redraws cannot trigger effects',async()=>{
    await open('?replay=1#scene=2&step=1');
    await stop();
    const auto=await take();
    assert.deepEqual(types(auto).slice(0,3),['seek','replay','stepenter']);
    assert.ok(auto.every(e=>e.silent&&e.source==='hash'));
    await page.evaluate(()=>{location.hash='scene=2&step=2&at=0.3'});
    await page.waitForFunction(()=>motionDeck.progress===.3);
    assert.deepEqual((await take()).map(e=>[e.type,e.source,e.progress,e.paused,e.silent]),[['seek','hash',.3,true,true]]);
    await page.evaluate(()=>{
      motionDeck.go(1,0,.1);
      for(const t of [.9,.1,1])motionDeck.seek(t);
      motionDeck.setTheme('dark');motionDeck.setLanguage('ko');motionDeck.timeline(true);
    });
    await page.setViewportSize({width:1150,height:780});
    const samples=await take();
    assert.deepEqual(samples.map(e=>e.progress),[.1,.9,.1,1]);
    assert.ok(samples.every(e=>e.type==='seek'&&e.source==='api'&&e.silent&&e.direction===0));
    await page.keyboard.press('[');
    await page.click('.score-beat:nth-child(2)');
    await page.locator('#seek').press('ArrowRight');
    const scrub=await take();
    assert.deepEqual(scrub.map(e=>e.source),['keyboard','timeline','controls']);
    assert.ok(scrub.every(e=>e.type==='scrub'&&e.silent&&e.direction===0));
    await page.evaluate(()=>motionDeck.resume());
    await stop();
    const tail=await take();
    assert.equal(tail[0].type,'resume');
    assert.ok(tail.every(e=>e.silent&&e.action==='resume'));
    assert.deepEqual(tail.filter(e=>e.type==='beatenter').map(e=>e.beatIndex),[1,2]);
  });
  await t.test('pause/resume preserves a run, replay interrupts it, seek cancels it and skip snaps',async()=>{
    // Start outside the preceding autoplay URL and its open timeline.
    await open('');
    const log=await page.evaluate(()=>{
      motionDeck.go(1,0);events.length=0;
      motionDeck.next();motionDeck.pause();motionDeck.pause();motionDeck.resume();motionDeck.resume();
      motionDeck.replay();motionDeck.seek(.4);
      return events.splice(0);
    });
    assert.deepEqual(types(log),['stepenter','beatenter','pause','resume','cancel','replay','stepenter','beatenter','cancel','seek']);
    assert.ok(log[2].paused&&!log[3].paused);
    assert.deepEqual(log.filter(e=>e.type==='cancel').map(e=>e.action),['replay','seek']);
    assert.ok(log.slice(5,8).every(e=>!e.silent&&e.action==='replay'));
    await page.evaluate(()=>{motionDeck.replay();motionDeck.next()});
    const skip=await take();
    assert.deepEqual(types(skip),['replay','stepenter','beatenter','stepcomplete']);
    assert.equal(skip.at(-1).action,'skip');
    assert.equal(skip.at(-1).silent,true);
    await page.click('#stage');
    const cut=await take();
    assert.deepEqual(types(cut),['stepenter','stepcomplete']);
    assert.ok(cut.every(e=>e.silent&&e.source==='stage'&&e.duration===0));
  });
  await t.test('a paused playhead stays fixed across frames and resumes the same beat',async()=>{
    const held=await page.evaluate(async()=>{
      motionDeck.go(1,1,.25);
      motionDeck.resume();
      events.length=0;
      motionDeck.pause();
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      return {at:motionDeck.progress,running:motionDeck.running,events:events.splice(0)};
    });
    assert.equal(held.at,.25);
    assert.equal(held.running,false);
    assert.deepEqual(types(held.events),['pause']);
    await page.evaluate(()=>motionDeck.resume());
    await page.waitForFunction(()=>motionDeck.progress>.25);
    const resumed=await page.evaluate(()=>{
      motionDeck.pause();
      return events.splice(0);
    });
    assert.equal(resumed[0].progress,.25);
    assert.equal(resumed[0].type,'resume');
    assert.equal(resumed.at(-1).type,'pause');
    assert.ok(resumed.length>=3&&resumed.slice(1,-1).every(e=>e.type==='progress'&&e.progress>.25));
  });
  await t.test('reversing mid-beat preserves position and does not start fresh effects',async()=>{
    await page.evaluate(()=>{
      motionDeck.go(1,1,.3);
      events.length=0;
      motionDeck.prev();motionDeck.next();motionDeck.prev();motionDeck.prev();
    });
    const log=await take();
    assert.deepEqual(types(log),['stepenter','beatenter','cancel','stepenter','beatenter',
      'cancel','stepenter','beatenter','stepcomplete']);
    assert.deepEqual(log.filter(e=>e.type==='stepenter').map(e=>e.direction),[-1,1,-1]);
    assert.ok(log.every(e=>e.silent&&e.stepIndex===1));
    assert.ok(log.slice(0,-1).every(e=>e.progress===.3));
    assert.equal(log.at(-1).progress,0);
  });
  await t.test('visibility and the contents dialog suspend playback without retriggering it',async()=>{
    await page.evaluate(()=>{
      motionDeck.go(1,1);motionDeck.replay();
      for(const hidden of [true,true,false,false]){
        Object.defineProperty(document,'hidden',{configurable:true,value:hidden});
        document.dispatchEvent(new Event('visibilitychange'));
      }
      delete document.hidden;
    });
    const held=await take();
    assert.deepEqual(held.slice(-2).map(e=>[e.type,e.source,e.paused]),[['pause','visibility',true],['resume','visibility',false]]);
    await page.keyboard.press('o');
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>motionDeck.running);
    await page.keyboard.press('o');
    await page.locator('#toc button').first().click();
    const toc=(await take()).filter(e=>e.type!=='progress');
    assert.deepEqual(types(toc),['pause','resume','pause','cancel','seek']);
    assert.ok(toc.every(e=>e.source==='contents'&&e.silent));
  });
  await t.test('reduced motion skips beats, explicit replay works and changing the preference stops play',async()=>{
    await page.evaluate(()=>{motionDeck.go(0);events.length=0});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.keyboard.press('ArrowRight');
    const reduced=await take();
    assert.deepEqual(types(reduced),['stepenter','stepcomplete']);
    assert.ok(reduced.every(e=>e.silent));
    await page.keyboard.press('r');
    await stop();
    const replay=await take();
    assert.equal(replay[0].type,'replay');
    assert.ok(replay.every(e=>e.source==='keyboard'&&!e.silent));
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.evaluate(()=>motionDeck.next());
    await page.emulateMedia({reducedMotion:'reduce'});
    await stop();
    const end=(await take()).at(-1);
    assert.deepEqual([end.type,end.action,end.source,end.silent],['stepcomplete','skip','reduced',true]);
  });
  await t.test('isolates failures, unsubscribes, and drops stale events after nested navigation',async()=>{
    const result=await page.evaluate(async()=>{
      const reports=[],received=[];
      const original=console.error;
      console.error=(message,error)=>reports.push(error.message);
      const a=motionDeck.on('seek',()=>{throw Error('sync')});
      const b=motionDeck.on('seek',async()=>{throw Error('async')});
      const off=motionDeck.on('seek',e=>received.push(Object.isFrozen(e)));
      motionDeck.go(1,0);
      await Promise.resolve();
      console.error=original;
      a();b();off();off();
      motionDeck.seek(.25);
      const leave=motionDeck.on('stepenter',()=>motionDeck.go(0));
      motionDeck.replay();
      leave();
      return {reports,received};
    });
    assert.deepEqual(result,{reports:['sync','async'],received:[true]});
    assert.deepEqual(types(await take()),['seek','seek','replay','stepenter','cancel','seek']);
    assert.equal(await page.evaluate(()=>motionDeck.running),false);
  });
  await t.test('the reference example gates optional effects and still paints while muted',async()=>{
    const guide=await readFile('skills/htmaniml/references/events.md','utf8');
    const extension=guide.split('```js')[1].split('```')[0];
    const example=join(dir,'example.html');
    await writeFile(example,await bundle(deck,{extension}));
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.goto(pathToFileURL(example).href+'#scene=2&step=2');
    const result=await page.evaluate(()=>{
      const pulses=[],meter=document.querySelector('progress');
      let armed=false;
      Object.defineProperty(navigator,'userActivation',{get:()=>({hasBeenActive:armed})});
      navigator.vibrate=ms=>{pulses.push(ms);return true};
      motionDeck.replay();motionDeck.seek(.25);
      const before=pulses.slice();
      armed=true;
      motionDeck.replay();motionDeck.pause();
      motionDeck.replay();document.querySelector('input[type=checkbox]').click();
      motionDeck.replay();motionDeck.seek(.75);
      const right=meter.value;
      motionDeck.seek(.25);
      return {before,pulses,right,left:meter.value};
    });
    assert.deepEqual(result,{before:[],pulses:[40,0,40,0],right:.75,left:.25});
  });
  assert.deepEqual(errors,[]);
});
