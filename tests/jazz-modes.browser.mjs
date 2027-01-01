import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {getPlan,midiHz} from '../examples/jazz-modes/listen.mjs';

const deck=await readDeck('examples/jazz-modes.mjs');
const extension=await readFile('examples/jazz-modes/listen.mjs','utf8');

test('both languages share the same complete score and every sound has a physical key',()=>{
  assert.deepEqual(deck.languages,['en','ko']);
  assert.equal(deck.scenes.length,7);
  assert.equal(deck.scenes.flatMap(s=>s.steps).length,27);
  let events=0;
  for(const [i,scene] of deck.scenes.entries())for(const [j,step] of scene.steps.entries()){
    const ids=new Set(step.nodes.map(n=>n.id));
    for(let n=36;n<=72;n++)assert.ok(ids.has('piano-key-'+n));
    const plan=getPlan(i+1,j+1);
    for(const value of plan.choices.length?plan.choices.map(c=>c.value):['']){
      const en=getPlan(i+1,j+1,value,'en'),ko=getPlan(i+1,j+1,value,'ko');
      assert.ok(!/[가-힣]/.test(JSON.stringify(en)));
      assert.deepEqual(en.events,ko.events);
      for(const e of en.events){
        events++;
        for(const pitch of e.pitches)assert.ok(ids.has('piano-key-'+pitch));
        for(const id of e.ids)assert.ok(ids.has(id),[i+1,j+1,id].join('/'));
      }
    }
  }
  assert.ok(events>=250);
  for(const j of [1,2,3]){
    const {events}=getPlan(6,j,'color');
    for(const [i,{pitches:[pitch]}] of events.entries()){
      const mark=deck.scenes[5].steps[j-1].nodes.find(n=>n.id==='v-2-'+i);
      assert.ok(Math.abs(mark.y-(242+(684-34*(pitch-59)-244)*.68))<.01);
    }
  }
});

test('offline listening follows explicit playback, mute, language, reverse and silent navigation',async t=>{
  const root=await mkdtemp(join(tmpdir(),'jazz-test-'));
  t.after(()=>rm(root,{force:true,recursive:true}));
  const file=join(root,'jazz.html');
  await writeFile(file,await bundle(deck,{extension}));
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:848}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    window.starts=[];
    const start=OscillatorNode.prototype.start;
    OscillatorNode.prototype.start=function(...args){
      window.starts.push(this.frequency.value);
      return start.apply(this,args);
    };
  });
  await page.goto(pathToFileURL(file).href+'?theme=dark#scene=6&step=3');
  const play=page.locator('#listening-replay'),mute=page.locator('#listening-mute');
  const state=()=>page.locator('#listening-bar').getAttribute('data-playing');
  const notes=()=>page.locator('rect.jazz-sounding[data-id^="piano-key-"]').evaluateAll(
    els=>els.map(e=>+e.dataset.id.slice(10)).sort((a,b)=>a-b));
  await play.waitFor();
  assert.equal(await state(),'false');
  assert.equal(await page.evaluate(()=>starts.length),0);
  await play.click();
  await page.waitForSelector('#stage .jazz-sounding');
  assert.deepEqual(await notes(),getPlan(6,3).events[0].pitches);
  const actual=await page.evaluate(()=>starts);
  const expected=getPlan(6,3).events.flatMap(e=>e.pitches.map(midiHz));
  assert.equal(actual.length,expected.length);
  actual.forEach((x,i)=>assert.ok(Math.abs(x-expected[i])<.001));
  await mute.click();
  assert.equal(await mute.getAttribute('aria-pressed'),'true');
  await page.selectOption('#listening-choice','color');
  await page.waitForFunction(()=>!!document.querySelector('[data-id="v-2-0"].jazz-sounding'));
  assert.deepEqual(await notes(),getPlan(6,3,'color').events[0].pitches);
  await page.evaluate(()=>motionDeck.seek(.5));
  assert.equal(await state(),'false');
  assert.deepEqual(await notes(),[]);
  await page.evaluate(()=>{motionDeck.go(5,1);motionDeck.rate=4;motionDeck.setLanguage('ko')});
  assert.equal(await play.innerText(),'듣기');
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(()=>motionDeck.progress===1&&motionDeck.stepIndex===2);
  await page.waitForSelector('#stage .jazz-sounding');
  assert.equal(await state(),'true');
  await page.keyboard.press('ArrowLeft');
  await page.waitForFunction(()=>motionDeck.progress===1&&motionDeck.stepIndex===1);
  assert.equal(await state(),'false');
  await page.setViewportSize({width:375,height:812});
  for(const lang of ['en','ko']){
    await page.evaluate(lang=>motionDeck.setLanguage(lang),lang);
    for(const [i,j] of [[1,0],[4,2],[5,2],[6,3]]){
      await page.evaluate(([i,j])=>motionDeck.go(i,j),[i,j]);
      assert.equal(await page.locator('#listening-bar').evaluate(n=>n.scrollWidth<=n.clientWidth+1),true);
    }
  }
  assert.deepEqual(errors,[]);
});
