// Exercise the dist and file:// copies produced by npm run examples.
import {test} from 'node:test';
import {createServer} from 'node:http';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {access, mkdtemp, readFile, readdir, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {review} from '../skills/htmaniml/scripts/lib/review.mjs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {exampleSources} from '../scripts/example-files.mjs';

const file=name=>pathToFileURL(resolve('dist',name)).href;
const listed=name=>!['hanoi.html','shift.html','wheel.html'].includes(name);
async function gallery(t,opts={},entry=file('index.html')){
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--disable-gpu-compositing']});
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true,reducedMotion:'reduce',viewport:{width:1300,height:860},...opts});
  page.setDefaultTimeout(12000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('requestfailed',r=>errors.push(r.url().slice(0,140)));
  t.after(()=>assert.deepEqual(errors,[]));
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{window.copied=value}}});
  });
  await page.goto(entry);
  await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-boot'));
  return page;
}

test('starter prompts belong to the card, with only the displayed reference on the clipboard',async t=>{
  const entry=pathToFileURL(resolve('index.html')).href;
  const p=await gallery(t,{viewport:{width:390,height:844}},entry+'#prompt-quad-remesh');
  const dialog=p.locator('#prompt');
  await dialog.waitFor({state:'visible'});
  assert.equal(await dialog.locator('h2').innerText(),'Quad remeshing');
  await p.keyboard.press('Escape');
  assert.equal(await p.evaluate(()=>document.activeElement.id),'prompt-quad-remesh');
  const {prompts,references}=await import('../scripts/gallery/prompts.mjs');
  assert.equal(await p.locator('.see-prompt').count(),Object.keys(prompts).length);
  assert.equal(await p.locator('.feature .see-prompt,[data-quote],.original-brief').count(),0);
  assert.equal(references.conics,'https://cdn2.kice.re.kr/27dae-suneung/27DaeSuneung_2.pdf#page=20');
  assert.equal(await p.locator('.problem-source').getAttribute('href'),references.conics);
  for(const [slug,text] of Object.entries(prompts)){
    const ref=references[slug],btn=p.locator('#prompt-'+slug);
    await btn.click();
    assert.equal(await dialog.locator('#prompt-text').innerText(),text);
    assert.equal(await dialog.locator('.copy-prompt span').innerText(),'Copy prompt');
    const citation=dialog.locator('.prompt-reference a');
    assert.equal(await citation.isVisible(),!!ref);
    assert.equal(await citation.getAttribute('href'),ref??null);
    if(slug==='conics')assert.match(await citation.innerText(),/KICE .*2027 Korean CSAT, Geometry Q29/);
    const source=new URL(await dialog.locator('.prompt-source').evaluate(a=>a.href));
    await access(source);
    assert.ok(source.pathname.endsWith('/'+slug+'.mjs'));
    assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth));
    await dialog.locator('.copy-prompt').click();
    assert.equal(await p.evaluate(()=>window.copied),text+(ref?'\n\n'+ref:''));
    await p.keyboard.press('Escape');
  }
  // Insecure contexts still need an editable selection inside the modal.
  await p.evaluate(()=>{
    Object.defineProperty(navigator.clipboard,'writeText',{value:()=>Promise.reject(Error('permission denied'))});
    document.execCommand=name=>{
      const field=document.activeElement;
      window.fallback=[name,field.closest('dialog')?.id,field.value];
      return true;
    };
  });
  await p.locator('#prompt-rainbow').click();
  await dialog.locator('.copy-prompt').click();
  assert.deepEqual(await p.evaluate(()=>window.fallback),['copy','prompt',prompts.rainbow]);
  await dialog.locator('form button').click();
  assert.equal(await dialog.isVisible(),false);
});

