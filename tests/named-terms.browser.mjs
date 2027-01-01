import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {normalize,readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {math,tex,circle,link} from '../skills/htmaniml/scripts/lib/shapes.mjs';

const close=(x,y,tolerance=.02)=>assert.ok(Math.abs(x-y)<tolerance,`${x} differs from ${y}`);
async function session(t,deck,hash=''){
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true,viewport:{width:1200,height:740}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  t.after(()=>assert.deepEqual(errors,[]));
  await page.goto('about:blank'+hash);
  await page.setContent(await bundle(deck));
  await page.evaluate(()=>window.motionDeckReady);
  return page;
}

test('copy, swap and merge identical symbols with stable links and a pinned marker',async t=>{
  const deck=await readDeck('skills/htmaniml/references/recipes/named-terms.mjs');
  const p=await session(t,deck,'#scene=1&step=3');
  const sample=(step,at)=>p.evaluate(([step,at])=>{
    if(step!=null)motionDeck.go(0,step);
    if(at!=null)motionDeck.seek(at);
    const node=id=>document.querySelector('[data-id="'+id+'"]');
    const dot=node('watch');
    const ends=['wire-A','wire-B'].map(id=>node(id).getAttribute('d').split(' ').slice(1,3).map(Number));
    const ink=[...node('sum').querySelectorAll('[data-term-id]')].map(el=>
      [el.dataset.termId,getComputedStyle(el.querySelector('path')).fill]);
    return {terms:motionDeck.terms,ends,ink,x:+dot.getAttribute('cx'),y:+dot.getAttribute('cy')};
  },[step,at]);
  const direct=await sample();
  assert.deepEqual(direct.terms.map(t=>t.id),['b','a']);
  const before=await sample(1,1),swap=await sample(2,.5);
  assert.ok(before.terms[0].x<before.terms[1].x);
  assert.deepEqual(Object.fromEntries(swap.ink),Object.fromEntries(before.ink));
  const a=swap.terms.find(t=>t.id==='a'),b=swap.terms.find(t=>t.id==='b');
  close(a.x,b.x);assert.ok(a.y+a.height<b.y);
  for(const step of [1,2,3])for(const at of [.12,.3,.5,.68,.88]){
    const {terms,ends,x,y}=await sample(step,at);
    assert.equal(terms.length,2);
    for(const [i,name] of ['a','b'].entries()){
      const term=terms.find(t=>(step===3?t.from:t.to)===name);
      assert.equal(term.math,'sum');
      assert.equal(term.from,step===1?'input':name);
      assert.equal(term.to,step===3?'input':name);
      close(ends[i][0],term.x);
      close(ends[i][1],term.y+term.height/2+15);
      if(i===0){close(x,term.x);close(y,term.y-67)}
    }
  }
  assert.deepEqual(await sample(2,1),direct);
  assert.equal((await sample(3,1)).terms.length,1);
  assert.deepEqual(await sample(2,.5),swap);
  await p.evaluate(()=>{motionDeck.setLanguage('ko');motionDeck.setTheme(motionDeck.theme==='light'?'dark':'light')});
  const recolored=await sample();
  assert.notDeepEqual(recolored.ink,swap.ink);
  assert.deepEqual(recolored.terms,swap.terms);
  await p.evaluate(()=>{motionDeck.rate=4;motionDeck.prev()});
  await p.waitForFunction(()=>!motionDeck.running);
  assert.deepEqual(await p.evaluate(()=>[motionDeck.stepIndex,motionDeck.progress]),[1,1]);
  assert.deepEqual((await sample()).terms,before.terms);
});

test('a term inside a moving fraction anchors a link after rotation, zoom, and a beat',async t=>{
  const pose=(expr,x,angle,zoom)=>({nodes:[
    circle('from',220,630,30),
    link('arrow','from','f',{targetTerm:'q',targetSide:'center',gap:0}),
    math('f',x,400,expr,{size:90,angle,align:'middle',maxWidth:440}),
    circle('target',0,0,5,{pin:{math:'f',term:'q'}})
  ],camera2d:{center:[800,450],zoom}});
  const start=pose(tex`\frac{\term{q}{QK^\top}}{\sqrt{D}}`,670,-12,1);
  const mid=pose(tex`\frac{\term{q}{QK^\top}}{\sqrt{D}}+V`,830,15,1.13);
  const end=pose(tex`A=\operatorname{softmax}\left(\frac{\term{q}{QK^\top}}{\sqrt{D}}\right)V`,980,0,1.25);
  const p=await session(t,normalize({title:'Attention',scenes:[{title:'Attention',steps:[start,
    {...end,duration:1800,beats:[{...mid,at:.42}]}]}]}));
  const measurements=await p.evaluate(()=>{
    motionDeck.go(0,1);
    return [0,.23,.419,.42,.421,.68,.81,1,.23].map(t=>{
      motionDeck.seek(t);
      const by=id=>document.querySelector('[data-id="'+id+'"]');
      const stage=document.getElementById('stage').getBoundingClientRect(),arrow=by('arrow');
      const last=arrow.getPointAtLength(arrow.getTotalLength()).matrixTransform(arrow.getScreenCTM());
      const dot=by('target').getBoundingClientRect();
      const pos=(x,y)=>[(x-stage.x)*1600/stage.width,(y-stage.y)*900/stage.height];
      return [motionDeck.terms[0],pos(last.x,last.y),pos(dot.x+dot.width/2,dot.y+dot.height/2)];
    });
  });
  for(const [q,point,dot] of measurements){
    assert.equal(q.id,'q');
    for(const [x,y] of [point,dot]){close(q.x,x);close(q.y,y)}
  }
  assert.deepEqual(measurements.at(-1),measurements[1]);
});

test('a changed named factor retires its old ink and keeps its live edge',async t=>{
  const pose=value=>({duration:1500,ease:'linear',nodes:[
    math('factor',800,350,value,{size:84,morph:'groups'}),
    circle('end',1120,570,25),
    link('edge','factor','end',{sourceTerm:'shift',sourceSide:'right',gap:0})
  ]});
  const p=await session(t,normalize({title:'Powers',scenes:[{title:'Powers',steps:[
    pose(tex`e^{x\term{shift}{+5}}`),pose(tex`\term{shift}{e^5}e^x`)
  ]}]}));
  const rows=await p.evaluate(()=>{
    motionDeck.go(0,1);
    return [.15,.49,.5,.51,.84].map(t=>{
      motionDeck.seek(t);
      const group=document.querySelector('[data-term-id="shift"]');
      const visible=[...group.children].filter(el=>getComputedStyle(el).display!=='none');
      const edge=document.querySelector('[data-id="edge"]').getAttribute('d').split(' ').slice(1,3).map(Number);
      return [motionDeck.terms[0],edge,visible.length];
    });
  });
  for(const [term,edge,count] of rows){
    assert.equal(count,1);
    close(edge[0],term.x+term.width/2);
    close(edge[1],term.y);
  }
});

test('opposite swaps keep both pins and both link endpoints on their own occurrence',async t=>{
  const pose=swap=>({title:'Swap',bare:true,steps:[{duration:1200,ease:'linear',nodes:[
    math('pair',800,365,tex`\term{a}{x_1}+\term{b}{x_1}`,{
      size:128,align:'middle',...swap?{termFrom:{a:'b',b:'a'}}:{}
    }),
    ...['a','b'].flatMap((id,i)=>{
      const term=swap?['b','a'][i]:id;
      return [
        circle('base-'+id,450+700*i,700,20),
        circle('pin-'+id,0,0,9,{pin:{math:'pair',term}}),
        i?link('wire-b','base-b','pair',{targetTerm:term,targetSide:'center',gap:0}):
          link('wire-a','pair','base-a',{sourceTerm:term,sourceSide:'center',gap:0})
      ];
    })
  ]}]});
  const page=await session(t,normalize({title:'Swap',scenes:[pose(false),pose(true)]}),'#scene=2&step=1');
  const errors=await page.evaluate(()=>[0,.001,.25,.5,.75,.999,1,.25].flatMap(at=>{
    motionDeck.seek(at);
    return ['a','b'].flatMap((id,i)=>{
      const to=i?'a':'b';
      const mark=motionDeck.terms.find(m=>at===0?m.id===id:at===1?m.id===to:m.from===id&&m.to===to);
      const node=prefix=>document.querySelector('[data-id="'+prefix+'-'+id+'"]');
      const pin=node('pin'),wire=node('wire'),end=wire.getPointAtLength(i?wire.getTotalLength():0);
      return [Math.hypot(+pin.getAttribute('cx')-mark.x,+pin.getAttribute('cy')-mark.y),
        Math.hypot(end.x-mark.x,end.y-mark.y)];
    });
  }));
  for(const error of errors)close(error,0);
});
