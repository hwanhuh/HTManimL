import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {chromium,webkit} from 'playwright';
import {normalize,readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {review} from '../skills/htmaniml/scripts/lib/review.mjs';
import {math,tex,circle,link} from '../skills/htmaniml/scripts/lib/shapes.mjs';

const deck=(...steps)=>normalize({title:'Terms',scenes:[{title:'Terms',bare:true,steps}]});
const close=(x,y,eps=.05)=>assert.ok(Math.abs(x-y)<eps,x+' differs from '+y);
const via=(x,c,y,t)=>(1-t)**2*x+2*t*(1-t)*c+t*t*y;
async function session(t,data,hash=''){
  const wk=process.env.MOTION_WEBKIT_PATH;
  const browser=wk?await webkit.launch({executablePath:wk}):await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:820}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  t.after(()=>assert.deepEqual(errors,[]));
  await page.goto('about:blank'+hash);
  await page.setContent(await bundle(data));
  await page.evaluate(()=>window.motionDeckReady);
  return page;
}

test('identical numerators take separate paths while ink, wires, pins and the common denominator stay registered',async t=>{
  const from={a:{math:'left',term:'num'},b:{math:'right',term:'num'}};
  const control={a:[620,120],b:[860,380]};
  const nodes=done=>[
    ...['a','b'].flatMap((id,i)=>{
      const pin=done?{math:'result',term:id}:from[id];
      return [circle('pin-'+id,0,0,5,{pin,delay:.4}),
        link('wire-'+id,pin.math,'base',{sourceTerm:pin.term,sourceSide:'bottom',gap:7,span:.4}),
        math(from[id].math,i?1260:320,260,tex`\frac{\term{num}{x_1}}{d}`,{size:80,align:'middle'})];
    }),
    circle('base',800,800,12),
    math('result',800,590,tex`\frac{\term{a}{x_1}+\term{b}{x_1}}{\term{den}{d}}`,{
      align:'middle',size:104,...done?{termFrom:from}:{hiddenTerms:['a','b']}})
  ];
  const data=deck({nodes:nodes(false)},{nodes:nodes(true),duration:2000,ease:'linear',timeline:{tracks:[
    {target:'result',from:900,to:1100},
    ...['a','b'].map((id,i)=>({target:'result',terms:id,channel:'terms',via:control[id],from:i*1200,to:800+i*1200}))
  ]}});
  const page=await session(t,data,'#scene=1&step=2&at=0.2');
  const sample=at=>page.evaluate(at=>{
    if(at!=null)motionDeck.seek(at);
    const el=id=>document.querySelector('[data-id="'+id+'"]');
    const rect=el('result').querySelector('rect').getBoundingClientRect();
    const marks=['a','b'].map(id=>{
      const dot=el('pin-'+id);
      return {pin:['cx','cy'].map(k=>+dot.getAttribute(k)),
        wire:el('wire-'+id).getAttribute('d').split(' ').slice(1,3).map(Number)};
    });
    return {terms:motionDeck.terms,bar:[rect.x,rect.y,rect.width,rect.height],marks};
  },at);
  const direct=await sample(),start=await sample(0),end=await sample(1);
  assert.equal(start.terms.length,3);
  assert.equal(end.terms.length,5);
  const term=(frame,math,id)=>frame.terms.find(row=>row.math===math&&row.id===id);
  for(const at of [.83,.2,.5,.6,.69,.11,.95,.4,.3,.75,.2]){
    const current=await sample(at);
    if(at===.2)assert.deepEqual(current,direct);
    const den=term(current,'result','den');
    for(const k of ['x','y','width','height'])close(den[k],term(start,'result','den')[k]);
    current.bar.forEach((x,i)=>close(x,start.bar[i]));
    for(const [i,id] of ['a','b'].entries()){
      const u=Math.max(0,Math.min(1,(at*2000-i*1200)/800));
      const first=term(start,from[id].math,'num'),last=term(end,'result',id);
      const copy=term(current,'result',id);
      assert.deepEqual(term(current,from[id].math,'num'),first);
      if(u===0)assert.equal(copy,undefined);
      else{
        assert.deepEqual([copy.fromMath,copy.from,copy.to,copy.copy],[from[id].math,'num',id,true]);
        close(copy.x,via(first.x,control[id][0],last.x,u));
        close(copy.y,via(first.y,control[id][1],last.y,u));
      }
      const ink=copy??first,{wire,pin}=current.marks[i];
      close(pin[0],ink.x);close(pin[1],ink.y);
      close(wire[0],ink.x);close(wire[1],ink.y+ink.height/2+7);
    }
  }
  await page.evaluate(()=>{motionDeck.rate=4;motionDeck.prev()});
  await page.waitForFunction(()=>!motionDeck.running);
  assert.equal(await page.evaluate(()=>motionDeck.stepIndex),0);
  assert.deepEqual((await sample()).terms,start.terms);
  await page.evaluate(()=>motionDeck.next());
  await page.waitForFunction(()=>!motionDeck.running);
  assert.deepEqual((await sample()).terms,end.terms);
  await page.evaluate(()=>motionDeck.timeline(true));
  assert.match(await page.locator('.score-names [data-target="result/a"]').textContent(),/result\/a/);
});