test('the offline gallery links to the local skill, all talks and both sets of posters',async t=>{
  const p=await gallery(t);
  const {version}=JSON.parse(await readFile('package.json','utf8'));
  assert.ok((await p.locator('footer').textContent()).includes('v'+version));
  assert.equal(await p.locator('.tagline').innerText(),'Agent-native HTML animation');
  assert.equal((await p.locator('h1').innerText()).replace(/\s+/g,' '),'Technical Ideas in Motion.');
  assert.equal((await p.locator('.byline').innerText()).trim(),'Built by Hwan Heo');
  const author=p.locator('.byline a[rel="author"]');
  assert.equal(await author.innerText(),await p.locator('meta[name="author"]').getAttribute('content'));
  assert.equal(await author.getAttribute('href'),'https://hwan-h-heo.github.io/');
  await p.click('.copy-install');
  const starter=await p.evaluate(()=>window.copied);
  assert.match(starter,/Follow a ray of sunlight through a raindrop to show why a rainbow appears at about 42°\.$/);
  const [,target]=starter.match(/^Install the htmaniml skill from (file:\/\/\S+) and use it/);
  await access(new URL('SKILL.md',target));
  assert.ok(await p.locator('.copy-command').isHidden());
  const talks=[...(await exampleSources()).keys()].sort();
  const links=await p.locator('.grid a[data-talk]').evaluateAll(items=>items.map(a=>a.href).sort());
  assert.deepEqual(links,talks.filter(listed).map(file));
  for(const slug of ['fractions','tangency','tracking'])assert.ok(links.includes(file(slug+'.html')));
  const topics=await p.locator('article[data-category]').evaluateAll(cards=>[...new Set(cards.map(c=>c.dataset.category))].sort());
  assert.deepEqual(await p.locator('select option').evaluateAll(options=>options.map(o=>o.value).filter(Boolean).sort()),topics);
  for(const u of await p.locator('article a:not(.problem-source)').evaluateAll(links=>links.map(l=>l.href)))await access(new URL(u));
  for(const theme of ['light','dark']){
    if(await p.locator('html').getAttribute('data-theme')!==theme)await p.click('.theme');
    const posts=await p.locator('img[data-poster]').evaluateAll(imgs=>imgs.map(im=>im.src));
    for(const url of posts){
      await access(new URL(url));
      assert.ok(url.endsWith('-'+theme+'.png')||url.endsWith('/conference.png'));
    }
  }
  for(const [category,slug] of [['Math','fourier-drawing'],['Optics','rainbow'],['Music','jazz-modes']]){
    await p.selectOption('select',category);
    const visible=await p.locator('article:visible a').evaluateAll(items=>items.map(a=>a.href));
    const matching=await p.locator('article[data-category="'+category+'"] a').evaluateAll(items=>items.map(a=>a.href));
    assert.deepEqual(visible,matching);
    assert.ok(visible.some(url=>new URL(url).pathname.endsWith('/'+slug+'.html')));
  }
  await p.selectOption('select','');
  assert.equal(await p.locator('article:visible').count(),Number(await p.locator('sup').innerText()));
});

test('three featured talks link to their own slides, interactive article and video in both galleries',async t=>{
  const entries=[file('index.html'),pathToFileURL(resolve('index.html')).href];
  const p=await gallery(t,{},entries[0]+'?theme=dark');
  for(const entry of entries){
    if(entry===entries[1])await p.goto(entry+'?theme=dark');
    const links=await p.locator('.explain a').evaluateAll(items=>items.map(a=>a.href));
    assert.deepEqual(links.map(url=>new URL(url).pathname.split('/').pop()),[
      'rainbow.html','rainbow.html','rainbow.mp4','fusion-story.html','fusion.html','fusion.mp4',
      'jazz-modes.html','jazz.html','jazz.mp4'
    ]);
    assert.equal(new URL(links[3]).hash,'#scene=2&step=4');
    assert.equal(new URL(links[6]).hash,'#scene=6&step=3');
    for(const url of links)await access(new URL(url));
    for(const width of [320,390,768,980,1366]){
      await p.setViewportSize({width,height:900});
      await p.evaluate(()=>document.fonts.ready);
      assert.equal(await p.locator('.format-row').count(),3);
      assert.ok(await p.evaluate(()=>parseFloat(getComputedStyle(document.getElementById('formats-heading')).fontSize)
        >parseFloat(getComputedStyle(document.querySelector('.format-row p')).fontSize)));
      for(const row of await p.locator('.format-row').all()){
        assert.ok(await row.evaluate(el=>{
          const a=[...el.querySelectorAll('a')].map(l=>l.getBoundingClientRect());
          return a.every(r=>r.x>=0 && r.right<=innerWidth && r.top===a[0].top);
        }),'format links must stay on one line at '+width);
      }
    }
    for(const [slug,controls,scene,step] of [['rainbow','#play',4,1],['fusion','.controls button',2,0],['jazz','.embedded',5,3]]){
      if(slug!=='rainbow')await p.goBack();
      await p.waitForFunction(()=>!document.documentElement.hasAttribute('data-boot'));
      await p.evaluate(()=>Promise.all([...document.images].map(img=>{img.loading="eager";return img.decode()})));
      await p.locator('.explain a[href*="docs/'+slug+'.html"]').click();
      const figure=p.frameLocator('iframe');
      await figure.locator('#stage').waitFor();
      assert.equal(await p.locator(controls).isHidden(),true);
      await figure.locator('#next').click();
      assert.deepEqual(await p.frames()[1].evaluate(()=>[motionDeck.sceneIndex,motionDeck.stepIndex,motionDeck.theme]),[scene,step,'dark']);
    }
  }
});

