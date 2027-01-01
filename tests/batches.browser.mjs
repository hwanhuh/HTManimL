import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {circle} from '../skills/htmaniml/scripts/lib/shapes.mjs';
import {box3d,points3d,vectors3d,view3d} from '../skills/htmaniml/scripts/lib/space.mjs';

const pin=(id,point)=>circle(id,0,0,4,{pin:{view:'v',point}});
const point={object:'cloud',index:1},tip={object:'flow',index:0,end:'to'};
const pose=(i,track)=>({duration:2000,ease:'linear',nodes:[
  view3d('v',350,150,900,600,{interactive:true,renderScale:track?1:undefined,camera:{yaw:0,pitch:0,distance:6,fov:60,track},objects:[
    points3d('cloud',[[2,1,0],[2*i-1,1,0]],{size:12,color:'#ff3300'}),
    vectors3d('flow',[[2*i-2,-1,0]],[[2*i,-1,0]],{width:6,color:'#00bbff'}),
    box3d('reference',[2.5,0,0],.24)
  ]}),pin('point',point),pin('tip',tip)],
  ...(i?{timeline:{tracks:[{target:'v',channel:'objects',objects:['flow'],keys:[[600,.6],[1000,.3]],ease:'linear'}]}}:{})
});
const data=normalize({title:'Flow',scenes:[undefined,point,tip].map(track=>({
  title:'Samples',bare:true,steps:[pose(0,track),pose(1,track)]
}))});
test('projected point, shaft, arrowhead and tracked samples survive reversal and jumps',async t=>{
  const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader']});
  t.after(()=>browser.close());
  for(const mode of ['webgl2','canvas2d'])await t.test(mode,async()=>{
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.text().includes('3D fallback'))errors.push(m.text())});
    if(mode==='canvas2d')await page.evaluate(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        return type==='webgl2'?null:get.call(this,type,...args);
      };
    });
    await page.setContent(await bundle(data));
    const rows=await page.evaluate(async()=>{
      await window.motionDeckReady;
      const el=id=>document.querySelector('[data-id="'+id+'"]');
      const pos=id=>['cx','cy'].map(k=>+el(id).getAttribute(k));
      return [0,1,2].flatMap(i=>[0,.15,.3,.5,.85,1,.15].map((t,j)=>{
        if(j%3===0)motionDeck.go(i,1,t);else motionDeck.seek(t);
        const canvas=el('v').querySelector('canvas'),ctx=canvas.getContext('2d'),ratio=canvas.height/600;
        const point=pos('point'),tip=pos('tip');
        const ink=([x,y],offset,dy=0)=>ctx.getImageData(Math.floor((x-350+offset)*ratio),
          Math.floor((y-150+dy)*ratio),1,1).data[3]>180;
        return {i,t,point,tip,ratio,aim:el('v')._current.camera.target,mode:canvas.dataset.renderer,
          ink:[ink(point,0),ink(tip,-50),ink(tip,-15,6),ink(tip,-50,6),ink(tip,5)]};
      }));
    });
    assert.deepEqual(errors,[]);
    for(const r of rows){
      const {i,t}=r,s=t<=.3?2*t:t<=.5?.6-1.5*(t-.3):.3+1.4*(t-.5);
      const point=[2*t-1,1,0],tip=[2*s,-1,0],aim=[[0,0,0],point,tip][i];
      const project=([x,y])=>[800+(x-aim[0])*50*Math.sqrt(3),450-(y-aim[1])*50*Math.sqrt(3)];
      const close=(a,b)=>assert.ok(a.every((v,k)=>Math.abs(v-b[k])<1e-6),JSON.stringify(r));
      close(r.aim,aim);close(r.point,project(point));close(r.tip,project(tip));
      assert.equal(r.mode,mode);
      assert.equal(r.ratio,i===0&&mode==='webgl2'?1.5:1);
      assert.deepEqual(r.ink,[true,true,true,false,false],JSON.stringify(r));
    }
    await page.close();
  });
});

