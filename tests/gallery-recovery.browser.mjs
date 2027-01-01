import test from 'node:test';
import assert from 'node:assert/strict';
import {openGallery} from './gallery-fixture.mjs';
import {chromium} from 'playwright';

async function seek(page,ms){
  await page.locator('.playhead').evaluate((slider,ms)=>{
    slider.value=ms;
    slider.dispatchEvent(new Event('input'));
  },ms);
}

// Count actual composited pixels. A live WebGL context alone does not prove
// that the browser displayed the surface, especially after a GPU reset.
async function picture(page){
  const shot=await page.locator('.construction').screenshot();
  const area=await page.evaluate(async data=>{
    const image=new Image();
    image.src='data:image/png;base64,'+data;
    await image.decode();
    const probe=document.createElement('canvas');
    probe.width=128;probe.height=96;
    const ctx=probe.getContext('2d');
    ctx.drawImage(image,0,0,128,96);
    const rgba=ctx.getImageData(0,0,128,96).data;
    let count=0;
    for(let i=0;i<rgba.length;i+=4)if(Math.max(rgba[i+1],rgba[i+2])-rgba[i]>45)count++;
    return count;
  },shot.toString('base64'));
  assert.ok(area>350,'missing gallery surface, colored pixels = '+area);
  return shot;
}

test('the default Chromium compositor displays the tube, torus and splats',async t=>{
  const b=await chromium.launch();
  t.after(()=>b.close());
  const p=await b.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'});
  await openGallery(p,'?start=torus');
  for(const ms of [21000,34500,6000]){
    await seek(p,ms);await picture(p);
  }
});

test('unavailable WebGL and failed shader compilation both retain the gallery',async t=>{
  const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  t.after(()=>b.close());
  for(const unsupported of [true,false]){
    const p=await b.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'});
    await p.addInitScript(unsupported=>{
      const native=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(kind,...args){
        if(kind==='webgl2'&&unsupported)return null;
        const context=native.call(this,kind,...args);
        if(kind==='webgl2'&&context)context.getShaderParameter=()=>false;
        return context;
      };
    },unsupported);
    await openGallery(p,'?start=torus');
    assert.equal(await p.locator('canvas[data-renderer=canvas2d]').count(),2);
    for(const time of [21000,6000]){await seek(p,time);await picture(p)}
    await p.close();
  }
});

test('losing either WebGL layer leaves the playhead, orbit and original focus target usable',async t=>{
  const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-compositing']});
  t.after(()=>b.close());
  const p=await b.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await openGallery(p,'?start=torus');
  await seek(p,34500);await picture(p);
  const control=p.locator('.construction canvas[tabindex]');
  await control.focus();
  await p.evaluate(()=>{
    window.loss=[...document.querySelectorAll('canvas[data-renderer]')].map(c=>c.getContext('webgl2').getExtension('WEBGL_lose_context'));
    loss[0].loseContext();
  });
  await p.waitForSelector('canvas[tabindex][data-renderer=canvas2d]');
  await picture(p);
  assert.equal(await p.locator('.playhead').inputValue(),'34500');
  assert.equal(await control.evaluate(c=>c===document.activeElement),true);
  await seek(p,21000);
  const tube=await picture(p);
  await p.keyboard.press('ArrowRight');
  assert.equal(tube.equals(await picture(p)),false);
  await p.keyboard.press('Home');
  assert.ok(tube.equals(await picture(p)));
  await seek(p,6000);
  await p.evaluate(()=>loss[1].loseContext());
  await p.waitForSelector('.splat-field[data-renderer=canvas2d]');
  await picture(p);
  await p.setViewportSize({width:390,height:844});
  await seek(p,34500);await picture(p);
  await p.evaluate(()=>loss.forEach(ext=>ext.restoreContext()));
  await p.waitForFunction(()=>document.querySelectorAll('canvas[data-renderer=webgl2]').length===2);
  assert.equal(await p.locator('.construction canvas').count(),2);
  await picture(p);
  await seek(p,6000);await picture(p);
  assert.deepEqual(errors,[]);
});
