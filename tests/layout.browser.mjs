import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {normalize,readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {circle,link,math,polyline,rect,text,tex} from '../skills/htmaniml/scripts/lib/shapes.mjs';
import {alignTo,arrange,frame2d,nextTo,surround} from '../skills/htmaniml/scripts/lib/staging.mjs';

const make=(...steps)=>normalize({title:'Layout',ease:'linear',appearance:'auto',duration:1000,
  scenes:[{title:'Test',bare:true,steps}]});
const close=(a,b,tol=.04)=>assert.ok(Math.abs(a-b)<tol,a+' differs from '+b);
async function session(t,deck){
  const path=process.env.MOTION_WEBKIT_PATH;
  const browser=await (path?webkit.launch({executablePath:path}):chromium.launch());
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:1100,height:680},offline:true});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  t.after(()=>assert.deepEqual(errors,[]));
  await p.setContent(await bundle(deck));
  await p.evaluate(()=>window.motionDeckReady);
  return p;
}

test('six bilingual cards keep measured gaps, avoid one another, and come home exactly',async t=>{
  const p=await session(t,await readDeck('skills/htmaniml/references/recipes/layout.mjs'));
  const sample=(lang,step,at)=>p.evaluate(([lang,step,at])=>{
    motionDeck.setLanguage(lang);motionDeck.go(0,step);motionDeck.seek(at);
    const s=document.getElementById('stage').getBoundingClientRect(),z=1600/s.width;
    const el=id=>document.querySelector('[data-id="'+id+'"]');
    const box=(id,ink=false)=>{
      const n=el(id),r=(ink?n.querySelector('g'):n).getBoundingClientRect();
      const x=(r.x-s.x)*z,y=(r.y-s.y)*z,w=r.width*z,h=r.height*z;
      return {x,y,w,h,right:x+w,bottom:y+h,cx:x+w/2,cy:y+h/2};
    };
    const cards=['time0','length0','time1','length1','time2','length2'].map(id=>({
      ...box(id+'-edge'),label:box(id+'-label'),ink:box(id+'-value',true)
    }));
    return {cards,wire:box('wire1'),tip:box('tip'),rule:box('rule',true)};
  },[lang,step,at]);
  const widths=[];
  for(const lang of ['en','ko']){
    const first=await sample(lang,0,1);
    widths.push(first.cards[0].w);
    const halfway=await sample(lang,1,.64);
    for(const at of [0,.15,.35,.42,.5,.64,.76,.95,1]){
      const {cards,wire,tip,rule}=await sample(lang,1,at);
      for(const [i,c] of cards.entries()){
        const scale=(c.w-Math.max(c.label.w,c.ink.w))/42;
        close(c.label.cx,c.cx,1);close(c.ink.cx,c.cx,1);
        close(c.label.y-c.y,18*scale,1);
        close(c.ink.y-c.label.bottom,15*scale,1);
        close(c.bottom-c.ink.bottom,18*scale,1);
        for(const d of cards.slice(i+1))
          assert.ok(d.x>=c.right||c.x>=d.right||d.y>=c.bottom||c.y>=d.bottom,'cards overlap at '+at);
        if(at===0&&i)close(c.x-cards[i-1].right,40);
        if(at===1&&i>=2)close(c.cx,cards[i-2].cx);
      }
      if(at===1||at===0)close(Math.min(...cards.map(c=>c.y))-rule.bottom,36,1);
      close(wire.x-cards[2].right,9);close(cards[3].x-wire.right,9);
      close(wire.right,tip.cx);close(wire.cy,tip.cy);
    }
    assert.deepEqual(await sample(lang,2,1),first);
    assert.deepEqual(await sample(lang,1,.64),halfway);
  }
  assert.ok(Math.abs(widths[0]-widths[1])>35);
});

