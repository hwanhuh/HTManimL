import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {spawnSync,execFileSync} from 'node:child_process';
import {mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {render} from '../skills/htmaniml/scripts/lib/render.mjs';
import {writeMovie} from '../skills/htmaniml/scripts/lib/movie.mjs';

const ffmpeg=process.env.FFMPEG||'ffmpeg';
const skip=!spawnSync(ffmpeg,['-hide_banner','-encoders'],{encoding:'utf8'}).stdout?.includes('libx264')
  &&'Optional FFmpeg with libx264 is missing';
async function scratch(t){
  const dir=await mkdtemp(join(tmpdir(),'htmaniml-test-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  return dir;
}

const fusionSource='examples/fusion-story.mjs';
async function fusionHTML(t){
  const path=join(await scratch(t),'fusion-story.html');
  await writeFile(path,await bundle(await readDeck(fusionSource)));
  return path;
}

test('source and HTML render the same ordered motion across worker counts',{skip},async t=>{
  const dir=await scratch(t);
  const opts=['--from','1.1','--to','2.1','--fps','8','--size','360p','--hold','250','--theme','dark','--lang','ko'];
  const video=join(dir,'file with spaces.mp4');
  await render([await fusionHTML(t),video,...opts,'--jobs','3']);
  const decode=()=>execFileSync(ffmpeg,['-v','error','-i',video,'-pix_fmt','gray','-f','rawvideo','-'],{maxBuffer:8000000});
  const bytes=decode(),stride=640*360;
  assert.equal(bytes.length,stride*18);
  // Both settled frames contain ink. The equation and title move in between.
  const frame=i=>bytes.subarray(i*stride,(i+1)*stride);
  for(const i of [0,8,17])assert.ok(frame(i).some(v=>v>150));
  assert.ok(!frame(0).equals(frame(8))&&!frame(8).equals(frame(17)));
  await render([fusionSource,video,...opts,'--jobs','1']);
  assert.ok(decode().equals(bytes));
  assert.deepEqual(await readdir(dir),['file with spaces.mp4']);
});

test('failed captures leave the last complete movie in place',{skip},async t=>{
  const dir=await scratch(t),file=join(dir,'clip.mp4');
  await writeFile(file,'old');
  const plan={frames:2,captures:2,*samples(){yield {};yield {fail:true}}};
  await assert.rejects(writeMovie(file,{width:640,height:360,fps:24,jobs:1},plan,
    async()=>({fail})=>{if(fail)throw Error('failed paint')}),/failed paint/);
  assert.equal(await readFile(file,'utf8'),'old');
  assert.deepEqual(await readdir(dir),['clip.mp4']);
});

test('live takes require a user choice, refuse monitor capture and release tracks on save',async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({acceptDownloads:true,offline:true});
  page.setDefaultTimeout(8000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  // Use a local canvas as the test stream. Never open a system share dialog.
  await page.addInitScript(()=>{
    const devices=navigator.mediaDevices;
    window.calls=[];
    let handle;
    devices.setCaptureHandleConfig=config=>{handle=config.handle};
    devices.getDisplayMedia=async opts=>{
      calls.push(opts);
      if(calls.length===1)throw new DOMException('cancel','NotAllowedError');
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
      const stream=canvas.captureStream(30);
      window.track=stream.getVideoTracks()[0];
      track.getSettings=()=>({displaySurface:calls.length===2?'monitor':'browser'});
      track.getCaptureHandle=()=>({handle:calls.length===3?'another-tab':handle});
      const draw=()=>{
        ctx.fillStyle='hsl('+performance.now()+' 70% 50%)';ctx.fillRect(0,0,300,150);
        if(track.readyState==='live')requestAnimationFrame(draw);
      };
      draw();
      return stream;
    };
  });
  await page.goto(pathToFileURL(await fusionHTML(t)).href+'?lang=ko');
  await page.waitForFunction(()=>!!window.motionDeck);
  await page.keyboard.press('t');
  const button=page.locator('.record-take'),choose=page.locator('.record-info button').first();
  assert.equal(await button.innerText(),'녹화');
  await button.click();
  assert.equal(await page.evaluate(()=>calls.length),0);
  await choose.click();
  assert.equal(await page.locator('.record-info').isVisible(),false);
  await button.click();
  for(let i=0;i<2;i++){
    await choose.click();
    assert.equal(await page.evaluate(()=>track.readyState),'ended');
    assert.equal(await page.locator('[data-recording]').count(),0);
  }
  await choose.click();
  await page.waitForSelector('[data-recording]');
  assert.equal(await page.locator('#navigation').isVisible(),false);
  assert.equal(await page.locator('.md-score').isVisible(),false);
  await page.waitForTimeout(450);
  const saved=page.waitForEvent('download');
  await page.keyboard.press('v');
  const download=await saved;
  assert.match(download.suggestedFilename(),/\.(mp4|webm)$/);
  assert.ok((await readFile(await download.path())).length>200);
  assert.ok(await page.evaluate(()=>calls.every(c=>!c.audio)&&track.readyState==='ended'));
  assert.ok(await page.locator('#navigation').isVisible());
  assert.ok(await page.locator('.record-info a').isVisible());
  assert.deepEqual(errors,[]);
});
