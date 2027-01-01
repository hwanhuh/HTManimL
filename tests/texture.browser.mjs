import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {normalize,readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {mesh3d,view3d,texture3d,vectors3d,points3d} from '../skills/htmaniml/scripts/lib/space.mjs';

const quad={positions:[-1,-1,0,1,-1,0,1,1,0,-1,1,0],faces:[[0,1,2,3]],uv:[0,0,1,0,1,1,0,1]};
function windowDeck(){
  const texture=texture3d(2,2,(u,v,i,j)=>['#ff0000','#00ff00','#0000ff',[0,0,0,0]][2*j+i]);
  const pose=(uvClip,plain=false)=>({nodes:[view3d('panel',600,250,400,400,{
    camera:{yaw:0,pitch:0,distance:2,fov:90},
    objects:[mesh3d('front',quad,plain?{color:'#ff0000',uvClip}:{texture,uvClip}),
      mesh3d('back',quad,{position:[0,0,-.5],scale:2,color:'#ffff00'})]
  })]});
  return normalize({title:'Window',ease:'linear',scenes:[{title:'Cutout',steps:[
    pose([0,0,1,1]),pose([.4,.32,.66,.89]),pose(undefined,true),pose([.4,0,1,1],true)
  ]}]});
}

function mixedDeck(){
  // The shaft projects from x=80 to 280. Its depth crosses the sheet at
  // x=180. The sheet starts at x=120 after clipping. A point covers x=220.
  const glyphs=[
    vectors3d('arrow',[[-1.8,0,-1],[0,.2,0]],[[.6,0,.5],[0,.2,0]],{width:8,color:'#00ff00'}),
    points3d('dots',[[.1,0,1],[.6,.75,-1]],{size:10,color:'#0000ff'})
  ];
  const texture=texture3d(1,1,()=>'#ff0000');
  const steps=[false,true].map(first=>{
    const sheet=mesh3d('sheet',quad,{uvClip:[.1,0,.95,1],...(first?{texture}:{color:'#ff0000'})});
    return {nodes:[view3d('panel',600,250,400,400,{camera:{yaw:0,pitch:0,distance:2,fov:90},
      objects:first?[sheet,...glyphs]:[...glyphs,sheet]})]};
  });
  return normalize({title:'Mixed',scenes:[{title:'Depth',steps}]});
}

test('UV registration, depth, clipping and reverse playback',async t=>{
  const folder=await mkdtemp(join(tmpdir(),'texture-')),file=join(folder,'study.html');
  const recipe=await readDeck('skills/htmaniml/references/recipes/texture.mjs');
  await writeFile(file,await bundle(recipe));
  t.after(()=>rm(folder,{recursive:true,force:true}));
  const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader']});
  t.after(()=>browser.close());
  for(const mode of ['webgl2','canvas2d'])await t.test(mode,async t=>{
    const page=await browser.newPage({offline:true,reducedMotion:'reduce',viewport:{width:1366,height:800}});
    t.after(()=>page.close());
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    if(mode==='canvas2d')await page.addInitScript(()=>{
      const original=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        return type==='webgl2'?null:original.call(this,type,...args);
      };
    });
    await page.goto(pathToFileURL(file).href+'#scene=1&step=2&at=.37');
    const measured=await page.evaluate(async()=>{
      await window.motionDeckReady;
      const stage=document.getElementById('stage').getBoundingClientRect();
      const canvases=[...document.querySelectorAll('#stage canvas')];
      const pixels=()=>canvases.map(c=>c.toDataURL());
      const direct=pixels(),at=motionDeck.progress;
      let max=0,wrong=0,count=0;
      const local=[[-.375,-.375],[.125,.375],[.375,-.125]];
      for(let i=0;i<=24;i++){
        const t=i/24;
        motionDeck.seek(t);
        for(const [k,c] of canvases.entries())for(const [j,[x,y]] of local.entries()){
          const pin=document.querySelector('[data-id="pin'+k+'-'+j+'"]').getBoundingClientRect();
          const u=pin.x+pin.width/2,v=pin.y+pin.height/2;
          const X=x+(k===1?0:.4*t*Math.sin(Math.PI*y)),Y=y+(k===0?0:.45*t*X);
          const scale=246/(3.92*Math.tan(Math.PI/8));
          max=Math.max(max,Math.hypot((u-stage.x)*1600/stage.width-(286+514*k+scale*X),
            (v-stage.y)*900/stage.height-(468-scale*Y)));
          // The SVG pin and independently rendered colored texel must agree.
          const box=c.getBoundingClientRect();
          const [r,g,b,a]=c.getContext('2d').getImageData((u-box.x)*c.width/box.width,(v-box.y)*c.height/box.height,1,1).data;
          if(!a||!(j===0?r>1.7*g&&r>1.7*b:j===1?r>g&&g>1.7*b:b>1.4*r&&b>1.4*g))wrong++;
          count++;
        }
      }
      motionDeck.go(0,2);motionDeck.seek(.63);
      const cropped=pixels();
      motionDeck.seek(1);
      // Probe the folded, cropped patch from the actual tilt. The UV
      // window spans [-.56,.56] in the original sheet's coordinates.
      let leaks=0,holes=0;
      const yaw=26*Math.PI/180,pitch=15*Math.PI/180;
      for(const [k,c] of canvases.entries()){
        const {width:w,height:h}=c,rgba=c.getContext('2d').getImageData(0,0,w,h).data;
        const inside=(x,y)=>{
          const z=-.36*Math.cos(Math.PI*y);
          if(k!==1)x+=.4*Math.sin(Math.PI*y);
          if(k!==0)y+=.45*x;
          const q=Math.sin(yaw)*x+Math.cos(yaw)*z;
          const f=h/2/Math.tan(Math.PI/8)/(3.1-(Math.sin(pitch)*y+Math.cos(pitch)*q));
          const i=Math.floor(w/2+f*(Math.cos(yaw)*x-Math.sin(yaw)*z));
          const j=Math.floor(h/2-f*(Math.cos(pitch)*y-Math.sin(pitch)*q));
          return rgba[4*(i+w*j)+3]>200;
        };
        for(let i=-12;i<=12;i++)for(let j=-12;j<=12;j++){
          const edge=Math.max(Math.abs(i),Math.abs(j));
          if(edge===11)continue;
          if(inside(i*.05,j*.05)){if(edge===12)leaks++}
          else if(edge<11)holes++;
        }
      }
      motionDeck.seek(.63);
      const reverse=cropped.every((png,k)=>png===canvases[k].toDataURL());
      motionDeck.go(0,1);motionDeck.seek(.37);
      return {at,max,wrong,count,leaks,holes,reverse,direct:direct.every((png,k)=>png===canvases[k].toDataURL()),
        modes:canvases.map(c=>c.dataset.renderer)};
    });
    t.diagnostic('25 times × 9 pins, maximum error '+measured.max+' stage units');
    assert.equal(measured.at,.37);
    assert.equal(measured.count,225);
    assert.ok(measured.max<=1);
    assert.equal(measured.wrong,0);
    assert.equal(measured.leaks,0);assert.equal(measured.holes,0);
    assert.deepEqual(measured.modes,[mode,mode,mode]);
    assert.ok(measured.reverse&&measured.direct);
    await page.setContent(await bundle(windowDeck()));
    const result=await page.evaluate(async()=>{
      await window.motionDeckReady;
      motionDeck.go(0,1);
      let errors=0,tested=0;
      const c=document.querySelector('#stage canvas'),ctx=c.getContext('2d');
      for(const t of [0,.25,.5,.75,1,.5,0]){
        motionDeck.seek(t);
        const {width:w,height:h}=c,p=ctx.getImageData(0,0,w,h).data;
        for(let y=h/4;y<3*h/4;y++)for(let x=w/4;x<3*w/4;x++){
          const u=(x+.5)*2/w-.5,v=1.5-(y+.5)*2/h;
          const x0=.4*t,y0=.32*t,x1=1-.34*t,y1=1-.11*t;
          if(Math.min(Math.abs(u-x0),Math.abs(v-y0),Math.abs(u-x1),Math.abs(v-y1))<1e-5)continue;
          const back=u<x0||v<y0||u>=x1||v>=y1||u>.5&&v>.5;
          const expected=back?3:v>.5?4:u>.5?2:1;
          const k=4*(y*w+x),actual=(p[k]>100?1:0)+(p[k+1]>100?2:0)+(p[k+2]>100?4:0);
          if(actual!==expected||p[k+3]<250)errors++;
          tested++;
        }
      }
      motionDeck.go(0,3);motionDeck.seek(.25);
      // At a quarter of the way into a new clip, the left tenth is gone.
      const left=ctx.getImageData(.265*c.width,.5*c.height,1,1).data;
      return {tested,errors,backend:c.dataset.renderer,revealed:left[0]>100&&left[1]>100};
    });
    assert.equal(result.backend,mode);
    assert.ok(result.tested>=270000);
    assert.equal(result.errors,0);
    assert.equal(result.revealed,true);
    await page.setContent(await bundle(mixedDeck()));
    const samples=await page.evaluate(async()=>{
      await window.motionDeckReady;
      return [0,1,0].map(step=>{
        motionDeck.go(0,step);
        const c=document.querySelector('#stage canvas'),ctx=c.getContext('2d'),scale=c.width/400;
        const color=(x,y)=>{
          const [r,g,b,a]=ctx.getImageData(Math.floor(x*scale),Math.floor(y*scale),1,1).data;
          return a<200?'empty':r>100?'red':g>100?'green':b>100?'blue':'unknown';
        };
        return [c.dataset.renderer,color(110,200),color(160,200),color(192,200),color(220,200),
          color(240,150),color(260,208),color(230,208),color(284,200)];
      });
    });
    for(const row of samples)assert.deepEqual(row,[mode,'green','red','green','blue','red','green','red','red']);
    assert.deepEqual(errors,[]);
  });
});