test('nested rotations compose around local pivots and live links, traces and outlines follow them',async t=>{
  const pose=u=>({nodes:[
    surround('outline','rig',{pad:12}),
    frame2d('rig',frame2d('arm',[
      rect('beam',0,-10,100,20),polyline('ray',[[0,0],[100,0]],{draw:.4+.6*u})
    ],{x:80,angle:-90*u,scale:1+u,pivot:[10,0]}),{x:500+200*u,y:400,angle:180*u,scale:1-.25*u}),
    circle('point',0,0,5,{follow:'ray'}),circle('base',1300,200,12),
    link('wire','beam','base',{gap:0}),circle('end',0,0,6,{follow:'wire'})
  ]});
  const p=await session(t,make(pose(0),pose(1)));
  const rows=await p.evaluate(()=>{
    motionDeck.go(0,1);
    const node=id=>document.querySelector('[data-id="'+id+'"]');
    return [0,.2,.5,.77,1,.77,.2].map(u=>{
      motionDeck.seek(u);
      const [x,y]=['cx','cy'].map(k=>+node('point').getAttribute(k));
      const [a,b]=node('wire').getAttribute('d').split(' ').slice(1,3).map(Number);
      const box=id=>node(id).getBoundingClientRect(),outline=box('outline'),beam=box('beam');
      const k=1600/document.getElementById('stage').getBoundingClientRect().width;
      return {u,x,y,a,b,gaps:[beam.left-outline.left,beam.top-outline.top,outline.bottom-beam.bottom,outline.right-beam.right].map(v=>v*k)};
    });
  });
  for(const {u,x,y,a,b,gaps} of rows){
    const goal=d=>{
      const turn=Math.PI*u,local=(d-10)*(1+u),s=1-.25*u;
      return [500+200*u+s*(90*Math.cos(turn)+local*Math.cos(turn/2)),
        400+s*(90*Math.sin(turn)+local*Math.sin(turn/2))];
    };
    const tip=goal(40+60*u),port=goal(100);
    close(x,tip[0]);close(y,tip[1]);close(a,port[0]);close(b,port[1]);
    for(const gap of gaps)close(gap,12);
  }
  assert.deepEqual(rows[5],rows[3]);
});

test('relative placement uses actual SVG text, inline math and named TeX ink in either selection order',async t=>{
  const a=math('a',365,450,tex`y\term{eq}{=}3`,{size:52});
  const b=math('b',0,600,tex`\frac{1+x^2}{2}\term{eq}{=}3`,{size:48});
  const ref={math:'a',term:'eq'};
  const p=await session(t,make({nodes:[
    alignTo(b,ref,'centerX',{term:'eq'}),surround('border',ref,{pad:10}),a,
    nextTo(circle('dot',0,0,10),ref,{side:'top',gap:22}),
    arrange('line',[
      text('first',0,0,'Tiny',{size:21,tracking:4}),
      text('next',0,0,'A much longer line\nwith two rows',{size:51,maxWidth:270,align:'end'}),
      text('rich',0,0,'Per $x^2$',{size:40,inlineMath:true}),
      math('fraction',0,0,tex`\frac{1}{x+1}`,{size:56})
    ],{x:800,y:220,gap:26})
  ]}));
  const {gaps,terms,border,dot}=await p.evaluate(()=>{
    const s=document.getElementById('stage').getBoundingClientRect(),k=1600/s.width;
    const read=id=>{
      const n=document.querySelector('[data-id="'+id+'"]');
      const r=(n.localName==='svg'?n.querySelector('g'):n).getBoundingClientRect();
      return {x:(r.x-s.x)*k,right:(r.right-s.x)*k,bottom:(r.bottom-s.y)*k,w:r.width*k,h:r.height*k};
    };
    const boxes=['first','next','rich','fraction'].map(read);
    return {gaps:boxes.slice(1).map((b,i)=>b.x-boxes[i].right),terms:motionDeck.terms,border:read('border'),dot:read('dot')};
  });
  for(const gap of gaps)close(gap,26,1);
  const first=terms.find(t=>t.math==='a');
  close(first.x,terms.find(t=>t.math==='b').x);
  close(first.width+20,border.w);close(first.height+20,border.h);
  close(first.y-first.height/2-dot.bottom,22);close(first.x,dot.x+10);
});

