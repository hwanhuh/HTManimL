import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readings} from '../skills/htmaniml/references/recipes/sensor.mjs';
import {normalize,readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {expr} from '../skills/htmaniml/scripts/lib/bindings.mjs';
import {math,text,numberText} from '../skills/htmaniml/scripts/lib/shapes.mjs';

async function open(t,data){
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({colorScheme:'light',reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  t.after(()=>assert.deepEqual(errors,[]));
  await page.setContent(await bundle(data));
  await page.evaluate(async()=>{await window.motionDeckReady});
  return page;
}

test('1,000 sensor readings agree with independent prefix counts and means across seeks and palette changes',async t=>{
  const deck=await readDeck('skills/htmaniml/references/recipes/sensor.mjs');
  assert.equal(deck.programs.length,1);
  assert.equal(deck.scenes[0].steps[2].expect.length,20);
  const page=await open(t,deck);
  const {samples,repeat,variants}=await page.evaluate(()=>{
    const get=id=>document.querySelector('[data-id="'+id+'"]');
    const frame=()=>({
      at:motionDeck.progress,values:motionDeck.values,theme:motionDeck.theme,lang:motionDeck.lang,
      mean:get('mean').textContent,count:parseInt(get('samples').textContent),label:get('status').textContent,
      opacity:+get('status').getAttribute('opacity'),
      bars:Array.from({length:8},(_,i)=>['y','height'].map(k=>+get('bin'+i).getAttribute(k))),
      x:['x1','x2'].map(k=>+get('meanLine').getAttribute(k)).concat(+get('meanTip').getAttribute('cx')),
      paints:['mean','status','meanTip','meanLine'].map(id=>get(id).getAttribute(id==='meanLine'?'stroke':'fill'))
    });
    const seek=(step,at)=>{motionDeck.go(0,step,at);return {step,...frame()}};
    const first=seek(2,.5),times=[0,.499999,.5,.500001,1];
    const samples=[first,...times.map(at=>seek(2,at)),...times.reverse().map(at=>seek(2,at))];
    let seed=42;
    for(let i=0;i<100;i++){
      seed=(Math.imul(1103515245,seed)+12345)>>>0;
      samples.push(seek(i%2?1:3,seed/2**32));
    }
    const repeat=seek(2,.5);
    const variants=[];
    for(const [lang,theme] of [['ko','light'],['ko','dark'],['en','dark'],['en','light']]){
      motionDeck.setLanguage(lang);motionDeck.setTheme(theme);
      variants.push({step:2,...frame()});
      motionDeck.seek(.499999);variants.push({step:2,...frame()});
      motionDeck.seek(.5);
    }
    return {samples,repeat,variants};
  });
  assert.deepEqual(samples[0],repeat);
  assert.deepEqual(samples.slice(1,6),samples.slice(6,11).reverse());
  const data=readings(),stops=[300,598,599,1000];
  assert.equal(data.length,1000);
  for(const f of [...samples,...variants]){
    const count=Math.round(stops[f.step-1]+(stops[f.step]-stops[f.step-1])*f.at);
    const prefix=data.slice(0,count),sum=prefix.reduce((a,b)=>a+b,0);
    const mean=Math.round(sum/count)/100,hot=Number(mean>=27);
    const color=(f.theme==='light'?['#08765e','#b84d20']:['#72d6b9','#ffa56e'])[hot];
    const label=(f.lang==='en'?['Below 27 °C','At least 27 °C']:['27 °C 미만','27 °C 이상'])[hot];
    assert.equal(f.count,count);
    assert.equal(f.mean,mean.toFixed(2)+' °C');
    assert.equal(f.opacity,1);
    assert.equal(f.label,label);
    assert.equal(f.values.status,label);
    assert.equal(f.values.ink,color);
    assert.equal(f.values.shown,mean);
    assert.equal(f.values.band,hot);
    assert.deepEqual(f.paints,Array(4).fill(color));
    for(const x of f.x)assert.ok(Math.abs(x-(170+111*(mean-23)))<1e-7);
    f.bars.forEach(([y,h],i)=>{
      const freq=prefix.filter(v=>v>=2300+i*100&&v<2400+i*100).length;
      assert.ok(Math.abs(h-freq*1.85)<1e-7);
      assert.ok(Math.abs(y+h-700)<1e-7);
    });
  }
  await page.keyboard.press('t');
  await page.locator('.score-inputs select').selectOption('status');
  assert.match(await page.locator('.score-inputs span').textContent(),/index = 598.*status = At least 27/);
});

test('a lone bound label switches without a dissolve, opacity dip, markup or implicit inline math',async t=>{
  const literal='</script><script>window.injected=true</script> $x$';
  const nodes=[text('only',200,200,'',{bind:{text:expr.choose(expr.bucket('v',[.5]),['cold',literal])}})];
  const page=await open(t,normalize({title:'Label',inlineMath:true,ease:'linear',
    scenes:[{title:'Choice',steps:[0,1].map(v=>({nodes,params:{v}}))}]}));
  const result=await page.evaluate(()=>{
    motionDeck.go(0,1);
    return [.4999,.5,.5001,.4999].map(t=>{
      motionDeck.seek(t);
      const labels=document.querySelectorAll('[data-id="only"]');
      return [labels.length,labels[0].textContent,+labels[0].getAttribute('opacity'),
        !!window.injected,!!labels[0].querySelector('script,svg')];
    });
  });
  assert.deepEqual(result,['cold',literal,literal,'cold'].map(s=>[1,s,1,false,false]));
});

test('palette choices drive formula ink and inline numberText through independent node holds',async t=>{
  const nodes=[
    math('formula',110,240,'x^2',{bind:{fill:'ink'}}),
    numberText('value',110,340,0,{prefix:'$x=$ ',precision:2,bind:{number:'shown',fill:'ink'}})
  ];
  const derive={shown:expr.fixed('x',2),ink:expr.paint(expr.bucket('shown',[0]),['#123','none'])};
  const data=normalize({title:'Formula',inlineMath:true,appearance:{'#112233':['#123456','#fedcba']},ease:'linear',
    scenes:[{title:'Test',derive,steps:[{nodes,params:{x:-.008}},{nodes,params:{x:0},duration:1000,
      timeline:{tracks:[{target:'value',from:900},{target:'formula',from:900}]}}]}]});
  const page=await open(t,data);
  const frames=await page.evaluate(()=>{
    const get=id=>document.querySelector('[data-id="'+id+'"]');
    motionDeck.go(0,1);
    return [['light',.2],['dark',.2],['dark',.5],['light',.2]].map(([theme,at])=>{
      motionDeck.setTheme(theme);motionDeck.seek(at);
      return [get('formula').getAttribute('color'),get('value').getAttribute('fill'),
        get('value').querySelector('svg').getAttribute('color'),get('value').textContent.trim()];
    });
  });
  const expected=(ink,digits)=>[ink,ink,ink,digits];
  assert.deepEqual(frames,[expected('#123456','-0.01'),expected('#fedcba','-0.01'),
    expected('none','0.00'),expected('#123456','-0.01')]);
});
