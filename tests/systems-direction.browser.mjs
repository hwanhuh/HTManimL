import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';

test('the systems examples preserve identity, units and reveal order when scrubbed',async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage();
  const load=async file=>{
    await page.setContent(await bundle(await readDeck(file)));
    await page.evaluate(()=>window.motionDeckReady);
  };
  await t.test('a byte returns to its column and the block address follows the prefix count',async()=>{
    await load('examples/bf16-triton.mjs');
    const report=await page.evaluate(()=>{
      const d=motionDeck;
      const get=id=>document.querySelector('[data-id="'+id+'"]');
      const box=id=>{
        const el=get(id),n=k=>Number(el.getAttribute(k));
        return [n('x')+n('width')/2,n('y')+n('height')/2,get(id+'-v').textContent];
      };
      const row=()=>Array.from({length:8},(_,i)=>[box('hi'+i),box('lo'+i)]);
      d.go(1,0);const source=row();
      d.go(2,2);
      const path=Array.from({length:41},(_,i)=>i/40);
      const literals=[...path,...path.toReversed()].map(at=>{
        d.seek(at);
        return [box('hi2'),box('hi5')];
      });
      d.go(2,3);const decoded=row();
      d.go(3,0);const early=!!get('absolute5');
      d.go(3,1);
      const visible=id=>Number(get(id)?.getAttribute('opacity'))>.5;
      const address=[.63,.77,1].map(at=>{
        d.seek(at);return ['span-count1','starts','absolute5'].map(visible);
      });
      return {source,decoded,literals,early,address};
    });
    assert.deepEqual(report.decoded,report.source);
    for(const [a,b] of report.literals){
      assert.equal(a[2],'41');assert.equal(b[2],'40');
      assert.ok(b[0]-a[0]>=118,'the two literals must never collide');
    }
    assert.deepEqual(report.literals,report.literals.toReversed());
    assert.equal(report.early,false);
    assert.deepEqual(report.address,[[true,false,false],[true,true,false],[true,true,true]]);
  });
  await t.test('the gap measures the difference in seconds independently of launch counts',async()=>{
    await load('examples/fusion-story.mjs');
    const report=await page.evaluate(()=>{
      const d=motionDeck,get=id=>document.querySelector('[data-id="'+id+'"]');
      d.go(8,1);
      const edge=i=>['x','width'].reduce((n,k)=>n+Number(get('runtime-'+i).getAttribute(k)),0);
      const span=get('saved-span'),a=span.getPointAtLength(0),b=span.getPointAtLength(span.getTotalLength());
      const percent=get('time-percent').textContent;
      const endpoints=[a.x,b.x],bars=[edge(1),edge(0)];
      const samples=[.49,.68,.8,1,.49].map(at=>{
        d.seek(at);
        return ['saved-span','elapsed','time-percent','totals'].map(id=>Number(get(id)?.getAttribute('opacity'))>.5);
      });
      return {endpoints,bars,percent,samples};
    });
    report.bars.forEach((x,i)=>assert.ok(Math.abs(x-report.endpoints[i])<.1));
    assert.equal(report.percent,'−22.3%');
    assert.deepEqual(report.samples,[[false,false,false,false],[true,true,false,false],
      [true,true,true,false],[true,true,true,true],[false,false,false,false]]);
  });
  await t.test('the highlighted transfers are the removed reads and writes',async()=>{
    await load('skills/htmaniml/examples/kernel-fusion.mjs');
    const selected=await page.evaluate(()=>{
      const get=id=>document.querySelector('[data-id="'+id+'"]');
      return ['removed-read','removed-all'].map((id,k)=>{
        motionDeck.go(5,k);
        const box=get(id).getBBox();
        return [...document.querySelectorAll('[data-id^="past"][data-id$="-stripe-0"]')].filter(e=>{
          const r=e.getBBox();
          return r.x>box.x&&r.x<box.x+box.width&&r.y>box.y&&r.y<box.y+box.height;
        }).map(e=>e.dataset.id);
      });
    });
    assert.deepEqual(selected,[['past1-read-again-stripe-0'],
      ['past0-write-z-stripe-0','past0-read-z-stripe-0','past0-read-again-stripe-0']]);
  });
});
