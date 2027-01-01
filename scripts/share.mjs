// Only run on the staged Pages tree, after checking the pristine offline files.
// All metadata is static. Crawlers never need to execute the presentation.
import {studies} from './studies.mjs';
import {chromium} from 'playwright';
import {mkdir, readFile, readdir, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';

const repo=process.env.GITHUB_REPOSITORY;
if(!/^[a-z0-9-]+\/[a-z0-9_.-]+$/i.test(repo))throw Error('Set GITHUB_REPOSITORY to owner/repository');
const [owner,project]=repo.split('/');
const origin='https://'+owner.toLowerCase()+'.github.io/';
const base=project.toLowerCase()===owner.toLowerCase()+'.github.io'?origin:origin+project+'/';
const site=resolve(process.argv[2]||'dist');
process.chdir(site);
const local=path=>pathToFileURL(resolve(path)).href;
async function renderCards(){
  await mkdir('share',{recursive:true});
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--disable-gpu-compositing']});
  try{
    const page=await browser.newPage({viewport:{width:1200,height:630},offline:true,reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(local('index.html')+'?theme=dark&start=splats');
    await page.waitForSelector('.playhead[aria-valuetext]',{state:'attached'});
    // The default layout keeps both the name and the subject in the centre
    // square. X uses the whole 2:1 frame. Both sample the real gallery scene.
    await page.addStyleTag({content:`
      html,body{overflow:hidden;margin:0;max-width:none;padding:0}
      nav,.install,footer,#examples,figcaption,.scene-caption,.pitch,.byline,h1,.brand img{display:none}
      header{position:absolute;inset:388px 0 auto;justify-content:center;height:auto;border:none;z-index:1}
      .brand{font-size:105px;letter-spacing:-.06em}
      #intro{position:absolute;inset:0;display:block;min-height:0;padding:0}
      .copy{position:absolute;inset:520px 0 auto;z-index:1;text-align:center}
      .tagline{font-size:37px;line-height:1.2;font-weight:550;letter-spacing:-.034em;margin:0;color:#dfe6ee}
      .tagline span{color:inherit;font-weight:inherit}
      figure{position:absolute;inset:-55px -55px 139px;transform:rotate(37deg);
        mask-image:linear-gradient(145deg,#000 50%,#0000 68%)}
      .stage-anchor{inset:0}
      @media(min-aspect-ratio:2/1){
        header{inset:209px auto auto 74px}
        .brand{font-size:102px;gap:15px;letter-spacing:-.055em}
        .brand img{display:block;height:1em;width:1em}
        .copy{inset:356px auto auto 80px}
        .tagline{font-size:41px}
        figure{inset:-16px -54px -51px 541px;transform:none;mask-image:none}
      }
    `});
    for(const [width,height,suffix] of [[1200,630,''],[1280,640,'-wide']]){
      await page.setViewportSize({width,height});
      await page.evaluate(async()=>{
        await document.fonts.ready;
        const frame=()=>new Promise(ok=>requestAnimationFrame(ok));
        await frame();await frame();
        const slider=document.querySelector('.playhead');
        slider.value=6020;
        slider.dispatchEvent(new Event('input'));
        await frame();await frame();
      });
      const png=await page.screenshot({path:'share/htmaniml'+suffix+'.png'});
      if(png.length<100000||png.length>=1000000)throw Error('Unexpected jellyfish card size '+png.length);
    }
    // The stacked mark stays legible even when a client only has space for an icon.
    const icon=await browser.newPage({viewport:{width:180,height:180},offline:true});
    await icon.setContent('<style>body{margin:0}</style>'+await readFile('mark.svg','utf8'));
    await icon.addStyleTag({content:'svg{background:#0e1014;box-sizing:border-box;padding:25px;width:180px;height:180px}'});
    await icon.screenshot({path:'apple-touch-icon.png'});
    await page.setViewportSize({width:1200,height:675});
    for(const [name,[,scene,step,at=1]] of Object.entries(studies)){
      await page.goto(local('recipes/'+name+'.html')+'?theme=dark&lang=en');
      await page.evaluate(async ([scene,step,at])=>{
        await window.motionDeckReady;
        await document.fonts.ready;
        motionDeck.go(scene,step,at);
        if(motionDeck.sceneIndex!==scene||motionDeck.stepIndex!==step||Math.abs(motionDeck.progress-at)>.001)
          throw Error('Missing study frame in '+location.pathname);
        const stage=document.querySelector('#stage');
        document.body.replaceChildren(stage);
        stage.style.cssText='position:fixed;inset:0;width:1600px;height:900px;transform-origin:0 0;transform:scale(.75);background:var(--ui-bg)';
      },[scene,step,at]);
      await page.screenshot({path:'share/'+name+'.png'});
    }
    if(errors.length)throw Error(errors.join('\n'));
  }finally{await browser.close()}
}

const descriptions={
  'jazz-modes':'Listen to the upper voices of a ii–V–I and follow A♭ across chords on a three-octave keyboard.',
  'wave-field':'Orbit a surface made of 50,000 points. Watch 2,000 arrows tilt as the slope of each wave changes.',
  'gaussian-splatting':'Orbit a jellyfish made of Gaussian splats and see how projected ellipses blend into an image.',
  'fourier-drawing':'Draw a hummingbird with rotating vectors. Why can a better drawing leave the tip of its tail farther off?',
  rainbow:'Follow a ray through a raindrop and see why so much light returns near 42°.',
  'quad-remesh':'Follow a cross over a curved surface, resolve a broken loop and trace the edges of a quad.',
  'flow-matching':'A training pair moves from 2 to 1. Why does sampling from 2 take us to 3?',
  'fusion-story':'Follow one activation through three GPU kernels and see which memory transfers disappear when they fuse.',
  'bf16-triton':'Pack eight BF16 values, then follow the escape codes through a parallel Triton decoder.',
  'flash-attention':'Follow one row through two tiles. See what happens to the earlier weights when the maximum changes.',
  gwn:'Move a point through the missing face of a cube. When does the inside test become ambiguous?',
  fractions:'Watch two numerators come together while the common denominator stays in place.',
  tracking:'Two cameras follow a ball until it stops. The crosshairs reveal which camera drifts.',
  tangency:'Move a point along a semicircle to see why the tangent meets the radius at a right angle.',
  descent:'Orbit a narrow bowl and compare two step sizes to see how a zigzag can converge.',
  morph:'Watch two meshes change shape, then see what breaks when a sphere grows a hole.',
  conics:'Follow one diagram from the focus of a parabola to the perimeter of a triangle.',
  dolly:'Hold a ring steady in the frame and watch the doorway behind it move as the camera pulls back.',
  spatial:'Unfold occupied voxels into tokens and see why two grids at the same resolution can have very different attention costs.',
  'kernel-fusion':'Follow one value through RMS normalization and count the bytes a fused kernel still has to read.',
  wheel:'Compare a spinning wheel with the frames a camera records to see why motion can appear to reverse.',
  shift:'Add the same number to both logits and watch what happens to the softmax probabilities.',
  hanoi:'Move two disks between three pegs and find the shortest legal solution.'
};

const escape=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
async function cardImage(path){
  const png=await readFile(path);
  const hash=createHash('sha256').update(png).digest('hex').slice(0,12);
  return {url:base+path+'?v='+hash,width:png.readUInt32BE(16),height:png.readUInt32BE(20)};
}
async function publish(file,description,art,{wide=art,alt,type='website'}={}){
  const html=await readFile(file,'utf8');
  const home=file==='index.html';
  const url=home?base:base+file;
  const label=html.match(/<title>([^<]+)<\/title>/)[1].replaceAll('&amp;','&');
  const title=home?'HTManimL — Agent-native HTML animation':label.includes('HTManimL')?label:label+' · HTManimL';
  const image=await cardImage(art);
  const twitter=wide===art?image:await cardImage(wide);
  const text=alt||label+' — interactive animation in HTManimL';
  const fields={
    'og:site_name':'HTManimL','og:type':type,'og:url':url,'og:title':title,'og:description':description,
    'og:image':image.url,'og:image:type':'image/png','og:image:width':image.width,'og:image:height':image.height,'og:image:alt':text,
    'twitter:card':'summary_large_image','twitter:title':title,'twitter:description':description,'twitter:image':twitter.url,'twitter:image:alt':text
  };
  const tags=[
    '<link rel="canonical" href="'+escape(url)+'">',
    '<link rel="apple-touch-icon" sizes="180x180" href="'+base+'apple-touch-icon.png">',
    ...Object.entries(fields).map(([key,value])=>'<meta '+(key.startsWith('og:')?'property':'name')+'="'+key+'" content="'+escape(String(value))+'">')
  ];
  if(!html.includes('name="description"'))tags.push('<meta name="description" content="'+escape(description)+'">');
  const charset='<meta charset="utf-8">';
  if(!html.includes(charset)||html.includes('property="og:'))throw Error('Expected a fresh Pages build for '+file);
  await writeFile(file,html.replace(charset,()=>charset+'\n'+tags.join('\n')+'\n'));
}

await renderCards();
await publish('index.html','Give your agent a technical idea. Get editable HTML slides with animated equations, diagrams and interactive 3D scenes.',
  'share/htmaniml.png',{wide:'share/htmaniml-wide.png',alt:'HTManimL — Agent-native HTML animation. A blue jellyfish drawn with thousands of glowing Gaussian splats.'});
for(const file of await readdir('.')){
  if(!file.endsWith('.html')||file==='index.html')continue;
  const name=file.slice(0,-5);
  if(!descriptions[name])throw Error('Missing share description for '+file);
  await publish(file,descriptions[name],'posters/'+name+'-dark.png');
}
await publish('docs/rainbow.html','Rotate one sight line around the antisolar axis. See why a rainbow is a circle and why we usually see only an arc.',
  'posters/rainbow-dark.png',{type:'article'});
await publish('docs/fusion.html','Trace four GPU memory transfers before and after kernel fusion in an interactive example.',
  'posters/fusion-story-dark.png',{type:'article'});
await publish('docs/jazz.html','Hear A♭ on its own, then hear it against two different jazz chords before it resolves to G.',
  'posters/jazz-modes-dark.png',{type:'article'});
for(const [name,[description]] of Object.entries(studies)){
  await publish('recipes/'+name+'.html',description,'share/'+name+'.png');
}
if((await readdir('.')).includes('showcase')){
  await publish('showcase/faster-inference-fewer-bytes.html',
    'Can the same model run faster and use less GPU memory? Hwan Heo’s first-prize talk at the 2026 NC AI Dev Conference.',
    'posters/conference.png',{alt:'Faster Inference, Fewer Bytes — Hwan Heo, 2026 NC AI Dev Conference.'});
}
