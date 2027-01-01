import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {circle,polyline} from '../skills/htmaniml/scripts/lib/shapes.mjs';
import {mesh3d,view3d} from '../skills/htmaniml/scripts/lib/space.mjs';

function pose(k){
  const x=k?1:-1;
  const patch=mesh3d('patch',{positions:[x-.45,-.5,0,x+.45,-.5,0,x,.5,0],indices:[0,1,2]},{morph:true});
  return {ease:'linear',camera2d:{zoom:k?1.44:1},nodes:[
    view3d('space',200,250,400,400,{interactive:true,camera:{yaw:0,pitch:0,distance:4,fov:60},objects:[patch]}),
    circle('pin',0,0,8,{pin:{view:'space',point:[1,0,1]}}),
    polyline('line',k?[[800,300],[950,300],[950,450]]:[[800,300],[1100,300]],{draw:k}),
    circle('pen',0,0,8,{follow:'line',offset:[0,12]}),circle('logo',710,180,9,{fixed:true})
  ]};
}
test('live pins, actual mesh deformation, stage camera, trace, reverse seek and cuts',async t=>{
  const deck=normalize({title:'test',scenes:[{title:'A',steps:[pose(0),pose(1),{...pose(0),duration:0,cutReason:'reset'}]}]});
  const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader']});
  t.after(()=>browser.close());
  for(const mode of ['webgl2','canvas2d'])await t.test(mode,async()=>{
    const page=await browser.newPage({viewport:{width:1140,height:790}});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    if(mode==='canvas2d')await page.evaluate(()=>{
      const old=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(id,...args){return id==='webgl2'?null:old.call(this,id,...args)};
    });
    await page.setContent(await bundle(deck));
    await page.evaluate(()=>motionDeck.go(0,1));
    const sample=pos=>page.evaluate(pos=>{
      motionDeck.seek(pos);
      const el=id=>document.querySelector('[data-id="'+id+'"]');
      const c=document.querySelector('canvas');
      const g=c.getContext('2d'),data=g.getImageData(0,0,c.width,c.height).data;
      let sum=0,n=0;
      for(let i=3;i<data.length;i+=4)if(data[i]>100){n++;sum+=((i-3)/4)%c.width;}
      const point=el('line').points.getItem(el('line').points.length-1);
      return {mode:c.dataset.renderer,centre:sum/n/c.width,logo:el('logo').getAttribute('transform'),
        scale:el('pen').getAttribute('transform'),x:el('pin').getAttribute('cx'),
        error:Math.hypot(+el('pen').getAttribute('cx')-point.x,+el('pen').getAttribute('cy')-point.y-12)};
    },pos);
    const mid=await sample(.5);
    assert.equal(mid.mode,mode);
    assert.ok(Math.abs(mid.centre-.5)<.01);
    assert.ok(mid.error<1e-4);
    assert.equal(mid.logo,null);
    assert.match(mid.scale,/scale\(1\.2\)/);
    assert.ok((await sample(.9)).centre>.62);
    assert.ok((await sample(.1)).centre<.38);
    assert.deepEqual(await sample(.5),mid);
    const box=await page.locator('canvas').boundingBox(), x=box.x+box.width/2,y=box.y+box.height/2;
    await page.mouse.move(x,y);await page.mouse.down();
    await page.mouse.move(x+50,y+10,{steps:3});await page.mouse.up();
    const pin=page.locator('[data-id="pin"]');
    assert.notEqual(await pin.getAttribute('cx'),mid.x);
    await page.mouse.dblclick(x,y);
    assert.equal(await pin.getAttribute('cx'),mid.x);
    assert.equal(await page.evaluate(()=>{motionDeck.go(0,2);motionDeck.seek(.5);return motionDeck.progress}),1);
    assert.deepEqual(errors,[]);
    await page.close();
  });
});

test('unpainted fills and strokes fade independently, including on reverse seeks',async t=>{
  const mark=(fill,stroke)=>circle('halo',800,420,160,{fill,stroke,strokeWidth:8});
  const deck=normalize({title:'Paint',scenes:[{title:'Stroke to fill',steps:[
    {nodes:[mark('none','#ff4237')]},
    {duration:1200,ease:'linear',nodes:[mark('#37c1ab','none')]}
  ]}]});
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const p=await browser.newPage();
  await p.setContent(await bundle(deck));
  const snapshots=await p.evaluate(async()=>{
    await window.motionDeckReady;
    motionDeck.go(0,1);
    return [0,.25,.499,.501,.75,1,.25,0].map(t=>{
      motionDeck.seek(t);
      const style=getComputedStyle(document.querySelector('[data-id="halo"]'));
      return [style.fill,style.stroke].map(s=>s==='none'?0:s.startsWith('rgba(')?Number(s.split(',').at(-1).slice(0,-1)):1);
    });
  });
  for(const [i,t] of [0,.25,.499,.501,.75,1,.25,0].entries()){
    const [fill,stroke]=snapshots[i];
    assert.ok(Math.abs(fill-t)<.005&&Math.abs(stroke-(1-t))<.005,JSON.stringify(snapshots));
  }
});
