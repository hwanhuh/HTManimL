// Render the gallery's own WebGL and MathJax layers on a wider README canvas.
// Run after npm run gallery. Set FFMPEG if the binary is outside PATH.
import {chromium} from 'playwright';
import {execFileSync} from 'node:child_process';
import {mkdtemp, rm, mkdir, copyFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve, join} from 'node:path';
import {pathToFileURL, fileURLToPath} from 'node:url';

process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const dir=await mkdtemp(join(tmpdir(),'htmaniml-hero-'));
const ffmpeg=process.env.FFMPEG||'ffmpeg';
const fps=16;
const width=1152,height=412;
// Begin on the jellyfish so a reader who disables GIFs still sees the subject.
// Give the equations a hold, and let the end flow back through the logo.
const beats=[[0,6020],[1950,9410],[3850,12460],[4750,15050],[5860,19400],
  [7130,23050],[8050,24700],[9600,28000],[10950,31450],[11750,32100],
  [12930,34850],[14300,38000],[15450,40200],[17750,44020]];
function sample(ms){
  const i=beats.findIndex(([end])=>end>ms);
  const [a,from]=beats[i-1], [b,to]=beats[i];
  return Math.round(from+(ms-a)/(b-a)*(to-from))%38000;
}

const browser=await chromium.launch({args:['--use-angle=swiftshader','--disable-gpu-compositing']});
try{
  const errors=[];
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',offline:true});
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(pathToFileURL(resolve('dist/index.html')).href+'?theme=dark&start=splats');
  await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-boot'));
  await page.addStyleTag({content:`
    body{padding:0}
    header{position:absolute;left:63px;top:51px;height:auto;border:none}
    .brand{font-size:28px;gap:12px}.brand img{width:37px;height:37px}
    nav,.install,footer,#examples,figcaption,.scene-caption,.pitch,.byline{display:none}
    #intro{position:absolute;inset:0;display:block;min-height:0;padding:0}
    .copy{position:absolute;left:64px;top:134px}
    h1{font-size:73px;line-height:1.04;letter-spacing:-.059em}
    .tagline{position:absolute;top:190px;font-size:21px;font-weight:580;margin:0}
    figure{position:absolute;inset:0 8px 0 585px}
    .stage-anchor{inset:4px 0}
  `});
  await page.evaluate(async()=>{
    await document.fonts.ready;
    await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
  });
  await mkdir('docs',{recursive:true});
  for(let i=0; i<beats.at(-1)[0]*fps/1000; i++){
    await page.evaluate(t=>{
      const slider=document.querySelector('.playhead');
      slider.value=t;
      slider.dispatchEvent(new Event('input'));
    }, sample(i*1000/fps));
    await page.screenshot({path:join(dir, String(i).padStart(4,'0')+'.png')});
    if(i%60===0)console.log('Captured frame',i);
  }
  if(errors.length)throw Error(errors.join('\n'));
  await copyFile(join(dir,'0000.png'),'docs/hero.png');
  // The stable palette preserves the fine points and keeps the text still.
  const input=['-hide_banner','-loglevel','error','-y','-framerate',String(fps),'-i',join(dir,'%04d.png')];
  const palette=join(dir,'palette.png');
  const resample='fps=14,scale=896:-1:flags=lanczos';
  execFileSync(ffmpeg,[...input,'-vf',resample+',palettegen=max_colors=192','-frames:v','1',palette]);
  execFileSync(ffmpeg,[...input,'-i',palette,'-lavfi',
    '[0:v]'+resample+'[base];[base][1:v]paletteuse=dither=none:diff_mode=rectangle','-loop','0','docs/hero.gif']);
}finally{
  await browser.close();
  await rm(dir,{recursive:true,force:true});
}
