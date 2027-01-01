import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {normalize,readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {frame2d,surround} from '../skills/htmaniml/scripts/lib/staging.mjs';
import {math,tex,circle,link} from '../skills/htmaniml/scripts/lib/shapes.mjs';

const close=(x,y,tol=.05)=>assert.ok(Math.abs(x-y)<tol,x+' differs from '+y);
async function page(t,deck,hash=''){
  const exe=process.env.MOTION_WEBKIT_PATH;
  const browser=await (exe?webkit.launch({executablePath:exe}):chromium.launch());
  t.after(()=>browser.close());
  const p=await browser.newPage({offline:true,viewport:{width:1260,height:750}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  t.after(()=>assert.deepEqual(errors,[]));
  await p.goto('about:blank'+hash);
  await p.setContent(await bundle(deck));await p.evaluate(()=>window.motionDeckReady);
  return p;
}

test('four lines align at the relation, retain both sources and reveal only the scheduled copies',async t=>{
  const p=await page(t,await readDeck('skills/htmaniml/references/recipes/derivation.mjs'),'#scene=1&step=4');
  const read=(step,at)=>p.evaluate(([step,at])=>{
    if(step!=null)motionDeck.go(0,step);
    if(at!=null)motionDeck.seek(at);
    return motionDeck.terms;
  },[step,at]);
  const direct=await read();
  const eq=direct.filter(t=>t.id==='eq');
  assert.equal(eq.length,4);
  for(const sign of eq)close(sign.x,948,1);
  for(let i=1;i<4;i++)assert.ok(eq[i].y-eq[i-1].y>110);
  const sources=direct.filter(t=>t.id==='area');
  assert.deepEqual(sources.map(t=>t.math),['top','side']);
  const before=await read(1,80/2450),one=await read(1,790/2450);
  assert.equal(before.filter(t=>t.math==='parts').length,0);
  assert.deepEqual(one.filter(t=>t.math==='parts').map(t=>t.to),['a']);
  const both=await read(1,.62),copies=both.filter(t=>t.math==='parts');
  assert.deepEqual(copies.map(t=>[t.to,t.fromMath,t.from,t.copy]),[['a','top','area',true],['b','side','area',true]]);
  assert.deepEqual(both.filter(t=>t.id==='area'),sources);
  assert.equal((await read(1,1)).filter(t=>t.id==='eq').length,2);
  assert.equal((await read(2,1)).filter(t=>t.id==='eq').length,3);
  assert.deepEqual(await read(3,1),direct);
  assert.deepEqual(await read(1,.62),both);
  await p.evaluate(()=>{motionDeck.setLanguage('ko');motionDeck.setTheme('dark');motionDeck.go(0,3)});
  assert.deepEqual(await read(),direct);
  await p.evaluate(()=>{motionDeck.rate=4;motionDeck.prev()});
  await p.waitForFunction(()=>!motionDeck.running);
  assert.deepEqual(await read(),await read(2,1));
});

test('swing carries both terms, their pins, ports and fitted ink around a shared stage pivot',async t=>{
  const pose={nodes:[
    frame2d('panel',[
      math('sum',0,0,tex`\term{a}{x}+\term{b}{x}`,{size:70,align:'middle'}),
      surround('focus',{math:'sum',term:'a'},{pad:10})
    ],{x:735,y:400,scale:1.2}),
    circle('dot',0,0,4,{pin:{math:'sum',term:'a'}}),circle('fixed',1300,700,18),
    link('wire','sum','fixed',{sourceTerm:'b',sourceSide:'right',gap:15})
  ]};
  const swing={target:'sum',channel:'terms',terms:['a','b'],swing:90,pivot:[800,450],from:200,duration:600};
  const p=await page(t,normalize({title:'Swing',duration:1000,ease:'linear',
    scenes:[{title:'Swing',bare:true,steps:[pose,{...pose,timeline:{tracks:[swing]}}]}]}));
  const rows=await p.evaluate(()=>{
    motionDeck.go(0,1);
    const get=id=>document.querySelector('[data-id="'+id+'"]');
    const s=document.getElementById('stage').getBoundingClientRect(),k=1600/s.width;
    return [0,.2,.35,.5,.65,.8,1,.5].map(u=>{
      motionDeck.seek(u);
      const b=get('focus').getBoundingClientRect();
      return {u,terms:motionDeck.terms,pin:['cx','cy'].map(key=>+get('dot').getAttribute(key)),
        port:get('wire').getAttribute('d').split(' ').slice(1,3).map(Number),
        focus:[(b.x+b.width/2-s.x)*k,(b.y+b.height/2-s.y)*k,b.width*k,b.height*k]};
    });
  });
  for(const {u,terms,pin,port,focus} of rows){
    const t=Math.max(0,Math.min(1,(u-.2)/.6)),a=Math.PI/2*(4*t*(1-t))**2;
    const c=Math.cos(a),s=Math.sin(a);
    for(const [k,marked] of terms.entries()){
      const from=rows[0].terms[k],x=from.x-800,y=from.y-450;
      close(marked.x,800+x*c-y*s);close(marked.y,450+x*s+y*c);
      if(k===0){
        close(pin[0],marked.x);close(pin[1],marked.y);
        close(focus[0],marked.x);close(focus[1],marked.y);
        close(focus[2],marked.width+24);close(focus[3],marked.height+24);
      }else{
        close(port[0],marked.x+c*(from.width/2+15));close(port[1],marked.y+s*(from.width/2+15));
      }
    }
  }
  assert.deepEqual(rows[7],rows[3]);
});
