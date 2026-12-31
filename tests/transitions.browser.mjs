import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';

test('scrubbed transitions agree with their projected and spoken state', async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setContent(await bundle(await readDeck('tests/transition-fixture.mjs')));
  await page.evaluate(()=>window.motionDeckReady);
  const sample=(i,id,key,t=.5)=>page.evaluate(([i,id,key,t])=>{
    motionDeck.go(i,1);motionDeck.seek(t);
    const el=document.querySelector('[data-id="'+id+'"]');
    return key==='text'?el.textContent:key==='word'?+el.firstChild.getAttribute('x'):el.getAttribute(key);
  },[i,id,key,t]);
  await t.test('text-only counters and matched words survive the cut heuristic',async()=>{
    assert.equal(await sample(0,'number','text'),'50');
    assert.equal(await sample(3,'phrase','word'),500);
  });
  await t.test('inline math prefix keeps the numeric run live',async()=>{
    for(const t of [.25,.5,.78,.01])assert.equal(await sample(1,'n','text',t),100*t+' units');
  });
  await t.test('moving formula and connector port share one width',async()=>{
    const x=async t=>Number((await sample(4,'connect','d',t)).split(' ')[1].split(',')[0]);
    assert.ok(Math.abs(await x(.5)-await x(.4999))<.1);
  });
  await t.test('a split begins at the source path tip',async()=>{
    assert.equal(+await sample(5,'new','cx'),800);
    assert.equal(+await sample(5,'new','cy'),600);
  });
  await t.test('a paused caption cannot leak through the stage label',async()=>{
    await sample(6,'abc','cx');
    assert.doesNotMatch(await page.locator('#stage').getAttribute('aria-label'),/Delayed/);
    await sample(6,'abc','cx',.99);
    assert.match(await page.locator('#stage').getAttribute('aria-label'),/Delayed/);
  });
  await t.test('palette changes preserve orbit while paused and on a camera key',async()=>{
    for(const [step,progress] of [[1,.4],[2,1]]){
      await page.evaluate(([s,t])=>{motionDeck.go(2,s);motionDeck.seek(t)},[step,progress]);
      const el=page.locator('.scene3d');
      const {x,y}=await el.boundingBox();
      await page.mouse.move(x+90,y+90);await page.mouse.down();await page.mouse.move(x+140,y+110);await page.mouse.up();
      const orbit=await el.evaluate(e=>e._orbit);
      assert.notDeepEqual(orbit,[0,0]);
      await page.keyboard.press('d');
      assert.deepEqual(await el.evaluate(e=>e._orbit),orbit);
    }
  });
  assert.deepEqual(errors,[]);
});
