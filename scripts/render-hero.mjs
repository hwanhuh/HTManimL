// Square social cut of the actual gallery, including a real pointer drag.
// Render the same built gallery used by the README and Pages.
import { existsSync } from 'node:fs';
import {writeMovie} from '../skills/htmaniml/scripts/lib/movie.mjs';

const args=process.argv.slice(2);
const promo=args[0]==='--promo';
if(promo)args.shift();
const [output=promo?'promo.mp4':'hero.mp4',rate='60']=args;
const duration=promo?30000:39600;
const fps=Number(rate),frames=Math.round(duration/1000*fps);
if(![24,30,60].includes(fps))throw Error('Use 24, 30 or 60 fps.');
// Film time -> gallery time, in milliseconds. The short cut spends nearly
// real time on the orbit and the proof. Both 12.5s poses share one camera.
const shots=[
  [0,0],[2420,2190],                       // Let the name resolve.
  [5450,5200],[9670,9160],                 // Dissolve, then orbit by hand.
  [12500,12000],[12500,22950],             // Match cut on the complete torus.
  [14050,24400],[15600,25800],             // Read the two circumferences.
  [19100,29400],[21200,31500],[22600,32140], // Unroll, multiply, hold.
  [25800,35600],[28000,38000],[30000,38000]  // Reform the ring and sign off.
];
function promoTime(ms){
  const i=shots.findIndex(([end])=>end>ms);
  if(i<0)return shots.at(-1)[1];
  const [a,start]=shots[i-1],[b,end]=shots[i];
  return start+(end-start)*(ms-a)/(b-a);
}

const plan={frames,captures:frames,*samples(){
  for(let i=0;i<frames;i++)yield {time:i*1000/fps};
}};

const gallery = new URL('../dist/index.html', import.meta.url);
if (!existsSync(gallery)) {
  await import('./build.mjs');
  await import('./gallery.mjs');
}
gallery.search = '?theme=dark&start=splats';

await writeMovie(output,{width:1080,height:1080,fps,crf:15,webgl:true},plan,async page=>{
  await page.goto(gallery.href);
  await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-boot'));
  await page.addStyleTag({content:`
    html,body{height:100%;overflow:hidden;background:#0e1014}
    body{padding:0;background:radial-gradient(ellipse at 50% 43%,#101920,#0c1015 72%)}
    nav,.copy,#examples,footer{display:none}
    header{position:absolute;inset:43px 54px auto;justify-content:space-between;height:auto;z-index:2;border:none;font-size:24px;color:#b2c1cb}
    .brand{font-size:36px;color:var(--ink);letter-spacing:-.045em;gap:12px}.brand img{width:41px;height:41px}
    #intro{position:absolute;inset:0;padding:0;display:block}
    .stage-anchor{inset:9.5% 3.6% 19%}
    .scene-caption{inset:auto 3% 11%;font-size:43.2px}
    figcaption{bottom:2.9%;left:5%;right:5%;gap:26px}
    .playhead{max-width:none;height:44px}
    .chapters button{font-size:21.6px;padding:.35em .78em;line-height:1.45;font-weight:690}
    .spin{width:56px;height:56px}.spin svg{width:53%;height:53%}
    .signoff{position:absolute;top:58%;left:0;right:0;text-align:center;color:#b2c1cb;font-size:40px;font-weight:580;letter-spacing:-.034em}
    #pointer{width:30px;height:30px;position:fixed;left:0;top:0;border-radius:50%;pointer-events:none;background:#f6fcffbb;border:2px solid #fff8;box-shadow:0 0 0 9px #a6f8e93d,0 4px 12px #08141880;z-index:9}
  `});
  await page.evaluate(async promo=>{
    if(promo){
      document.querySelector('.construction').setAttribute('data-promo','');
      const signoff=document.createElement('div');
      signoff.className='signoff';
      const native=document.createElement('em');
      native.textContent='Agent-native';
      signoff.append(native,' HTML animation');
      document.body.append(signoff);
    }
    document.querySelector('header').append('Built by '+document.querySelector('meta[name=author]').content);
    const cursor=document.createElement('div');
    cursor.id='pointer';
    document.body.append(cursor);
    await document.fonts.ready;
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
  },promo);
  const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>clamp(x)**2*(3-2*clamp(x));
  let dragging=false;
  return async({time:t})=>{
    const drag=promo?5800+(t-5710)*.92:t;
    const on=drag>=5770&&drag<8870;
    const position=ease((drag-5800)/1300)-ease((drag-7290)/1540);
    const x=534+(promo?66:116)*position,y=515-(promo?39:57)*position;
    const alpha=ease((drag-5200)/490)*(1-ease((drag-8970)/480));
    const stamp=promo?promoTime(t):t<5800?t:t<8900?5800:t<11900?5800+(t-8900)*1.5:t-1600;
    const signoff=promo?ease((t-27700)/700):0;
    if(on&&!dragging){await page.mouse.move(534,515);await page.mouse.down()}
    if(!on&&dragging){await page.mouse.move(534,515);await page.mouse.up()}
    dragging=on;
    if(on)await page.mouse.move(x,y);
    await page.evaluate(({stamp,x,y,alpha,on,signoff,progress})=>{
      const control=document.querySelector('.playhead');
      control.value=stamp;
      control.dispatchEvent(new Event('input'));
      if(progress!=null){
        // The thumb and the progress fill both follow film time across the edit.
        control.value=progress*Number(control.max);
        control.style.setProperty('--played',progress*100+'%');
        // Dim the loose particles behind the type once the glyphs settle.
        if(signoff>0)document.querySelector('.splat-field').style.opacity=1-.82*signoff;
        const line=document.querySelector('.signoff');
        line.style.opacity=signoff;
        line.style.transform='translateY('+(1-signoff)*12+'px)';
      }
      const opacity=Math.max(0,Math.min(1,(stamp-3420)/1120,(36700-stamp)/930));
      for(const el of document.querySelectorAll('header,figcaption'))el.style.opacity=opacity;
      const caption=progress==null?opacity:Math.min(opacity,Math.max(0,(32600-stamp)/600));
      document.querySelector('.scene-caption').style.opacity=caption;
      const cursor=document.querySelector('#pointer');
      cursor.style.opacity=alpha;
      cursor.style.transform='translate('+(x-15)+'px,'+(y-15)+'px) scale('+(on?.81:1)+')';
      document.querySelector('.spin').toggleAttribute('data-paused',on);
    },{stamp,x,y,alpha,on,signoff,progress:promo?t/duration:null});
  };
});
