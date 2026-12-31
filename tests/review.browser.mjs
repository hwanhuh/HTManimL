import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readDeck,normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {screenChecks} from '../skills/htmaniml/scripts/lib/screen-checks.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {grid,strip} from '../skills/htmaniml/scripts/lib/primitives.mjs';
import {readFile} from 'node:fs/promises';

test('intermediate evidence',async t=>{
  const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader']});
  t.after(()=>browser.close());
  async function open(deck){
    const p=await browser.newPage({viewport:{width:1280,height:820},offline:true});
    await p.setContent(await bundle(deck));
    await p.evaluate(()=>window.motionDeckReady);
    return p;
  }
  await t.test('a late cell can obscure an earlier label without a text collision',async()=>{
    const values=Array.from({length:12},(_,i)=>i),options={cell:82,gap:8,values};
    const p=await open(normalize({title:'Test',scenes:[{title:'Unpack',steps:[
      {nodes:[grid('t',624,351,3,4,options)]},
      {nodes:[strip('t',264,442,values,{...options,spread:.22})]}
    ]}]}));
    await p.evaluate(()=>{motionDeck.go(0,1);motionDeck.seek(.55)});
    assert.ok((await p.evaluate(screenChecks,{t:.55})).includes('label covered: t-3-label by t-4'));
    await p.close();
    const doc=await readFile('skills/htmaniml/references/primitives.md','utf8');
    const snippet=doc.split('```js\n')[1].split('```')[0];
    const {default:draw}=await import('data:text/javascript,'+encodeURIComponent(
      'export default (grid,strip)=>{'+snippet+';return steps}'));
    const staged=await open(normalize({title:'Test',scenes:[{title:'Unpack',steps:draw(grid,strip)}]}));
    await staged.evaluate(()=>motionDeck.go(0,1));
    const covered=await staged.evaluate(()=>{
      const q=id=>document.querySelector('[data-id="'+id+'"]').getBoundingClientRect();
      let hits=0;
      for(let i=0;i<=200;i++){
        motionDeck.seek(i/200);
        const cells=Array.from({length:12},(_,j)=>q('t-'+j));
        cells.forEach((_,j)=>{
          const b=q('t-'+j+'-label');
          if(cells.slice(j+1).some(a=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom))hits++;
        });
      }
      return hits;
    });
    assert.equal(covered,0);
    await staged.close();
  });
  await t.test('position, word and moving term defects are observable independently',async()=>{
    const page=await browser.newPage();
    await page.setContent(`<div id="stage"><svg width="500" height="300">
      <text data-id="title"><tspan x="10" y="25">first</tspan><tspan x="12" y="25">last</tspan></text>
      <svg data-id="eq" data-formula="transition"><path data-match="1-3" d="M20 40H50V60H20Z"/><path data-match="3-1" d="M25 40H55V60H25Z"/></svg>
      <text data-id="safe" font-size="102" dominant-baseline="central"><tspan x="10" y="100">Quad</tspan><tspan x="10" y="215">remeshing</tspan></text>
      <text data-id="tight" font-size="102" dominant-baseline="central"><tspan x="10" y="100">Quad</tspan><tspan x="10" y="125">remeshing</tspan></text>
      <circle data-id="dot" r="10" cy="150"/></svg></div>`);
    await page.evaluate(()=>{window.motionDeck={seek:t=>document.querySelector('circle').setAttribute('cx',t<.5?50:400)}});
    const flags=await page.evaluate(screenChecks,{t:.5,probe:true});
    assert.deepEqual(flags,['overlapping words: title','crossing terms: eq','overlapping words: tight','position jump: dot']);
    await page.close();
  });
  await t.test('lens, camera distance and actual rim separation stay in sync',async()=>{
    const page=await open(await readDeck('skills/htmaniml/examples/dolly.mjs'));
    const read=()=>page.evaluate(()=>{
      const el=id=>document.querySelector('[data-id="'+id+'"]');
      const camera=el('studio')._current.camera;
      const read=id=>Number(el(id).textContent.match(/\d+(\.\d+)?/)[0]);
      const span=Math.abs(el('rim1').getAttribute('cy')-el('rim-1').getAttribute('cy'));
      return [[read('distance'),read('lens-angle'),read('fraction')],
        [+camera.distance.toFixed(2),+camera.fov.toFixed(1),+(100*span/el('studio')._current.h).toFixed(1)]];
    });
    for(const j of [2,4,5])for(const t of [.21,.49,.52,.83,1]){
      await page.evaluate(([j,t])=>{motionDeck.go(0,j);motionDeck.seek(t)},[j,t]);
      const [shown,measured]=await read();
      assert.deepEqual(shown,measured);
    }
    const {x,y}=await page.locator('canvas').boundingBox();
    await page.mouse.move(x+90,y+90);await page.mouse.down();await page.mouse.move(x+160,y+280);await page.mouse.up();
    const [shown,measured]=await read();
    assert.deepEqual(shown,measured);
    assert.notEqual(shown[2],53.8);
    await page.close();
  });
  await t.test('kernel labels use TeX, and multiplication follows the reduction',async()=>{
    const page=await open(await readDeck('skills/htmaniml/examples/kernel-fusion.mjs'));
    await page.evaluate(()=>{motionDeck.go(4,1);motionDeck.seek(.60)});
    const find=id=>page.locator('[data-id="'+id+'"]');
    for(const id of ['value-3','r-value'])assert.ok(await find(id).locator('path').count());
    assert.ok(Number(await find('r-value').getAttribute('opacity'))>.85);
    assert.equal(Number(await find('scaled-3').getAttribute('opacity')),0);
    await page.evaluate(()=>motionDeck.seek(1));
    assert.ok(await find('scaled-3').locator('path').count());
    await page.close();
  });
});