test('the timed copy of a term travels between transformed formulas in stage space',async t=>{
  const pose=u=>({nodes:[
    frame2d('first',math('a',0,0,tex`\term{x}{x}`,{size:50}),{x:310,y:500,scale:.7,angle:24}),
    frame2d('last',math('b',0,0,u?tex`z+\term{copy}{x}`:'z',{size:50,
      ...(u?{termFrom:{copy:{math:'a',term:'x'}}}:{})}),{x:1040+u*120,y:300+u*200,angle:-30*u,scale:1+u*.5}),
    ...(u?[circle('pin',0,0,4,{pin:{math:'b',term:'copy'}})]:[])
  ],...(u?{timeline:{tracks:[{target:'b',channel:'terms',terms:['copy'],from:200,to:800}]}}:{})});
  const p=await session(t,make(pose(0),pose(1)));
  const rows=await p.evaluate(()=>{
    motionDeck.go(0,1);
    return [0,.35,.5,.65,.95,1,.5].map(time=>{motionDeck.seek(time);return motionDeck.terms});
  });
  const first=rows[0].find(n=>n.math==='a'),last=rows[5].find(n=>n.id==='copy');
  const mid=rows[2].find(n=>n.to==='copy');
  assert.equal(mid.fromMath,'a');assert.equal(mid.copy,true);
  close(mid.x,(first.x+last.x)/2);close(mid.y,(first.y+last.y)/2);
  const end=rows[4].find(n=>n.to==='copy');
  for(const key of ['x','y','width','height'])close(end[key],last[key],.2);
  assert.deepEqual(rows[6],rows[2]);
});

test('two rotating frame clips intersect in local space, survive zoom and clear on release',async t=>{
  const fill=rect('fill',-240,-240,480,480,{fill:'#ed2255',angle:12});
  const pose=u=>({camera2d:{zoom:1.25},nodes:[frame2d('outer',
    frame2d('inner',fill,{x:50,clip:[200,120]}),{x:800,y:450,angle:90*u,clip:[200,200]})]});
  const p=await session(t,make(pose(0),pose(1),{nodes:[{...fill,x:560,y:210}]}));
  const sample=async at=>{
    await p.evaluate(at=>{motionDeck.go(0,1);motionDeck.seek(at)},at);
    const image=(await p.screenshot()).toString('base64');
    return p.evaluate(async([image,at])=>{
      const bmp=new Image();
      bmp.src='data:image/png;base64,'+image;
      await bmp.decode();
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
      canvas.width=bmp.width;canvas.height=bmp.height;ctx.drawImage(bmp,0,0);
      const rect=document.getElementById('stage').getBoundingClientRect(),k=rect.width/1600;
      const angle=at*Math.PI/2,c=Math.cos(angle),s=Math.sin(angle);
      const red=(x,y)=>{
        const xx=rect.x+k*(800+1.25*(x*c-y*s)),yy=rect.y+k*(450+1.25*(y*c+x*s));
        const [r,g,b]=ctx.getImageData(Math.round(xx),Math.round(yy),1,1).data;
        return r>200&&g<70&&b<130;
      };
      return {box:document.querySelector('[data-id="fill"]').dataset.frameClip.split(' ').map(Number),
        pixels:[red(0,0),red(-40,0),red(-60,0),red(90,0),red(110,0),red(70,75)]};
    },[image,at]);
  };
  for(const at of [0,.5,1,.5]){
    const {box,pixels}=await sample(at);
    assert.deepEqual(pixels,[true,true,false,true,false,false]);
    if(at===0)assert.deepEqual(box,[737.5,375,187.5,150]);
    if(at===1)box.forEach((v,i)=>close(v,[725,387.5,150,187.5][i]));
    if(at===1)await p.evaluate(()=>motionDeck.setTheme('dark'));
  }
  await p.evaluate(()=>motionDeck.go(0,2));
  assert.equal(await p.locator('[data-id="fill"]').getAttribute('clip-path'),null);
  assert.equal(await p.locator('[data-id="fill"]').getAttribute('data-frame-clip'),null);
});
