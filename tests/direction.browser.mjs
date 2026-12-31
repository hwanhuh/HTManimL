import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {rect,text,math,circle,numberText,link} from '../skills/htmaniml/scripts/lib/shapes.mjs';
import {box3d,view3d,mesh3d} from '../skills/htmaniml/scripts/lib/space.mjs';

test('direction and renderer regressions',async t=>{
  const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader']});
  t.after(()=>browser.close());
  async function open(steps,soft=false){
    const page=await browser.newPage({viewport:{width:1600,height:957},reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    if(soft)await page.evaluate(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:get.call(this,type,...args)};
    });
    await page.setContent(await bundle(normalize({title:'Lab',inlineMath:true,ease:'linear',scenes:[{title:'Lab',steps}]})));
    await page.evaluate(()=>motionDeck.go(0,1));
    t.after(()=>assert.deepEqual(errors,[]));
    return page;
  }
  await t.test('retiring text, matched headers, counters, delayed caption, inline TeX and speed',async()=>{
    const step=i=>({
      title:i?'A shared ending':'A shared opening',caption:i?'Answer':'Question',
      subtitle:'Read $x_i$ once',
      nodes:[rect('base',125,220,1250,460),!i&&text('old',450,350,'Start'),
        numberText('counter',800,480,i?15:5,{precision:1,suffix:' min'})]
    });
    const p=await open([step(0),{...step(1),captionAt:.8}]);
    const result=await p.evaluate(()=>{
      const mark=id=>document.querySelector('[data-id="'+id+'"]');
      motionDeck.seek(.5);
      const titles=[...mark('@title').children].filter(s=>Number(s.getAttribute('opacity'))===1);
      const answer=[mark('counter').textContent,mark('@caption').getAttribute('opacity')];
      motionDeck.seek(.01);
      const front=mark('base').nextElementSibling===mark('old');
      motionDeck.timeline(true);motionDeck.rate=.25;
      return [titles.map(s=>s.textContent),answer,front,!!mark('@subtitle').querySelector('svg path'),
        document.querySelector('.score-tools').children[2].textContent];
    });
    assert.deepEqual(result,[['A','shared'],['10.0 min','0'],true,true,'0.25×']);
    await p.close();
  });
  await t.test('a shared phrase follows the entire authored clock, including reverse seeks',async()=>{
    const p=await open(['Look for the moving signal','The signal stays'].map(title=>({title,nodes:[]})));
    const samples=await p.evaluate(()=>[.001,.25,.5,.75,.999,.25].map(t=>{
      motionDeck.seek(t);
      const spans=[...document.querySelectorAll('[data-id="@title"] tspan')];
      const word=spans.find(n=>n.textContent==='signal');
      return {x:+word.getAttribute('x'),alpha:+word.getAttribute('opacity')};
    }));
    const start=samples[0].x,end=samples[4].x;
    assert.ok(start-end>100);
    for(const [i,t] of [.001,.25,.5,.75,.999,.25].entries()){
      assert.equal(samples[i].alpha,1);
      assert.ok(Math.abs((samples[i].x-start)/(end-start)-t)<.002);
    }
    assert.deepEqual(samples[5],samples[1]);
    await p.close();
  });
  await t.test('punctuation fades independently of the shared term, preserving case and operators',async()=>{
    const p=await open(['How many blocks sit above the mean? X n!','At the mean both stacks are level x n']
      .map(title=>({title,nodes:[rect('base',125,220,1250,460)]})));
    const frames=await p.evaluate(()=>[.1,.5,.9].map(t=>{
      motionDeck.seek(t);
      return [...document.querySelectorAll('[data-id="@title"] tspan')]
        .map(el=>({word:el.textContent,x:+el.getAttribute('x'),alpha:+el.getAttribute('opacity')}));
    }));
    assert.deepEqual(frames[1].filter(x=>x.alpha===1).map(x=>x.word),['the','mean']);
    const read=word=>frames.map(f=>f.find(s=>s.word===word));
    const marks=read('?'),means=read('mean');
    assert.ok(marks[0].alpha>0&&marks[0].alpha<1);
    assert.equal(marks[1].alpha,0);
    assert.equal(marks[2].alpha,0);
    assert.ok(means[0].x>means[1].x&&means[1].x>means[2].x);
    assert.ok(Math.abs((marks[0].x-means[0].x)-(marks[1].x-means[1].x))<.01);
    await p.close();
  });
  await t.test('inline equations render every operand and leave space for the next words',async()=>{
    const step={title:'Given $y^2=4px$ and $BF=8BC=16t$ find the length.',nodes:[]};
    const p=await open([step,step]);
    const actual=await p.evaluate(()=>{
      const title=document.querySelector('[data-id="@title"]');
      return [...title.querySelectorAll('svg')].map(svg=>{
        const glyphs=[...svg.querySelectorAll('[data-c]')].map(el=>parseInt(el.getAttribute('data-c'),16));
        const tail=svg.nextElementSibling.getBoundingClientRect();
        const right=svg.getBoundingClientRect().right;
        return [String.fromCodePoint(...glyphs).normalize('NFKC'),tail.left>=right-1];
      });
    });
    assert.deepEqual(actual,[['y2=4px',true],['BF=8BC=16t',true]]);
    await p.close();
  });
  await t.test('a changing formula and point stay together on a routed link in either direction',async()=>{
    const step=i=>({nodes:[
      math('f',0,0,i?'x^2':'x',{size:50,align:'middle',follow:'route'}),
      circle('tip',0,0,8,{follow:'route'}),
      rect('a',100,150,200,200),rect('b',1200,650,200,200),
      link('route','a','b',{bend:'x',sourceAt:.25,bendAt:1/3,targetAt:.25,gap:0,draw:i})]});
    const p=await open([step(0),step(1)]);
    const data=await p.evaluate(()=>[.1,.5,.9,.5].map(t=>{
      motionDeck.seek(t);
      const mark=id=>document.querySelector('[data-id="'+id+'"]');
      const box=mark('f').getBoundingClientRect(),cx=+mark('tip').getAttribute('cx'),cy=+mark('tip').getAttribute('cy');
      return [cx,cy,Math.hypot(box.x+box.width/2-cx,box.y+box.height/2-cy)];
    }));
    assert.deepEqual(data[1].slice(0,2),[600,600]);
    assert.deepEqual(data[1],data[3]);
    assert.ok(data.every(a=>a[2]<16));
    await p.close();
  });
  await t.test('pin waits for its target and keyboard steps keep concealed navigation hidden',async()=>{
    const panel=i=>view3d('v',200,200,1200,480,{objects:[i&&box3d('subject',[0,0,0],1)],delay:.65});
    const p=await open([{nodes:[panel(false)]},{nodes:[panel(true),circle('dot',0,0,9,{pin:{view:'v',point:'subject'}})]}]);
    const result=await p.evaluate(()=>[.1,.59,.75,.99,.3].map(t=>{
      motionDeck.seek(t);return +document.querySelector('[data-id="dot"]').getAttribute('opacity');
    }));
    assert.equal(result[1],0);assert.ok(result[2]>0);
    await p.evaluate(()=>{
      motionDeck.go(0,0);const player=document.getElementById('deckPlayer');
      player.setAttribute('data-immersive','');player.setAttribute('data-concealed','');
    });
    await p.keyboard.press('ArrowRight');
    assert.equal(await p.locator('#navigation').isVisible(),false);
    await p.close();
  });
  for(const soft of [false,true])await t.test('independent fields and pooled boxes on '+(soft?'CPU':'GPU'),async()=>{
    const step=i=>({nodes:[view3d('v',280,250,1040,400,{camera:{yaw:0,pitch:0,distance:6},objects:[
      [-1,1].map((x,j)=>mesh3d('s'+j,i?'sphere':'box',{position:[x*1.2,0,0],morph:'field',resolution:16})),
      Array.from({length:40},(_,j)=>box3d('b'+j,[(j-20)*.04,-1.4,0],.035))]})]});
    const p=await open([step(0),{...step(1),duration:1000,timeline:{tracks:[
      {target:'v',channel:'morph',objects:['s0','s1'],from:0,to:600,stagger:400,ease:'linear'}]}}],soft);
    const samples=await p.evaluate(()=>[.42,.5,.58,.5].map(t=>{
      motionDeck.seek(t);
      const canvas=document.querySelector('.scene3d canvas'),ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
      const pixels=ctx.getImageData(0,0,w,h).data,counts=[0,0];
      for(let i=3;i<pixels.length;i+=4)if(pixels[i])counts[Math.floor(i/4)%w<w/2?0:1]++;
      return [canvas.dataset.renderer,...counts];
    }));
    assert.equal(samples[0][0],soft?'canvas2d':'webgl2');
    assert.ok(samples.every(([,a,b])=>a>b&&b>2000));
    assert.deepEqual(samples[1],samples[3]);
    await p.close();
  });
});
