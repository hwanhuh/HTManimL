import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {circle} from '../skills/htmaniml/scripts/lib/shapes.mjs';
import {mesh3d,sphere3d,view3d} from '../skills/htmaniml/scripts/lib/space.mjs';

const local={object:'sheet',local:[.5,0,0]},face={object:'sheet',triangle:1,weights:[.2,.3,.5]};
const pin=(id,point)=>circle(id,0,0,5,{pin:{view:'v',point}});
const panel=(camera,object)=>view3d('v',200,160,1200,600,{interactive:true,
  camera:{yaw:0,pitch:0,fov:60,distance:6,...camera},objects:[object]});
const motion=(id,extra=[])=>({duration:2000,ease:'linear',timeline:{tracks:[
  {target:'v',channel:'objects',objects:[id],to:1000},...extra
]}});
const ball=(track,i)=>[panel(track?{track:'ball',...(i&&{
  yaw:80,pitch:35,roll:10,fov:48,distance:5,keyframes:[{at:.4,yaw:28,pitch:-11,fov:53}]
})}:{target:'ball'},sphere3d('ball',[4*i-2,0,0],.2)),pin('center','ball')];
const sheet=(track,i)=>[panel({track},mesh3d('sheet',{
  positions:[-1,-1,0,1,-1,0,1,1,0,-1,1,i*2],indices:[0,1,2,0,2,3]
},{morph:true,position:[i,0,0],rotation:[0,0,90*i],scale:[1+i,1,1]})),
pin('local',local),pin('face',face)];
const scene=(title,pose,options)=>({title,bare:true,steps:[
  {nodes:pose(0)},{nodes:pose(1),...options}
]});
const deck=normalize({title:'Tracking',scenes:[
  scene('Pose target',i=>ball(false,i),motion('ball')),
  scene('Live aim',i=>ball(true,i),motion('ball',[{target:'v',channel:'camera',from:200,to:1800}])),
  ...[local,face].map((track,k)=>scene('Sheet '+k,i=>sheet(track,i),
    motion('sheet',[{target:'v',channel:'morph',to:1600}])))
]});
const close=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,a+' != '+b);

test('independent pose, orbit, lens and deformation clocks share the current 3D point',async t=>{
  const wk=process.env.MOTION_WEBKIT_PATH;
  const browser=wk?await webkit.launch({executablePath:wk}):
    await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader']});
  t.after(()=>browser.close());
  for(const mode of wk?['webkit']:['webgl2','canvas2d'])await t.test(mode,async()=>{
    const page=await browser.newPage({viewport:{width:1200,height:800}});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    if(mode==='canvas2d')await page.evaluate(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        return type==='webgl2'?null:get.call(this,type,...args);
      };
    });
    await page.setContent(await bundle(deck));
    const {drift,tracked,sheets}=await page.evaluate(async()=>{
      await window.motionDeckReady;
      const el=id=>document.querySelector('[data-id="'+id+'"]');
      const pos=id=>['cx','cy'].map(k=>+el(id).getAttribute(k));
      const view=()=>el('v')._current;
      const sample=(i,read,times)=>{
        motionDeck.go(i,1);
        const end=read(1);
        const values=times.map(t=>{motionDeck.seek(t);return read(t)});
        return [end,...values];
      };
      const drift=sample(0,t=>[t,view().camera.target[0],pos('center')[0]-800],[0,.25,.5,.75,1,.5]);
      const tracked=sample(1,t=>{
        const {camera}=view(),canvas=el('v').querySelector('canvas');
        const {width:w,height:h}=canvas;
        // Verify the actual opaque ball in addition to the two projection APIs.
        const row=canvas.getContext('2d').getImageData(0,h/2,w,1).data;
        const occupied=[];
        for(let x=0;x<w;x++)if(row[4*x+3]>200)occupied.push(x);
        const mid=(occupied[0]+occupied.at(-1)+1)*600/w;
        return {t,camera,pin:pos('center'),object:el('v')._project('ball'),mid,mode:canvas.dataset.renderer};
      },[0,.07,.31,.42,.5,.73,.97,1,.31]);
      const sheets=[2,3].map(i=>sample(i,t=>({t,aim:view().camera.target,
        local:pos('local'),face:pos('face')}),[0,.2,.4,.71,.85,1,.4]));
      return {drift,tracked,sheets};
    });
    for(const [at,aim,dx] of drift){
      close(aim,4*at-2);
      close(dx,200*Math.sqrt(3)*Math.min(at,1-at));
    }
    for(const {t:at,camera,pin,object,mid,mode:actual} of tracked){
      if(!wk)assert.equal(actual,mode);
      close(camera.target[0],Math.min(2,8*at-2));
      if(at===.42){close(camera.yaw,28);close(camera.fov,53)}
      for(const [x,y] of [pin,object])assert.ok(Math.hypot(x-800,y-460)<.5);
      close(mid,600,.5);
    }
    for(const [i,rows] of sheets.entries())for(const {t:at,aim,...points} of rows){
      const s=Math.min(1,2*at),phase=Math.min(1,at/.8);
      const c=Math.cos(Math.PI*s/2),d=Math.sin(Math.PI*s/2);
      const world={local:[s+.5*(1+s)*c,.5*(1+s)*d,0],
        face:[s-.4*(1+s)*c-.6*d,-.4*(1+s)*d+.6*c,phase]};
      const center=i?world.face:world.local;
      center.forEach((v,k)=>close(aim[k],v));
      for(const key of ['local','face']){
        const [x,y,z]=world[key].map((v,k)=>v-center[k]);
        const scale=300*Math.sqrt(3)/(6-z);
        close(points[key][0],800+scale*x);
        close(points[key][1],460-scale*y);
      }
    }
    for(const i of [2,3]){
      await page.evaluate(i=>motionDeck.go(i,1,.4),i);
      const mark=page.locator('[data-id="'+(i===2?'face':'local')+'"]');
      const before=await mark.getAttribute('cx');
      const box=await page.locator('#stage canvas').boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
      await page.mouse.move(x,y);await page.mouse.down();
      await page.mouse.move(x+60,y+20,{steps:3});await page.mouse.up();
      assert.notEqual(await mark.getAttribute('cx'),before);
      await page.mouse.dblclick(x,y);
      assert.equal(await mark.getAttribute('cx'),before);
    }
    assert.deepEqual(errors,[]);
    await page.close();
  });
});
