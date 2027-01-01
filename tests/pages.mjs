// Run against a Pages build at its real project-path depth, without a live site.
import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {resolve, sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {access, readFile, readdir} from 'node:fs/promises';

const root=resolve('dist'), file=name=>pathToFileURL(resolve(root,name)).href;
const repo=process.env.GITHUB_REPOSITORY, [owner,project]=repo.split('/');
const base=`https://${owner.toLowerCase()}.github.io/${project}/`;

test('the standalone Pages checkout opens offline and links to the skill repository',async t=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--disable-gpu-compositing']});
  t.after(()=>browser.close());
  const p=await browser.newPage({offline:true,reducedMotion:'reduce'});
  await p.goto(file('index.html'));
  await p.waitForSelector('.playhead[aria-valuetext]');
  assert.equal(await p.locator('.install-link').evaluate(n=>n.href),'https://github.com/'+repo);
  assert.equal(await p.locator('header .repo').evaluate(n=>n.href),'https://github.com/'+repo);
  assert.equal(await p.locator('.copy-install').getAttribute('title'),'Install the htmaniml skill from https://github.com/'+repo);
  const urls=await p.locator('article a').evaluateAll(elements=>elements.map(a=>a.href));
  const examples=(await readdir('examples')).filter(name=>name.endsWith('.html')).sort();
  const talks=await p.locator('.grid a[data-talk]').evaluateAll(items=>items.map(a=>a.href).sort());
  const unlisted=['hanoi.html','shift.html','wheel.html'];
  assert.deepEqual(talks,examples.filter(n=>!unlisted.includes(n)).map(file));
  for(const name of unlisted)await access(new URL(file(name)));
  for(const url of urls)await access(new URL(url));
});

test('the GitHub project URL loads assets, posters, install prompt and slide links',async t=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--disable-gpu-compositing']});
  t.after(()=>browser.close());
  const p=await browser.newPage({reducedMotion:'reduce'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>window.copied=s}}));
  await p.route('**/*',async route=>{
    const url=route.request().url().split(/[?#]/)[0];
    const path=resolve(root,decodeURIComponent(url.slice(base.length))||'index.html');
    if(url.startsWith(base)&&path.startsWith(root+sep)){
      try{await access(path);return await route.fulfill({path})}catch{}
    }
    errors.push(url);
    await route.abort();
  });
  await p.goto(base+'?theme=dark');
  await p.waitForSelector('.playhead[aria-valuetext]');
  await p.click('.copy-install');
  assert.equal(await p.evaluate(()=>window.copied),'Install the htmaniml skill from https://github.com/'+repo);
  await p.locator('#prompt-gaussian-splatting').click();
  assert.equal(await p.locator('.prompt-source').getAttribute('href'),'https://github.com/'+repo+'/blob/main/examples/gaussian-splatting.mjs');
  await p.locator('.copy-prompt').click();
  assert.ok((await p.evaluate(()=>window.copied)).endsWith('/a-comprehensive-analysis-of-gaussian-splatting-rasterization/'));
  await p.keyboard.press('Escape');
  const command=p.locator('.copy-command');
  assert.equal(await command.locator('code').innerText(),'npx skills add '+repo);
  await command.click();
  assert.equal(await p.evaluate(()=>window.copied),'npx skills add '+repo);
  assert.ok(await command.evaluate(el=>el.hasAttribute('data-copied')));
  for(const mode of ['dark','light']){
    if(mode==='light')await p.click('.theme');
    const paths=await p.locator('img[data-poster]').evaluateAll(imgs=>imgs.map(img=>img.src));
    for(const src of paths){
      assert.ok(src.startsWith(base+'posters/'));
      await access(resolve(root,src.slice(base.length)));
    }
  }
  await p.locator('.explain a').nth(1).click();
  assert.equal(p.url(),base+'docs/fusion.html?theme=light');
  const toggle=p.locator('.controls button');
  await toggle.waitFor();
  const state=()=>p.frames()[1].evaluate(()=>[motionDeck.sceneIndex,motionDeck.stepIndex,motionDeck.theme]);
  assert.deepEqual(await state(),[1,3,'light']);
  await toggle.click();
  assert.deepEqual(await state(),[2,0,'light']);
  await toggle.click();
  assert.deepEqual(await state(),[1,3,'light']);
  await p.goto(base+'?theme=light');
  await p.waitForSelector('.playhead[aria-valuetext]');
  if(await p.locator('.feature').count()){
    await p.locator('.excerpts a').last().click();
    await p.waitForFunction(()=>window.motionDeckReady!=null);
    await p.evaluate(()=>motionDeckReady);
    assert.equal(p.url().split(/[?#]/)[0],base+'bf16-triton.html');
    assert.deepEqual(await p.evaluate(()=>[motionDeck.sceneIndex,motionDeck.stepIndex,motionDeck.theme]),[3,0,'light']);
    await p.goto(base+'?theme=dark');
    await p.waitForSelector('.playhead[aria-valuetext]');
  }
  await p.click('.demo');
  await p.waitForFunction(()=>window.motionDeckReady!=null);
  await p.evaluate(()=>motionDeckReady);
  assert.equal(p.url().split(/[?#]/)[0],base+'gaussian-splatting.html');
  assert.deepEqual(await p.evaluate(()=>[motionDeck.sceneIndex,motionDeck.stepIndex]),[0,0]);
  await p.goto(base+'recipes/named-terms.html?lang=ko#scene=1&step=3');
  await p.evaluate(()=>motionDeckReady);
  assert.deepEqual(await p.evaluate(()=>[motionDeck.lang,motionDeck.stepIndex,motionDeck.terms.length]),['ko',2,2]);
  assert.deepEqual(errors,[]);
  assert.ok((await readFile('dist/.nojekyll')).length===0);
});
