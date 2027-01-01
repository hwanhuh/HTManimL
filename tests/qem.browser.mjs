import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';

test('the QEM close-up keeps edge A registered and carries its evidence back to the overview',async t=>{
  const deck=await readDeck('skills/htmaniml/references/recipes/qem.mjs');
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:820}});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.goto('about:blank#scene=1&step=2&at=.41');
  await page.setContent(await bundle(deck));
  await page.evaluate(()=>window.motionDeckReady);
  const sample=(step,t)=>page.evaluate(([step,t])=>{
    if(step!=null){motionDeck.go(0,step);motionDeck.seek(t)}
    const el=id=>document.querySelector('[data-id="'+id+'"]');
    const point=id=>['cx','cy'].map(k=>Number(el(id).getAttribute(k)));
    const view=el('mesh'),[x,y]=point('mid'),[a,b]=view._project('A');
    const [u,v]=view._project('A-u'),[s,r]=view._project('A-v');
    const values=['distance','square','sum','costA','costB'].flatMap(id=>{
      const n=el(id);
      return n&&+n.getAttribute('opacity')>.5&&n.dataset.formula!=='transition'?[n.getAttribute('aria-label')]:[];
    });
    const normal=el('normal');
    return {values,mid:[x,y],error:Math.hypot(x-a,y-b),span:Math.hypot(u-s,v-r),
      draw:normal&&+normal.dataset.draw,
      transfers:motionDeck.terms.filter(t=>t.copy).map(t=>[t.fromMath,t.math,t.id])};
  },[step,t]);
  const direct=await sample();
  assert.equal(direct.draw,1);
  assert.deepEqual(direct.values,[]);
  const first=await sample(1,0),close=await sample(1,.26);
  assert.ok(close.span>3*first.span);
  assert.ok((await sample(1,.34)).draw<1);
  assert.deepEqual((await sample(1,.57)).values,['d=|0.30-0.60|=\\term{d}{0.30}']);
  assert.deepEqual((await sample(1,.67)).transfers,[['distance','square','d']]);
  assert.deepEqual((await sample(1,.88)).transfers,[['square','sum','sq']]);
  assert.match((await sample(1,1)).values[2],/=0\.54$/);
  for(const step of [1,2])for(const t of [.1,.25,.57,.94,.12]){
    const {error}=await sample(step,t);
    assert.ok(error<.1,step+' / '+t+' error '+error);
  }
  const last=await sample(2,1);
  assert.deepEqual(last.mid,first.mid);
  assert.equal(last.span,first.span);
  assert.deepEqual(last.values,['E_A=6\\cdot0.30^2=0.54','E_B=6\\cdot0.10^2=0.06']);
  await page.evaluate(()=>{motionDeck.setLanguage('ko');motionDeck.setTheme('dark')});
  assert.deepEqual(await sample(1,.41),direct);
  assert.deepEqual(await sample(2,1),last);
  assert.deepEqual(errors,[]);
});
