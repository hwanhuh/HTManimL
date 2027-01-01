import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';

test('fusion has presenter stops, intact transfer counts and three ordered Q/K stages',async t=>{
  const deck=await readDeck('examples/fusion-story.mjs');
  assert.deepEqual(deck.scenes.map(s=>s.steps.length),[1,4,1,1,2,1,1,1,2]);
  const benchmark=deck.scenes[8].steps[0];
  assert.notEqual(benchmark.transition,'dissolve');
  assert.equal(benchmark.beats.length,2);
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
      const early=visible('fused-ledger');
      motionDeck.seek(1);
      const fixed=visible('fused-ledger');
      motionDeck.go(5);
      const order=[.70,.89].map(at=>{
        motionDeck.seek(at);
        return ['branch-0','branch-1','stage-0','stage-1','stage-2'].map(visible);
      });
      motionDeck.go(6);
      const paths=[0,1,2].map(i=>find('split-'+i).getAttribute('d'));
      motionDeck.go(7);
      return {seen:[...seen],early,fixed,order,paths,single:[0,1,2].map(i=>visible('split-'+i))};
    },[lang,mode]);
    assert.deepEqual(result.seen,['3(S+S)=6S','S+S=2S']);
    assert.equal(result.early,0);
    assert.equal(result.fixed,1);
    const [a,b]=result.order;
    assert.ok(a[0]>.95&&a[1]>.95&&a[2]>.95&&a[3]>0&&a[3]<.95&&a[4]===0);
    assert.ok(b.every(x=>x>.9));
    assert.equal(new Set(result.paths).size,3);
    assert.deepEqual(result.single,[0,1,0]);
  }
});

test('the measured A100 workload dissolves in without morphing unrelated numbers',async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const deck=await readDeck('examples/flash-attention.mjs');
  const page=await browser.newPage();
  await page.setContent(await bundle(deck));
  await page.evaluate(()=>window.motionDeckReady);
  const i=6;
  const step=deck.scenes[i].steps[0];
  assert.ok(step.duration>=900);
  assert.equal(step.transition,'dissolve');
  const weights=await page.evaluate(i=>{
    const d=motionDeck;
    d.go(i,0);
    return [.2,.5,.8,.5,.2].map(at=>{
      d.seek(at);
      return [...document.querySelectorAll('#stage .dissolve-layer')].map(layer=>
        [Number(layer.dataset.weight),layer.querySelectorAll('[data-id]').length]);
    });
  },i);
  for(const [a,b] of weights){
    assert.ok(a[1]>0&&b[1]>0);
    assert.ok(a[0]>0&&b[0]>0&&Math.abs(a[0]+b[0]-1)<1e-6);
  }
  assert.ok(weights[0][0][0]>.8&&weights[2][0][0]<.2);
  assert.deepEqual(weights[1],weights[3]);
  assert.deepEqual(weights[0],weights[4]);
  await page.close();
});

test('the HBM row opens into the earlier round trips before the tiles stay on chip',async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage();
  await page.setContent(await bundle(await readDeck('examples/flash-attention.mjs')));
  await page.evaluate(()=>motionDeckReady);
  for(const [lang,mode] of [['en','dark'],['ko','light']]){
    const report=await page.evaluate(([lang,mode])=>{
      const d=motionDeck;
      d.setLanguage(lang);d.setTheme(mode);
      const mark=id=>document.querySelector('[data-id="'+id+'"]');
      const attr=(id,k)=>Number(mark(id)?.getAttribute(k));
      const visible=id=>attr(id,'opacity')>0;
      const layout=()=>{
        const boundary=attr('memline','y1');
        const paths=Array.from({length:4},(_,i)=>['x1','y1','x2','y2'].map(k=>attr('path'+i,k)));
        const blocks=['shadow-s-','shadow-p-','tile-s-','tile-p-'].map(prefix=>
          Array.from({length:64},(_,i)=>visible(prefix+i)?mark(prefix+i).getAttribute('d'):null));
        return {boundary,paths,blocks};
      };
      d.go(2,2);const baseline=layout();
      d.go(3,0);const fused=layout();
      d.go(7,0,0);
      const samples=[];
      for(let i=0;i<=50;i++){
        d.seek(i/50);
        const width=attr('memground','width');
        if(!visible('memname')||attr('memground','opacity')!==1)throw Error('Lost HBM at '+i);
        if(visible('measure1-0')&&visible('path0'))throw Error('Mixed benchmark and transfers at '+i);
        if(visible('io')&&['speed','val1-0','unit1'].some(visible))throw Error('Mixed units at '+i);
        if(visible('shadow-s-0')&&visible('tile-s-0'))throw Error('Matrix reused as a tile at '+i);
        samples.push(width);
      }
      const frames=[1,.4,.22,.4,1].map(at=>{d.seek(at);return layout()});
      return {frames,baseline,fused,samples};
    },[lang,mode]);
    const {frames,baseline,fused,samples}=report;
    const crossings=({paths,boundary})=>paths.filter(([,y1,,y2])=>(y1-boundary)*(y2-boundary)<0).length;
    assert.equal(crossings(baseline),4);
    assert.equal(crossings(fused),0);
    assert.ok(baseline.blocks[0].every(Boolean)&&baseline.blocks[1].every(Boolean));
    assert.ok(fused.blocks[2].every(Boolean)&&fused.blocks[3].every(Boolean));
    assert.deepEqual(frames[0],fused);
    assert.deepEqual(frames[1],baseline);
    assert.deepEqual(frames[3],baseline);
    assert.deepEqual(frames[4],fused);
    assert.ok(samples[0]<samples[6]&&samples[6]<samples[15]);
    assert.ok(samples.slice(15).every(w=>w===samples[15]));
  }
});

