// Run against a Pages build at its real project-path depth, without a live site.
import test from 'node:test';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {exampleSources} from '../scripts/example-files.mjs';
import {resolve, sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {access, readFile, readdir} from 'node:fs/promises';

const root=resolve('dist'), file=name=>pathToFileURL(resolve(root,name)).href;
const repo=process.env.GITHUB_REPOSITORY, [owner,project]=repo.split('/');
const starter='Install the htmaniml skill from https://github.com/'+repo+
  ' and use it to create an editable, animated HTML presentation I can open offline.\n\n'+
  'Follow a ray of sunlight through a raindrop to show why a rainbow appears at about 42°.';
const host=`https://${owner.toLowerCase()}.github.io/`;
const base=project.toLowerCase()===owner.toLowerCase()+'.github.io'?host:host+project+'/';

test('the standalone Pages checkout opens offline and links to the skill repository',async t=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--disable-gpu-compositing']});
  t.after(()=>browser.close());
  const p=await browser.newPage({offline:true,reducedMotion:'reduce'});
  await p.goto(file('index.html'));
  await p.waitForSelector('.playhead[aria-valuetext]');
  assert.equal(await p.locator('.install-link').evaluate(n=>n.href),'https://github.com/'+repo);
  assert.equal(await p.locator('header .repo').evaluate(n=>n.href),'https://github.com/'+repo);
  assert.equal(await p.locator('.copy-install').getAttribute('title'),starter);
  assert.equal(await p.locator('.problem-source').getAttribute('href'),
    'https://cdn2.kice.re.kr/27dae-suneung/27DaeSuneung_2.pdf#page=20');
  const urls=await p.locator('article a:not(.problem-source)').evaluateAll(elements=>elements.map(a=>a.href));
  const examples=[...(await exampleSources()).keys()].sort();
  const talks=await p.locator('.grid a[data-talk]').evaluateAll(items=>items.map(a=>a.href).sort());
  const unlisted=['hanoi.html','shift.html','wheel.html'];
  assert.deepEqual(talks,examples.filter(n=>!unlisted.includes(n)).map(file));
  assert.deepEqual(await p.locator('.save-talk').evaluateAll(items=>items.map(a=>a.href).sort()),talks);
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
  assert.equal(await p.evaluate(()=>window.copied),starter);
  await p.locator('#prompt-gaussian-splatting').click();
  assert.equal(await p.locator('.prompt-source').getAttribute('href'),'https://github.com/'+repo+'/blob/main/examples/gaussian-splatting.mjs');
  await p.locator('.copy-prompt').click();
  assert.ok((await p.evaluate(()=>window.copied)).endsWith('/a-comprehensive-analysis-of-gaussian-splatting-rasterization/'));
  await p.keyboard.press('Escape');
  const command=p.locator('.copy-command');
  for(const width of [320,390,701,920,1280]){
    await p.setViewportSize({width,height:850});
    const readable=await command.evaluate(button=>{
      const text=button.querySelector('code');
      const box=button.getBoundingClientRect();
      return box.width>=265 && box.height>=44 && box.right<=innerWidth &&
        text.offsetHeight<=parseFloat(getComputedStyle(text).lineHeight)+1 &&
        text.getBoundingClientRect().right<=button.querySelector('svg').getBoundingClientRect().left;
    });
    assert.ok(readable,'the install command must fit on one line at '+width);
  }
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
  await p.locator('.explain a[href*="docs/rainbow.html"]').click();
  assert.equal(p.url(),base+'docs/rainbow.html?theme=light');
  const scrub=p.locator('#scrub');
  await scrub.waitFor();
  const rainbow=()=>p.frames()[1].evaluate(()=>[motionDeck.sceneIndex,motionDeck.stepIndex,motionDeck.progress,motionDeck.theme]);
  assert.deepEqual(await rainbow(),[4,0,1,'light']);
  await scrub.fill('1550');
  const middle=await rainbow();
  assert.deepEqual(middle,[4,2,.55,'light']);
  await p.locator('.chapters button').last().click();
  assert.deepEqual(await rainbow(),[4,3,1,'light']);
  await p.locator('#play').click();
  await p.frames()[1].waitForFunction(()=>motionDeck.running&&motionDeck.progress>0);
  await p.locator('#play').click();
  assert.equal(await p.frames()[1].evaluate(()=>motionDeck.running),false);
  await scrub.fill('1550');
  assert.deepEqual(await rainbow(),middle);
  await p.goto(base+'?theme=light#examples');
  await p.locator('.explain a[href*="docs/fusion.html"]').click();
  assert.equal(p.url(),base+'docs/fusion.html?theme=light');
  const toggle=p.locator('.controls button');
  await toggle.waitFor();
  const state=()=>p.frames()[1].evaluate(()=>[motionDeck.sceneIndex,motionDeck.stepIndex,motionDeck.theme]);
  assert.deepEqual(await state(),[1,3,'light']);
  await toggle.click();
  assert.deepEqual(await state(),[2,0,'light']);
  await toggle.click();
  assert.deepEqual(await state(),[1,3,'light']);
  await p.goto(base+'?theme=dark#examples');
  await p.locator('.explain a[href*="docs/jazz.html"]').click();
  assert.equal(p.url(),base+'docs/jazz.html?theme=dark');
  const figure=p.frameLocator('iframe');
  const solo=figure.locator('[data-voice=color]'),full=figure.locator('[data-voice=full]');
  await solo.waitFor();
  await p.locator('iframe').scrollIntoViewIfNeeded();
  assert.deepEqual(await state(),[5,2,'dark']);
  const pianoKeys=()=>p.frames()[1].evaluate(()=>Array.from(document.querySelectorAll('rect.jazz-sounding'),el=>el.dataset.id).sort());
  assert.deepEqual(await pianoKeys(),[]);
  await solo.click();
  await figure.locator('rect.jazz-sounding').first().waitFor();
  assert.deepEqual(await pianoKeys(),['piano-key-68']);
  await full.click();
  await figure.locator('rect.jazz-sounding').nth(3).waitFor();
  assert.deepEqual(await pianoKeys(),[50,60,65,68].map(n=>'piano-key-'+n));
  await full.click();
  assert.deepEqual(await pianoKeys(),[]);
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
  assert.equal(p.url().split(/[?#]/)[0],base+'rainbow.html');
  assert.deepEqual(await p.evaluate(()=>[motionDeck.sceneIndex,motionDeck.stepIndex]),[0,0]);
  await p.goto(base+'recipes/named-terms.html?lang=ko#scene=1&step=3');
  await p.evaluate(()=>motionDeckReady);
  assert.deepEqual(await p.evaluate(()=>[motionDeck.lang,motionDeck.stepIndex,motionDeck.terms.length]),['ko',2,2]);
  assert.deepEqual(errors,[]);
  assert.ok((await readFile('dist/.nojekyll')).length===0);
});

test('every share URL has a complete card before any scripts or inline assets',async()=>{
  const pages=(await readdir(root,{recursive:true})).filter(f=>f.endsWith('.html'));
  const examples=[...(await exampleSources()).keys()];
  const mark=(await readFile('scripts/gallery/mark.png')).toString('base64');
  const png=async url=>{
    assert.ok(url.startsWith(base),url);
    const [path,hash]=url.slice(base.length).split('?v=');
    const bytes=await readFile(resolve(root,path));
    assert.equal(hash,createHash('sha256').update(bytes).digest('hex').slice(0,12),path);
    assert.equal(bytes.toString('hex',0,8),'89504e470d0a1a0a',path);
    assert.ok(bytes.length<1000000,path);
    return [bytes.readUInt32BE(16),bytes.readUInt32BE(20)];
  };
  for(const name of pages){
    const head=(await readFile(resolve(root,name),'utf8')).slice(0,8192).split(/<style|<script|<\/head>/)[0];
    const tags=Object.fromEntries(Array.from(head.matchAll(/<meta (?:name|property)="([^"]+)" content="([^"]+)"/g),m=>[m[1],m[2]]));
    const url=base+(name==='index.html'?'':name);
    assert.ok(head.includes('<link rel="canonical" href="'+url+'">'),name);
    assert.ok(head.includes('rel="icon" type="image/png" sizes="64x64" href="data:image/png;base64,'+mark+'"'),name);
    assert.equal(tags['og:url'],url);
    assert.equal(tags['og:site_name'],'HTManimL');
    assert.ok(['article','website'].includes(tags['og:type']));
    assert.equal(tags['twitter:card'],'summary_large_image');
    for(const key of ['title','description','image:alt']){
      assert.ok(tags['og:'+key],name+' '+key);
      assert.equal(tags['twitter:'+key],tags['og:'+key]);
    }
    assert.equal(tags['og:image:type'],'image/png');
    const size=await png(tags['og:image']);
    assert.deepEqual(size,[+tags['og:image:width'],+tags['og:image:height']]);
    assert.ok(size[0]>=900&&size[1]>=450);
    if(name==='index.html'){
      assert.deepEqual(size,[1200,630]);
      assert.deepEqual(await png(tags['twitter:image']),[1280,640]);
    }else{
      assert.equal(tags['twitter:image'],tags['og:image']);
      if(examples.includes(name))assert.equal(tags['og:image'].split('?')[0],base+'posters/'+name.replace('.html','-dark.png'));
    }
    assert.ok(head.includes('rel="apple-touch-icon" sizes="180x180" href="'+base+'apple-touch-icon.png"'),name);
  }
  const icon=await readFile(resolve(root,'apple-touch-icon.png'));
  assert.deepEqual([icon.readUInt32BE(16),icon.readUInt32BE(20)],[180,180]);
});