test('a move into a new formula consumes the source once, then local clocks can outlast the parent',async t=>{
  const formula=(mathId,x,angle,extra)=>math(mathId,x,470,tex`\term{q}{Q_1}`,{
    size:96,align:'middle',angle,...extra});
  const pose=(id,x,angle,extra)=>[formula(id,x,angle,extra),circle('dot',0,0,3,{pin:{math:id,term:'q'}})];
  const page=await session(t,deck({nodes:pose('old',280,-16)},
    {nodes:pose('new',760,14,{termFrom:{q:{math:'old',term:'q'}}}),ease:'linear',duration:1200,
      timeline:{tracks:[{target:'new',channel:'terms',terms:'q',from:200,to:1000,via:[510,180]}]}},
    {nodes:pose('new',1260,0),ease:'linear',duration:1200,timeline:{tracks:[
      {target:'new',to:100},{target:'new',channel:'terms',terms:'q',from:200,to:1000,via:[1050,720]}
    ]}}));
  const frames=await page.evaluate(()=>[1,2].map(step=>{
    motionDeck.go(0,step);
    return [0,.05,.5,.25,.9,1,.5].map(t=>{
      motionDeck.seek(t);
      const el=document.querySelector('[data-id="dot"]');
      return {terms:motionDeck.terms,pin:['cx','cy'].map(k=>+el.getAttribute(k))};
    });
  }));
  for(const [i,rows] of frames.entries()){
    const a=rows[0].terms[0],b=rows[5].terms[0];
    assert.deepEqual(rows[2],rows.at(-1));
    for(const [k,u] of [0,0,.5,.125,1,1].entries()){
      const {terms,pin}=rows[k];
      assert.equal(terms.length,1);
      const [q]=terms;
      assert.equal(q.copy,false);
      if(k&&k<5)assert.equal(q.fromMath,i?'new':'old');
      close(q.x,via(a.x,i?1050:510,b.x,u));close(q.y,via(a.y,i?720:180,b.y,u));
      close(pin[0],q.x);close(pin[1],q.y);
    }
  }
});

test('review distinguishes the space between travelling terms from an actual collision',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'term-review-')),file=join(dir,'deck.html'),out=join(dir,'out');
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const demo=await readDeck('skills/htmaniml/references/recipes/fractions.mjs');
  const capture=async()=>{
    await writeFile(file,await bundle(demo));
    await review(file,out,{strict:true});
  };
  await capture();
  // Pin the plus directly to the arriving numerator for a positive control.
  const step=demo.scenes[0].steps[1];
  step.nodes.find(n=>n.id==='plus').pin={math:'result',term:'a'};
  await assert.rejects(capture(),/overlapping content/);
  const {frames}=JSON.parse(await readFile(join(out,'report.json'),'utf8'));
  assert.ok(frames.some(f=>f.t<1&&f.flags.includes('check text overlap: plus / result')));
});
