import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';

test('equations and 3D playback offline with and without WebGL',async t=>{
  const folder=await mkdtemp(join(tmpdir(),'motion-lab-'));
  t.after(()=>rm(folder,{recursive:true,force:true}));
  const file=join(folder,'lab.html');
  await writeFile(file,await bundle(await readDeck('skills/htmaniml/examples/descent.mjs')));
  const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader']});
  t.after(()=>browser.close());
  for(const mode of ['webgl2','canvas2d'])await t.test(mode,async()=>{
    const p=await browser.newPage({viewport:{width:1100,height:710},reducedMotion:'reduce'});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())});
    if(mode==='canvas2d')await p.addInitScript(()=>{
      const original=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        return type.startsWith('webgl')?null:original.call(this,type,...args);
      };
    });
    await p.goto(pathToFileURL(file).href+'?lang=en#scene=3&step=2');
    const canvas=p.locator('canvas');
    assert.equal(await canvas.getAttribute('data-renderer'),mode);
    const signature=()=>canvas.evaluate(c=>{
      const t=document.createElement('canvas');
      t.width=70;t.height=48;
      const g=t.getContext('2d');
      g.drawImage(c,0,0,70,48);
      const rgba=g.getImageData(0,0,70,48).data;
      return rgba.reduce((v,c,i)=>v+c*(1+i%17),0);
    });
    const before=await signature();
    assert.ok(before>400000);
    const r=await canvas.boundingBox();
    const x=r.x+r.width/2,y=r.y+r.height/2;
    await p.mouse.move(x,y);await p.mouse.down();
    await p.mouse.move(x+94,y-28,{steps:3});await p.mouse.up();
    assert.notEqual(await signature(),before);
    assert.deepEqual(await p.evaluate(()=>[motionDeck.sceneIndex,motionDeck.stepIndex]),[2,1]);
    await p.mouse.dblclick(x,y);
    assert.equal(await signature(),before);
    await p.evaluate(()=>motionDeck.seek(.35));
    const partial=await signature();
    assert.notEqual(partial,before);
    await p.evaluate(()=>{motionDeck.seek(.85);motionDeck.seek(.35)});
    assert.equal(await signature(),partial);
    await p.evaluate(()=>{motionDeck.go(1,1);motionDeck.setLanguage('ko')});
    assert.ok(await p.locator('svg[data-formula] path').count()>10);
    assert.match(await p.locator('svg[data-id="update"]').getAttribute('aria-label'),/aligned/);
    assert.equal(await p.evaluate(()=>motionDeck.lang),'ko');
    assert.deepEqual(errors,[]);
    await p.close();
  });
});