test('a repeated review replaces only the previous captures and reports a failed rerun',async t=>{
  const {review}=await import('../skills/htmaniml/scripts/lib/review.mjs');
  const {mkdtemp,writeFile,rm,readdir}=await import('node:fs/promises');
  const {join}=await import('node:path');
  const {tmpdir}=await import('node:os');
  const dir=await mkdtemp(join(tmpdir(),'review-regression-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const file=join(dir,'demo.html'),out=join(dir,'review');
  const report=async()=>JSON.parse(await readFile(join(out,'report.json'),'utf8'));
  const build=async scenes=>writeFile(file,await bundle(normalize({title:'Review',scenes})));
  const frame=x=>({nodes:[{type:'circle',id:'ball',x,y:350,r:100,fill:'$accent'}]});
  const first={title:'Start',steps:[frame(300),frame(450)]};
  await build([first,{title:'Finish',steps:[frame(500),frame(550)]}]);
  await review(file,out,{midpoints:true,strict:true});
  const previous=await report();
  assert.ok(previous.outputs.includes('bridges-1.png'));
  assert.ok(previous.outputs.includes('sheet-2.png'));
  await writeFile(join(out,'99-99.png'),'mine');
  await assert.rejects(review(file,out,{lang:'ko'}),/Language unavailable/);
  assert.equal((await report()).status,'failed');
  await build([first]);
  await review(file,out,{strict:true});
  assert.deepEqual((await readdir(out)).sort(),['01-01.png','01-02.png','99-99.png','report.json','sheet-1.png']);
  assert.equal(await readFile(join(out,'99-99.png'),'utf8'),'mine');
  assert.equal((await report()).frames.length,2);
});

test('the online softmax readout follows the bars through both operations',async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const p=await browser.newPage({reducedMotion:'reduce'});
  await p.setContent(await bundle(await readDeck('examples/flash-attention.mjs')));
  await p.evaluate(()=>window.motionDeckReady);
  for(const [step,time,prompt] of [[1,.61,/Halve/],[2,.525,/Add A and B/]]){
    const [message,values]=await p.evaluate(([step,t])=>{
      motionDeck.go(4,step);
      motionDeck.seek(t);
      const mark=id=>document.querySelector('[data-id="'+id+'"]');
      return [mark('what').textContent,['l','u'].map((k,i)=>{
        const width=part=>+mark('total-'+part+'-'+k).getAttribute('width');
        return [+mark('sum-'+k).textContent,(width('A')+width('B'))/(i?52.75:211)];
      })];
    },[step,time]);
    assert.match(message,prompt);
    for(const [total,visual] of values)assert.ok(Math.abs(total-visual)<.051,'stale total '+total+' for bar '+visual);
  }
});
