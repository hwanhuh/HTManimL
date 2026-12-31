import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';

test('fusion has presenter stops, intact transfer counts and three ordered Q/K stages',async t=>{
  const deck=await readDeck('examples/fusion-story.mjs');
  assert.deepEqual(deck.scenes.map(s=>s.steps.length),[1,4,1,1,2,1,1,1,2]);
  const cut=deck.scenes[8].steps[0];
  assert.equal(cut.duration,0);
  assert.match(cut.cutReason,/entire 3D model/);
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({reducedMotion:'reduce'});
  await page.setContent(await bundle(deck));
  await page.evaluate(async()=>{await motionDeckReady;motionDeck.go(1)});
  for(const [key,order] of [['ArrowRight',[0,1,2]],['ArrowLeft',[1,0]]])for(const i of order){
    await page.keyboard.press(key);
    const stop=await page.evaluate(i=>{
      const get=id=>document.querySelector('[data-id="'+id+'"]');
      return [motionDeck.sceneIndex,motionDeck.stepIndex,get('call-'+i).getAttribute('font-weight'),
        !!get('trace-'+i+'-datum'),get('@caption').textContent.trim().length>0];
    },i);
    assert.deepEqual(stop,[1,i+1,'750',true,true]);
  }
  for(const lang of ['en','ko'])for(const mode of ['light','dark']){
    const result=await page.evaluate(([lang,mode])=>{
      motionDeck.setLanguage(lang);motionDeck.setTheme(mode);motionDeck.go(2);
      const find=id=>document.querySelector('[data-id="'+id+'"]');
      const visible=id=>+(find(id)?.getAttribute('opacity')||0);
      // Check the displayed glyphs, not just the target TeX string. Never
      // permit a partial equation or two overlapping cost expressions.
      const times=Array.from({length:201},(_,i)=>i/200);
      const seen=new Set();
      for(const at of [...times,...times.toReversed()]){
        motionDeck.seek(at);
        const ids=['ledger','fused-ledger'].filter(id=>visible(id)>0);
        if(ids.length>1)throw Error('overlapping costs at '+at);
        if(!ids.length)continue;
        const mark=find(ids[0]);
        const glyphs=[...mark.querySelectorAll('[data-c]')].map(el=>parseInt(el.dataset.c,16));
        const formula=String.fromCodePoint(...glyphs).normalize('NFKC');
        if(mark.querySelector('[data-term]')||!['3(S+S)=6S','S+S=2S'].includes(formula))
          throw Error('partial cost '+formula+' at '+at);
        seen.add(formula);
      }
      motionDeck.seek(.715);
      const fixed=visible('fused-ledger');
      motionDeck.go(5);
      const order=[.70,.89].map(at=>{
        motionDeck.seek(at);
        return ['branch-0','branch-1','stage-0','stage-1','stage-2'].map(visible);
      });
      motionDeck.go(6);
      const paths=[0,1,2].map(i=>find('split-'+i).getAttribute('d'));
      motionDeck.go(7);
      return {seen:[...seen],fixed,order,paths,single:[0,1,2].map(i=>visible('split-'+i))};
    },[lang,mode]);
    assert.deepEqual(result.seen,['3(S+S)=6S','S+S=2S']);
    assert.equal(result.fixed,1);
    const [a,b]=result.order;
    assert.ok(a[0]>.95&&a[1]>.95&&a[2]>.95&&a[3]>0&&a[3]<.95&&a[4]===0);
    assert.ok(b.every(x=>x>.9));
    assert.equal(new Set(result.paths).size,3);
    assert.deepEqual(result.single,[0,1,0]);
  }
});