test('the focus outline can change roles without turning its width into a measurement',async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage();
  await page.setContent(await bundle(await readDeck('examples/fusion-story.mjs')));
  const frames=await page.evaluate(async()=>{
    await motionDeckReady;
    motionDeck.go(8,0);
    const read=id=>document.querySelector('[data-id="'+id+'"]');
    const width=id=>Number(read(id)?.getAttribute('width')||0);
    const visible=id=>Number(read(id)?.getAttribute('opacity')||0);
    return [0,.24,.4,.68,.84,1,.68,.24].map(at=>{
      motionDeck.seek(at);
      return [width('registers'),visible('fused-track')*width('fused-track'),visible('runtime-0')*width('runtime-0'),visible('latency-0'),visible('registers')];
    });
  });
  assert.equal(frames[0][0],1230);
  assert.ok(frames[1][0]>835&&frames[1][0]<1230);
  assert.ok(frames.every(f=>f[4]>.99));
  assert.deepEqual(frames[3].slice(0,2),[835,835]);
  assert.ok(frames.slice(0,4).every(f=>f[2]<=1&&f[3]===0));
  assert.ok(frames[4][2]>1&&frames[4][2]<835);
  assert.deepEqual(frames[5].slice(2,4),[835,1]);
  assert.deepEqual(frames[6],frames[3]);
  assert.deepEqual(frames[7],frames[1]);
});

test('K7 marks stay in their columns while the original bytes pack in encounter order',async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage();
  await page.setContent(await bundle(await readDeck('examples/bf16-triton.mjs')));
  const report=await page.evaluate(async()=>{
    await motionDeckReady;
    const read=id=>document.querySelector('[data-id="'+id+'"]');
    const x=id=>+read(id).getAttribute('x')+read(id).getAttribute('width')/2;
    const y=id=>+read(id).getAttribute('y');
    motionDeck.go(2,0);
    const columns=[.38,.68,.85,1,.85,.38].map(at=>{
      motionDeck.seek(at);
      return [2,5].map(i=>[x('match'+i),x('hi'+i),y('hi'+i),read('hi'+i+'-v').textContent]);
    });
    motionDeck.go(2,1);
    return {columns,pitch:[x('hi1')-x('hi0'),x('lo1')-x('lo0')],codes:[2,5].map(i=>read('tag'+i+'-v').textContent)};
  });
  const [start,dropped,moving,packed,again,reverse]=report.columns;
  for(const [k,literal] of ['41','40'].entries()){
    assert.equal(start[k][0],start[k][1]);
    assert.equal(dropped[k][0],dropped[k][1]);
    assert.ok(dropped[k][2]>start[k][2]);
    assert.ok(packed[k][1]<moving[k][1]&&moving[k][1]<dropped[k][1]);
    assert.ok(report.columns.every(pair=>pair[k][3]===literal&&pair[k][0]===start[k][0]));
  }
  assert.ok(report.columns.every(pair=>pair[0][1]<pair[1][1]));
  assert.deepEqual(again,moving);assert.deepEqual(reverse,start);
  assert.equal(report.pitch[0]/report.pitch[1],3/8);
  assert.deepEqual(report.codes,['111','111']);
});
