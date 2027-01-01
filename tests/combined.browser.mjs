import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {screenChecks} from '../skills/htmaniml/scripts/lib/screen-checks.mjs';
import {expr} from '../skills/htmaniml/scripts/lib/bindings.mjs';
import {circle,text,line,rect} from '../skills/htmaniml/scripts/lib/shapes.mjs';
import {surround,frame2d} from '../skills/htmaniml/scripts/lib/layout.mjs';

test('a scene handoff keeps measured labels, nested clips and a moving camera on the same input',async t=>{
  const {mul,add,pow,bucket,lookup,choose}=expr;
  const derive={
    height:mul('u','u'),point:[mul(100,'u'),mul(-50,'height')],
    center:add('point',[300,550]),zoom:pow(2,'u'),index:bucket('u',[1]),
    r:lookup('index',[5,7]),label:choose('index',[{en:'low',ko:'낮음'},{en:'reached the boundary',ko:'경곗값에 도달'}])
  };
  const camera2d={anchor:[600,450],viewport:[200,240,800,420],bind:{center:'center',zoom:'zoom'}};
  const nodes=[
    frame2d('outer',frame2d('inner',[
      line('crossing',-400,0,700,0,{strokeWidth:4}),
      circle('tracked',0,0,5,{fill:'$accent',bind:{r:'r',position:'point'}})
    ],{x:100,y:-100,clip:[540,510]}),{x:200,y:650}),
    line('world',0,0,0,0,{bind:{from:'center',to:add('center',[300,0])},strokeWidth:3}),
    surround('frame','label',{fixed:true,pad:10}),
    text('label',1270,405,'init',{align:'middle',fixed:true,size:30,bind:{text:'label'}})
  ];
  const scenes=[0,2].map((u,i)=>({title:'Test',derive,steps:[{params:{u},nodes,camera2d,
    ...(i?{duration:1900,ease:'linear',carryParams:['u']}:{})}]}));
  const deck=normalize({title:'Combining motions',languages:['en','ko'],appearance:'auto',scenes});
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:1160,height:720}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.setContent(await bundle(deck));
  const results=await p.evaluate(async()=>{
    await window.motionDeckReady;
    const get=id=>document.querySelector('[data-id="'+id+'"]');
    const stage=document.getElementById('stage').getBoundingClientRect(),scale=1600/stage.width;
    const at=(t,lang)=>{
      motionDeck.setLanguage(lang);motionDeck.go(1,0,t);
      const dot=get('tracked').getBoundingClientRect(),label=get('label'),rect=label.getBoundingClientRect();
      const frame=get('frame').getBoundingClientRect();
      return {lang,t,x:(dot.left+dot.width/2-stage.left)*scale,y:(dot.top+dot.height/2-stage.top)*scale,
        width:dot.width*scale,text:label.textContent,pad:(frame.width-rect.width)*scale/2};
    };
    return ['en','ko'].flatMap(lang=>[1,.5,.499,.501,.75,0,.11,.5].map(t=>at(t,lang)));
  });
  assert.deepEqual(errors,[]);
  for(const r of results){
    assert.ok(Math.hypot(r.x-600,r.y-450)<.05,JSON.stringify(r));
    assert.ok(Math.abs(r.width-(r.t<.5?10:14)*2**(2*r.t))<.05,JSON.stringify(r));
    assert.equal(r.text,(r.lang==='en'?['low','reached the boundary']:['낮음','경곗값에 도달'])[+(r.t>=.5)]);
    assert.ok(Math.abs(r.pad-10)<.2,JSON.stringify(r));
  }
});

test('a threshold resizes only its own fitted outline without masking real jumps',async t=>{
  const {choose,bucket,lookup}=expr;
  const derive={i:bucket('u',[.5]),word:choose('i',['Low','Above threshold']),x:lookup('i',[240,530])};
  const nodes=[
    surround('good','label',{pad:14}),
    text('label',780,325,'init',{align:'middle',size:42,bind:{text:'word'}}),
    rect('other',240,510,125,52,{bind:{x:'x'}}),
    surround('plain-edge','plain',{pad:14}),
    text('plain',240,430,'Constant wording',{size:30,bind:{x:'x'}}),
    surround('moving-edge','moving',{pad:14}),
    text('moving',240,650,'init',{size:34,bind:{text:'word',x:'x'}})
  ];
  const deck=normalize({title:'Status',scenes:[{title:'Status',derive,steps:[
    {params:{u:0},nodes},{params:{u:1},nodes,ease:'linear'}
  ]}]});
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const p=await browser.newPage();
  await p.setContent(await bundle(deck));
  await p.evaluate(async()=>{await window.motionDeckReady;motionDeck.go(0,1,.5)});
  assert.deepEqual(await p.evaluate(screenChecks,{t:.5,probe:true}),
    ['position jump: other','position jump: plain-edge','position jump: plain',
      'position jump: moving-edge','position jump: moving']);
});