test('a vector field spans texture rows and reuses both keyframes on reverse seeks',async t=>{
  const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader']});
  t.after(()=>browser.close());
  const page=await browser.newPage();
  await page.evaluate(()=>{
    const proto=WebGL2RenderingContext.prototype,get=proto.getParameter,upload=proto.texImage2D;
    // Force several texture rows and a partial last row with just eleven arrows.
    proto.getParameter=function(key){return key===this.MAX_TEXTURE_SIZE?8:get.call(this,key)};
    window.fields=[];
    proto.texImage2D=function(...args){
      if(args[2]===this.RGB32F)fields.push([args[3],args[4]]);
      return upload.call(this,...args);
    };
  });
  const steps=[0,1].map(t=>{
    const from=Array.from({length:11},(_,i)=>[t-2,(i-5)*.4,0]);
    const to=from.map(([x,y,z])=>[x+2,y,z]);
    return {nodes:[view3d('v',350,150,900,600,{renderScale:1,
      camera:{yaw:0,pitch:0,distance:6,fov:60},objects:[vectors3d('v1',from,to,{width:6})]})]};
  });
  await page.setContent(await bundle(normalize({title:'Rows',ease:'linear',scenes:[{title:'Rows',bare:true,steps}]})));
  const result=await page.evaluate(async()=>{
    await window.motionDeckReady;
    motionDeck.go(0,1,.1);
    const canvas=document.querySelector('#stage canvas'),ctx=canvas.getContext('2d');
    const rows=[.15,.85,.15].map(t=>{
      motionDeck.seek(t);
      const pixel=(x,y)=>ctx.getImageData(450+x*50*Math.sqrt(3),300-y*50*Math.sqrt(3),1,1).data[3];
      return Array.from({length:11},(_,i)=>{
        const y=(i-5)*.4;
        return pixel(t-1.9,y)>200&&pixel(t-2.1,y)===0;
      });
    });
    return {rows,fields,renderer:canvas.dataset.renderer};
  });
  assert.equal(result.renderer,'webgl2');
  assert.deepEqual(result.fields,[[8,3],[8,3]]);
  assert.ok(result.rows.flat().every(Boolean));
});

test('moving a static panel reuses its image until orbit, palette or camera changes',async t=>{
  const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader']});
  t.after(()=>browser.close());
  const steps=[0,1,2].map(i=>({nodes:[
    view3d('v',300+100*i,150,800,600,{interactive:true,renderScale:1,
      camera:{yaw:0,pitch:0,distance:6,fov:60,turns:i===2?1:0},
      objects:[points3d('cloud',[[1,0,0]],{size:20,color:'$accent'})]}),
    pin('point',{object:'cloud',index:0})
  ]}));
  const html=await bundle(normalize({title:'Still',appearance:'auto',ease:'linear',
    scenes:[{title:'Still',bare:true,steps}]}));
  for(const mode of ['webgl2','canvas2d'])await t.test(mode,async()=>{
    const page=await browser.newPage({colorScheme:'light'});
    if(mode==='canvas2d')await page.evaluate(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(k,...args){return k==='webgl2'?null:get.call(this,k,...args)};
    });
    await page.setContent(html);
    const first=await page.evaluate(async()=>{
      await window.motionDeckReady;
      motionDeck.go(0,1,.2);
      const panel=document.querySelector('[data-id="v"]'),ctx=panel.firstChild.getContext('2d');
      window.paints=0;
      const clear=ctx.clearRect.bind(ctx);
      ctx.clearRect=(...args)=>{paints++;clear(...args)};
      window.read=()=>[paints,+document.querySelector('[data-id="point"]').getAttribute('cx'),
        ...ctx.getImageData(486,300,1,1).data];
      const start=read();
      motionDeck.seek(.8);
      return [panel.firstChild.dataset.renderer,start,read()];
    });
    assert.equal(first[0],mode);
    assert.equal(first[2][0],0);
    assert.ok(Math.abs(first[2][1]-first[1][1]-60)<1e-6);
    assert.equal(first[2].at(-1),255);
    const dark=await page.evaluate(()=>{motionDeck.setTheme('dark');return read()});
    assert.equal(dark[0],1);assert.notDeepEqual(dark.slice(2),first[2].slice(2));
    const {x,y}=await page.locator('.scene3d').boundingBox();
    await page.mouse.move(x+60,y+60);await page.mouse.down();await page.mouse.move(x+160,y+100);await page.mouse.up();
    const orbit=await page.evaluate(()=>read());
    assert.notEqual(orbit[1],dark[1]);
    const restored=await page.evaluate(()=>{motionDeck.seek(.2);return read()});
    assert.ok(restored[0]>orbit[0]);
    assert.equal(restored[1],first[1][1]);
    assert.deepEqual(restored.slice(2),dark.slice(2));
    const yaw=await page.evaluate(()=>{
      motionDeck.go(0,2,.5);
      return document.querySelector('.scene3d')._current.camera.yaw;
    });
    assert.equal(yaw,180);
    await page.close();
  });
});