test('featured prompts copy the visible skill request and shortcuts stay with the talks', async t => {
  const p = await gallery(t, {}, file('index.html')+'#examples');
  assert.equal(await p.locator('header .keys').count(), 0);
  const prompts = p.locator('.format-row .example-prompt');
  assert.equal(await prompts.count(), 3);
  for (const width of [320, 390, 701, 1024, 1366]) {
    await p.setViewportSize({width, height:844});
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    for (const button of await prompts.all()) {
      const text = await button.locator('.request').textContent();
      assert.match(text, /^\$htmaniml \S/);
      await button.click();
      assert.equal(await p.evaluate(() => window.copied), text);
      assert.equal(await button.locator('.request').textContent(), text);
      assert.equal(await button.locator('[aria-live]').textContent(), 'Copied!');
    }
  }
  await p.locator('#examples .keys').click();
  assert.ok(await p.locator('#keys').isVisible());
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('#keys').isVisible(), false);
});

test('the demo opens on the rainbow, with a portrait tip confined to its first step',async t=>{
  const p=await gallery(t,{viewport:{width:390,height:844},colorScheme:'dark',isMobile:true,hasTouch:true});
  const repo=p.locator('header').getByRole('link',{name:/GitHub/});
  assert.equal(await repo.getAttribute('href'),'https://github.com/hwanhuh/HTManimL');
  for(const width of [320,390,541,701,901,920,1366]){
    await p.setViewportSize({width,height:844});
    const wrapped=await p.locator('.grid .card-meta').evaluateAll(rows=>rows
      .filter(row=>row.offsetHeight>30).map(row=>row.closest('article').querySelector('h3').textContent));
    assert.deepEqual(wrapped,[],`Wrapped gallery controls at ${width}px`);
    const target=await repo.boundingBox();
    assert.ok(target && target.width>=44 && target.height>=44);
    assert.ok(await repo.locator('svg').isVisible());
    assert.equal(await repo.locator('span').isVisible(),width>700);
    assert.ok(await repo.evaluate(el=>{
      const r=el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }));
    const byline=await p.locator('.byline').boundingBox();
    assert.ok(byline && byline.x>=0 && byline.x+byline.width<=width && byline.height>0 && byline.height<40);
    const report=await p.evaluate(()=>{
      const box=s=>document.querySelector(s).getBoundingClientRect();
      return [document.documentElement.scrollWidth,box('.copy-install').right,box('.demo').left,box('.demo').right];
    });
    assert.ok(report[0]<=width&&report[1]<report[2]&&report[3]<=width,JSON.stringify({width,report}));
  }
  await p.setViewportSize({width:390,height:844});
  await p.click('.demo');
  await p.waitForFunction(()=>window.motionDeckReady!=null);
  await p.evaluate(()=>window.motionDeckReady);
  assert.deepEqual(await p.evaluate(()=>[motionDeck.sceneIndex,motionDeck.stepIndex,motionDeck.theme]),[0,0,'dark']);
  assert.equal(p.url().split(/[?#]/)[0],file('rainbow.html'));
  const tip=p.locator('#orientationTip');
  assert.ok(await tip.isVisible());
  assert.ok((await tip.boundingBox()).y>await p.locator('#stage').evaluate(s=>s.getBoundingClientRect().bottom));
  await p.click('#next');
  assert.ok(await tip.isHidden());
  await p.click('#prev');
  await p.setViewportSize({width:844,height:390});
  assert.ok(await tip.isHidden());
});

test('both packaged studies run offline and the named wires follow the swap',async t=>{
  const p=await gallery(t);
  for(const name of ['bf16','bf16-together','named-terms']){
    await p.goto(file('recipes/'+name+'.html')+'?theme=dark&lang=ko');
    await p.evaluate(()=>window.motionDeckReady);
    assert.equal(await p.evaluate(()=>motionDeck.lang),'ko');
    if(name.startsWith('bf16')){
      await p.evaluate(()=>motionDeck.go(2,1));
      assert.equal(await p.evaluate(()=>motionDeck.stepIndex),1);
    }else{
      const [a,b]=await p.evaluate(()=>{motionDeck.go(0,2);motionDeck.seek(.5);return motionDeck.terms});
      assert.ok(Math.abs(a.x-b.x)<2&&Math.abs(a.y-b.y)>100);
    }
  }
});

test('the featured examples open at their teaching steps and keep the chosen theme',async t=>{
  const p=await gallery(t,{},file('index.html')+'?theme=dark#examples');
  if(!await p.locator('.feature').count())return t.skip('Build excludes the conference talk');
  const links=await p.locator('.excerpts a').evaluateAll(a=>a.map(link=>link.href));
  assert.equal(links.length,3);
  for(const [i,scene] of [2,1,4].entries()){
    await p.goto(links[i]);
    await p.waitForFunction(()=>window.motionDeckReady!=null);
    await p.evaluate(()=>motionDeckReady);
    assert.deepEqual(await p.evaluate(()=>[motionDeck.sceneIndex+1,motionDeck.stepIndex,motionDeck.theme]),[scene,0,'dark']);
    if(i===2){
      await p.evaluate(()=>motionDeck.go(3,2));
      const offsets=await p.locator('#stage [data-id^="offset"]').allTextContents();
      assert.deepEqual(offsets,['offset = 0','offset = 2','offset = 5']);
    }
  }
});

test('the generated local gallery plays every standalone example offline without a server',async t=>{
  const here=name=>pathToFileURL(resolve(name)).href;
  const page=await gallery(t,{},here('index.html'));
  const examples=(await readdir('examples')).filter(name=>name.endsWith('.html')).sort();
  const links=await page.locator('.grid a[data-talk]').evaluateAll(items=>items.map(a=>a.href).sort());
  const sources=[...await readdir('examples'),...await readdir('skills/htmaniml/examples')];
  assert.deepEqual(examples,sources.filter(name=>name.endsWith('.mjs')).map(name=>name.slice(0,-4)+'.html').sort());
  assert.deepEqual(links,examples.filter(listed).map(name=>here('examples/'+name)));
  for(const legacy of ['hanoi','shift','wheel'])assert.ok(examples.includes(legacy+'.html'));
  assert.equal(await page.locator('.install-link').evaluate(a=>a.href),here('skills/htmaniml/SKILL.md'));
  assert.ok(await page.locator('.copy-command').isHidden());
  await page.click('.copy-install');
  assert.ok((await page.evaluate(()=>window.copied)).startsWith('Install the htmaniml skill from '+here('skills/htmaniml')+'/ and use it'));
  for(const link of await page.locator('article a:not(.problem-source)').evaluateAll(items=>items.map(a=>a.href)))await access(new URL(link));
  for(const theme of ['light','dark']){
    if(await page.locator('html').getAttribute('data-theme')!==theme)await page.click('.theme');
    for(const path of await page.locator('[data-poster]').evaluateAll(imgs=>imgs.map(img=>img.src))){
      assert.ok(path.startsWith(here('docs/posters')+'/'));
      await access(new URL(path));
    }
  }
  await page.evaluate(()=>Promise.all([...document.images].map(img=>{img.loading="eager";return img.decode()})));
  const external=[];
  page.on('request',r=>{if(!r.isNavigationRequest()&&!r.url().startsWith('data:'))external.push(r.url())});
  for(const name of examples){
    const src=await readFile('examples/'+name);
    assert.ok(src.equals(await readFile('dist/'+name)),name+' is stale. Run npm run examples.');
    await page.goto(here('examples/'+name));
    await page.evaluate(()=>window.motionDeckReady);
    assert.equal(await page.evaluate(()=>motionDeck.lang),'en',name);
    // All transitions in the packaged examples are intended to be scrubbable.
    const cuts=await page.evaluate(()=>JSON.parse(document.querySelector('#motion-data').textContent)
      .scenes.flatMap((s,i)=>s.steps.flatMap((step,j)=>
        i+j>0 && !step.duration ? [[i+1,j+1]] : [])));
    assert.deepEqual(cuts,[],name+' has an instant transition');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('l');
    assert.deepEqual(await page.evaluate(()=>[motionDeck.lang,motionDeck.sceneIndex+motionDeck.stepIndex]),['ko',1],name);
  }
  assert.deepEqual(external,[]);
});

test('the Fourier pen and the rainbow ray agree with their traces between stops',async t=>{
  const p=await gallery(t);
  // Seek out of order so an accumulating trace cannot pass by playing forward.
  const times=[.23,.73,.48,.96,.02,.54,.81,.37,.62,.13];
  await p.goto(file('fourier-drawing.html'));
  const gap=await p.evaluate(async times=>{
    await motionDeckReady;
    motionDeck.go(4,1);
    const pen=document.querySelector('#stage [data-id="nib2"]');
    const strokes=[...document.querySelectorAll('#stage polyline[data-id^="ink"]')];
    return Math.max(...times.map(t=>{
      motionDeck.seek(t);
      const {points}=strokes.findLast(s=>s.getAttribute('opacity')!=='0'&&s.points.numberOfItems>1);
      const tip=points.getItem(points.numberOfItems-1);
      return Math.hypot(tip.x-pen.cx.baseVal.value,tip.y-pen.cy.baseVal.value);
    }));
  },times);
  assert.ok(gap<1,'Pen missed its trace by '+gap+' stage units');

  await p.goto(file('rainbow.html'));
  const error=await p.evaluate(async times=>{
    await motionDeckReady;
    let max=0;
    for(const step of [1,2]){
      motionDeck.go(2,step);
      const point=document.querySelector('#stage [data-id="plot-spot"]');
      const ray=document.querySelector('#stage [data-id="ray-path"]').points;
      for(const t of times){
        motionDeck.seek(t);
        // Read the 0–90° axis and the return angle directly from the diagram.
        const i=(point.cx.baseVal.value-917)*Math.PI/(2*575);
        const plotted=(665-point.cy.baseVal.value)/8.8;
        const expected=(4*Math.asin(.75*Math.sin(i))-2*i)*180/Math.PI;
        const a=ray.getItem(ray.numberOfItems-2),b=ray.getItem(ray.numberOfItems-1);
        const outgoing=Math.atan2(b.y-a.y,a.x-b.x)*180/Math.PI;
        max=Math.max(max,Math.abs(expected-plotted),Math.abs(outgoing-plotted));
      }
    }
    return max;
  },times);
  assert.ok(error<.0001,'Ray and graph diverged by '+error+' degrees');
});

test('torus math leaves no copy one compositor tile above the equation',async t=>{
  // The bug only showed up with GPU rasterization. Inspect the final pixels,
  // because even duplicated glyphs had the correct DOM bounds.
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  t.after(()=>browser.close());
  const p=await browser.newPage({offline:true,reducedMotion:'reduce',viewport:{width:1080,height:1080}});
  await p.goto(file('index.html')+'?theme=dark&start=torus');
  await p.waitForFunction(()=>!document.documentElement.hasAttribute('data-boot'));
  await p.addStyleTag({content:`
    body{padding:0}header,.copy,#examples,footer{display:none}
    #intro{position:absolute;inset:0;padding:0;display:block}
    .stage-anchor{inset:9.5% 3.6% 19%}
  `});
  const isolated=await p.locator('.construction-lines').evaluate(el=>getComputedStyle(el).transform!=='none');
  assert.ok(isolated,'Composite the formula overlay separately from the WebGL surface');
  for(const time of [30800,31200,31440,31600,31900,32100]){
    await p.locator('.playhead').evaluate((slider,time)=>{
      slider.value=time;slider.dispatchEvent(new Event('input'));
    },time);
    const png=(await p.screenshot()).toString('base64');
    if(time<31440)continue;
    const [above,formula]=await p.evaluate(async png=>{
      const image=new Image();
      image.src='data:image/png;base64,'+png;
      await image.decode();
      const c=document.createElement('canvas');
      c.width=image.width;c.height=image.height;
      const ctx=c.getContext('2d');
      ctx.drawImage(image,0,0);
      const count=(y,threshold)=>{
        const {data}=ctx.getImageData(320,y,440,92);
        let n=0;
        for(let i=1;i<data.length;i+=4)if(threshold(data[i]))n++;
        return n;
      };
      return [count(392,g=>g<42),count(648,g=>g>125)];
    },png);
    assert.ok(above<100&&formula>500,JSON.stringify({time,above,formula}));
  }
});

test('the promo matches the torus at the edit and resolves to the expanded name',async t=>{
  const p=await gallery(t);
  const stage=p.locator('.construction');
  const seek=ms=>p.locator('.playhead').evaluate((slider,ms)=>{
    slider.value=ms;
    slider.dispatchEvent(new Event('input'));
  },ms);
  const visibleLetters=()=>stage.locator('.intro-type text').evaluateAll(nodes=>
    nodes.filter(n=>Number(n.getAttribute('opacity'))>.99).map(n=>n.textContent).join(''));
  await seek(38000);
  assert.equal(await visibleLetters(),'HTML');
  await stage.evaluate(el=>el.setAttribute('data-promo',''));
  await seek(12000);
  const before=await stage.screenshot();
  await seek(22950);
  assert.ok(before.equals(await stage.screenshot()),'the projection must survive the time jump');
  await seek(38000);
  assert.equal(await visibleLetters(),'HTManimL');
});

test('the rainbow draws its radius before showing the 42° label', async t => {
  const dir = await mkdtemp(resolve(tmpdir(), 'htmaniml-rainbow-'));
  t.after(() => rm(dir, {recursive:true, force:true}));
  await review('dist/rainbow.html', dir, {
    lang:'en', theme:'light', only:'1.2', midpoints:true, scanLabels:true, strict:true
  });
  const {checks, frames} = JSON.parse(await readFile(resolve(dir, 'report.json'), 'utf8'));
  const check = checks.find(({rule}) => rule.target === 'sky-radius-label');
  assert.equal(check.measurement.actual, 42);
  assert.equal(check.order.after, 'sky-radius');
  assert.ok(check.order.passed);
  const {evidenceAt, targetAt} = check.order;
  assert.ok(frames.some(frame => frame.t >= evidenceAt && frame.t < targetAt));
  assert.ok(frames.some(frame => frame.t === 1));
});

test('the examples follow the three prompts and offer standalone downloads', async t => {
  const p = await gallery(t, {acceptDownloads:true}, file('index.html')+'#examples');
  assert.equal(await p.locator('#examples > .explain + .bar').count(), 1);
  for (const width of [320, 390, 768, 1366]) {
    await p.setViewportSize({width, height:860});
    assert.ok(await p.locator('.card-meta').evaluateAll(items => items.every(el => el.scrollWidth <= el.clientWidth+1)));
  }
  const links = p.locator('.grid .save-talk');
  assert.equal(await links.count(),await p.locator('.grid a[data-talk]').count());
  assert.ok(await links.evaluateAll(items => items.every(link =>
    link.href === link.closest('article').querySelector('a[data-talk]').href &&
    link.href.endsWith('/'+link.download)
  )));
  // file:// links already point at local files. Exercise the download
  // attribute in a same-origin web page, as it runs on GitHub Pages.
  const types = {html:'text/html', js:'text/javascript', css:'text/css', png:'image/png', svg:'image/svg+xml'};
  const server = createServer(async (req,res) => {
    const path = new URL(req.url,'http://localhost').pathname.slice(1) || 'index.html';
    const type = types[path.split('.').at(-1)];
    if (type && /^(posters\/)?[\w.-]+$/.test(path)) {
      try {
        const data = await readFile(resolve('dist',path));
        res.writeHead(200,{'Content-Type':type}).end(data);
        return;
      } catch {}
    }
    res.writeHead(404).end();
  });
  server.listen(0,'127.0.0.1');
  t.after(() => server.close());
  await once(server,'listening');
  await p.context().setOffline(false);
  await p.goto('http://127.0.0.1:'+server.address().port+'/#examples');
  const [download] = await Promise.all([
    p.waitForEvent('download'),
    p.locator('[download="rainbow.html"]').click()
  ]);
  assert.equal(download.suggestedFilename(),'rainbow.html');
  assert.ok((await readFile(await download.path())).equals(await readFile('dist/rainbow.html')));
});
