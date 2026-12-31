import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';

test('timing inspector and field playback stay synchronized on both backends',async t=>{
  const html=await bundle(await readDeck('skills/htmaniml/examples/morph.mjs'));
  const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader']});
  t.after(()=>b.close());
  for(const renderer of ['webgl2','canvas2d'])await t.test(renderer,async()=>{
    const page=await b.newPage({viewport:{width:1100,height:820},reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    if(renderer==='canvas2d')await page.evaluate(()=>{
      const native=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(id,...args){return id==='webgl2'?null:native.call(this,id,...args)};
    });
    await page.setContent(html);
    await page.evaluate(()=>motionDeck.go(1,0));
    assert.equal(await page.locator('.md-score').isVisible(),false);
    await page.keyboard.press('t');
    assert.equal(await page.locator('.md-score').isVisible(),true);
    assert.equal(await page.locator('.score-bar').count(),await page.evaluate(()=>motionDeck.score.rows.length));
    const sample=t=>page.evaluate(t=>{
      motionDeck.seek(t);
      const panel=document.querySelector('.scene3d'),canvas=panel.querySelector('canvas'),n=panel._current;
      const {width:w,height:h}=canvas;
      const ctx=canvas.getContext('2d');
      const pixel=(x,y)=>ctx.getImageData(w*x,h*y,1,1).data[3];
      return {renderer:canvas.dataset.renderer,phase:n.objects[0].phase,yaw:n.camera.yaw,field:n.objects[0].field,
        center:pixel(.5,.5),side:pixel(.75,.5),cursor:document.querySelector('.score-cursor').style.left};
    },t);
    const before=await sample(.1);
    assert.equal(before.phase,undefined);
    const mid=await sample(.5);
    assert.ok(mid.phase>.4&&mid.phase<.6);
    assert.equal(mid.field,0);assert.ok(mid.center>240);assert.equal(mid.cursor,'50%');
    const hole=await sample(.79);
    assert.equal(hole.renderer,renderer);assert.equal(hole.center,0);assert.ok(hole.side>240);
    assert.deepEqual(await sample(.5),mid);
    await page.keyboard.press(']');
    assert.equal(await page.evaluate(()=>Math.round(motionDeck.progress*3550)),2990);
    await page.keyboard.press('[');
    assert.equal(await page.evaluate(()=>Math.round(motionDeck.progress*3550)),480);
    await page.evaluate(()=>motionDeck.go(1,1));
    const hold1=await sample(.35),hold2=await sample(.49);
    assert.equal(hold1.phase,.205);assert.equal(hold2.phase,.205);
    assert.notEqual(hold1.yaw,hold2.yaw);
    await page.locator('.score-tools button').nth(2).click();
    assert.equal(await page.evaluate(()=>motionDeck.rate),.5);
    await page.setViewportSize({width:390,height:844});
    const track=await page.locator('.score-plot').boundingBox();
    await page.mouse.click(track.x+track.width*.66,track.y+9);
    assert.ok(Math.abs(await page.evaluate(()=>motionDeck.progress)-.66)<.01);
    assert.deepEqual(errors,[]);
    await page.close();
  });
});
