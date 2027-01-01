import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {normalize,readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {circle,line,polyline,rect,text} from '../skills/htmaniml/scripts/lib/shapes.mjs';
import {expr} from '../skills/htmaniml/scripts/lib/bindings.mjs';
import {review} from '../skills/htmaniml/scripts/lib/review.mjs';
import {observeExpectations} from '../skills/htmaniml/scripts/lib/review-expect.mjs';

async function save(t,deck){
  const folder=await mkdtemp(join(tmpdir(),'camera2d-')),file=join(folder,'test.html');
  t.after(()=>rm(folder,{recursive:true,force:true}));
  await writeFile(file,await bundle(deck));
  return {file,folder};
}

test('241 curved tracking samples, direct entry, reverse seeks and a static world landmark',async t=>{
  const {add,sub,mul,pow}=expr;
  const derive={point:[add(400,mul(800,'t')),sub(500,mul(600,'t',sub(1,'t')))],zoom:pow(4,'t')};
  const path=Array.from({length:65},(_,i)=>[400+800*i/64,500-600*i/64*(1-i/64)]);
  const nodes=[
    line('cross',720,450,880,450,{fixed:true}),polyline('curve',path),
    circle('dot',0,0,8,{bind:{position:'point'}}),circle('other',730,390,4),
    text('label',1350,150,'Fixed',{fixed:true})
  ];
  const pose=t=>({params:{t},nodes,camera2d:{bind:{center:'point',zoom:'zoom'},viewport:[160,210,1280,520]}});
  const deck=normalize({title:'Camera',ease:'linear',scenes:[{title:'Follow',derive,steps:[
    pose(0),{...pose(1),duration:3000,timeline:{tracks:[{target:'@param.t'},{target:'@camera',from:2500}]}}
  ]}]});
  const {file}=await save(t,deck),browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1600,height:900},reducedMotion:'reduce'});
  await page.goto(pathToFileURL(file).href+'#scene=1&step=2&at=0.37');
  const out=await page.evaluate(async()=>{
    await window.motionDeckReady;
    const el=id=>document.querySelector('[data-id="'+id+'"]');
    const center=id=>{
      const r=el(id).getBoundingClientRect(),s=document.querySelector('#stage').getBoundingClientRect();
      return [(r.x+r.width/2-s.x)*1600/s.width,(r.y+r.height/2-s.y)*900/s.height];
    };
    const first=[motionDeck.progress,center('dot'),center('other'),center('label')];
    let moving=0,landmark=0,cross=0;
    for(let i=0;i<=240;i++){
      const t=i/240;
      motionDeck.seek(t);
      const [x,y]=center('dot'),[a,b]=center('other'),[u,v]=center('cross');
      moving=Math.max(moving,Math.hypot(x-800,y-450));
      landmark=Math.max(landmark,Math.hypot(a-800-4**t*(330-800*t),b-450-4**t*(-110+600*t*(1-t))));
      cross=Math.max(cross,Math.hypot(u-800,v-450));
    }
    motionDeck.seek(.91);motionDeck.seek(.37);
    const last=[motionDeck.progress,center('dot'),center('other'),center('label')];
    const group=el('curve').parentNode;
    const shared=group===el('other').parentNode&&group.hasAttribute('transform')&&!el('curve').hasAttribute('transform');
    motionDeck.timeline(true);
    return {first,last,moving,landmark,cross,shared};
  });
  assert.equal(out.first[0],.37);
  assert.deepEqual(out.last,out.first);
  assert.ok(out.shared);
  assert.ok(Math.max(out.moving,out.landmark,out.cross)<.05,JSON.stringify(out));
  await page.locator('.score-inputs select').selectOption('@camera');
  assert.match(await page.locator('.score-inputs span').textContent(),/t = 0.37 .*zoom = .*@param.t/);
});

test('viewport clips actual pixels and review bounds, without concealing fixed labels',async t=>{
  const nodes=[
    text('fixed',100,450,'Fixed',{fixed:true}),
    rect('field',-800,-600,3200,2200,{fill:'#ff0000'}),
    text('hidden',100,450,'Outside'),
    line('segment',460,450,1380,450,{stroke:'#ffffff',strokeWidth:4})
  ];
  const deck=normalize({title:'Window',theme:{bg:'#ffffff'},scenes:[{title:'Window',bare:true,steps:[
    {nodes,camera2d:{viewport:[360,200,880,500]},expect:[
      {target:'hidden',visible:false},{target:'fixed',equals:'Fixed'},{target:'segment',anchor:'start',equals:[460,450]}
    ]}
  ]}]});
  const {file,folder}=await save(t,deck);
  await review(file,join(folder,'review'),{strict:true,viewport:{width:390,height:844}});
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:1000,height:720}});
  await p.goto(pathToFileURL(file).href);
  const [failed]=await p.evaluate(observeExpectations,{i:0,j:0,times:[],expect:[{target:'segment',anchor:'end',equals:[1380,450]}]});
  assert.match(failed.reasons.join(' '),/cannot measure/);
  const png=await p.locator('#stage').screenshot();
  const colors=await p.evaluate(async data=>{
    const image=new Image();
    image.src='data:image/png;base64,'+data;
    await image.decode();
    const c=document.createElement('canvas');
    c.width=image.width;c.height=image.height;
    const ctx=c.getContext('2d');
    ctx.drawImage(image,0,0);
    return [[300,300],[400,300],[1300,300],[800,740]].map(([x,y])=>
      [...ctx.getImageData(x*c.width/1600,y*c.height/900,1,1).data].slice(0,3));
  },png.toString('base64'));
  assert.deepEqual(colors,[[255,255,255],[255,0,0],[255,255,255],[255,255,255]]);
});

test('the camera recipe keeps a fixed grid and a shrinking measured gap through 8×',async t=>{
  const deck=await readDeck('skills/htmaniml/references/recipes/camera2d.mjs');
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.setContent(await bundle(deck));
  await page.evaluate(()=>window.motionDeckReady);
  for(const [j,{expect}] of deck.scenes[0].steps.entries())if(expect){
    const checks=await page.evaluate(observeExpectations,{i:0,j,times:[],expect});
    assert.deepEqual(checks.flatMap(c=>c.reasons),[]);
  }
});
