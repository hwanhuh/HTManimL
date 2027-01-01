import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {worldPoint} from '../skills/htmaniml/assets/projection.mjs';

test('the fixed side view measures the marked 3D arrow through a wave, orbit and slide',async t=>{
  const deck=await readDeck('skills/htmaniml/examples/wave-field.mjs');
  const buffers=deck.batches.map(s=>{
    const bytes=Buffer.from(s,'base64');
    return new Float32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4);
  });
  const pin=deck.scenes[0].steps[0].nodes.find(n=>n.id==='locator').pin.point;
  const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader']});
  t.after(()=>browser.close());
  const page=await browser.newPage();
  await page.setContent(await bundle(deck));
  const frames=await page.evaluate(async()=>{
    await motionDeckReady;
    const mark=id=>document.querySelector('[data-id="'+id+'"]');
    const attr=(id,k)=>Number(mark(id).getAttribute(k));
    return [1,2,3].map(i=>{
      motionDeck.go(0,i);
      return [0,.19,.35,.5,.67,.84,1,.5,.19].map(at=>{
        motionDeck.seek(at);
        const panel=mark('water')._current;
        return {objects:panel.objects,yaw:panel.camera.yaw,anchor:attr('locator','cx'),
          base:attr('profile','x1'),zero:attr('level','y1'),
          run:attr('profile','x2')-attr('profile','x1'),
          rise:attr('profile','y1')-attr('profile','y2'),
          reading:Number(mark('slope').textContent.match(/-?\d+\.\d+/)[0])};
      });
    });
  });
  for(const samples of frames){
    assert.deepEqual(samples[7],samples[3]);
    assert.deepEqual(samples[8],samples[1]);
    for(const frame of samples){
      // Read the packed vector endpoints at the live interpolation phase.
      // The side view must agree even when its screen projection changes.
      const [a,b]=['from','to'].map(end=>worldPoint(frame,{...pin,end},null,buffers));
      const slope=(b[1]-a[1])/Math.hypot(b[0]-a[0],b[2]-a[2]);
      assert.ok(Math.abs(frame.reading-slope)<.00501);
      assert.ok(Math.abs(frame.rise/frame.run-slope)<1e-5);
      assert.equal(frame.base,frames[0][0].base);
      assert.equal(frame.zero,frames[0][0].zero);
    }
  }
  const [wave,slide,back]=frames;
  assert.ok(wave[0].rise>0&&wave[3].rise<0);
  assert.equal(wave[0].yaw,wave[3].yaw);
  assert.notEqual(wave[3].yaw,wave[5].yaw);
  assert.equal(wave[3].rise,wave[5].rise);
  assert.ok(slide[0].anchor<slide[3].anchor&&slide[3].anchor<slide[6].anchor);
  assert.ok(slide.every(s=>s.rise===slide[0].rise&&s.yaw===slide[0].yaw));
  assert.equal(back[6].anchor,wave[0].anchor);
  assert.equal(back[6].rise,wave[0].rise);
});
