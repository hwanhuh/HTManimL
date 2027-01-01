import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {rod3d,sphere3d,view3d} from '../skills/htmaniml/scripts/lib/space.mjs';
import {expr} from '../skills/htmaniml/scripts/lib/bindings.mjs';
import {circle,numberText} from '../skills/htmaniml/scripts/lib/shapes.mjs';

const origin=[0,0,0];
const nodes=(camera,options={})=>[
  view3d('scene',200,150,1200,600,{...options,interactive:true,
    camera:{yaw:0,pitch:0,distance:6,fov:60,...camera},objects:[
      rod3d('arm',origin,origin,.025,{bind:{from:'base',to:'tip'}}),
      sphere3d('ball',origin,.14,{color:'#ff3300',bind:{position:'tip'}})
    ]}),
  circle('pin',0,0,4,{pin:{view:'scene',point:{object:'arm',local:[0,.5,0]}}}),
  numberText('height',100,200,0,{precision:2,bind:{number:'sq'}})
];
const scene=(camera,options)=>({
  title:'Trajectory',bare:true,
  derive:{sq:expr.mul('u','u'),base:['u',-1,0],tip:['u','sq',0]},
  steps:[-1,1].map((u,i)=>({nodes:nodes(camera,options),params:{u},ease:'linear',duration:2000,
    ...(i?{timeline:{tracks:[{target:'@param.u',from:200,to:1800,ease:'linear'}]}}:{})}))
});
const deck=normalize({title:'Aim',scenes:[
  scene({bind:{target:'tip'},keyframes:[{at:.45,yaw:15}]}),
  scene({track:'ball'},{delay:.4,span:.2}),
  scene({bind:{target:'base'}})
]});
test('nonlinear projected tip, ball and camera agree during holds, reverse, and direct seek',async t=>{
  const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader']});
  t.after(()=>browser.close());
  for(const mode of ['webgl2','canvas2d'])await t.test(mode,async()=>{
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    if(mode==='canvas2d')await page.evaluate(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        return type==='webgl2'?null:get.call(this,type,...args);
      };
    });
    await page.setContent(await bundle(deck));
    const frames=await page.evaluate(async()=>{
      await window.motionDeckReady;
      const el=id=>document.querySelector('[data-id="'+id+'"]');
      return [0,1,2].flatMap(i=>[1,.3,.73,.5,.3,0,.12,.89].map((t,j)=>{
        if(j===0||j===4)motionDeck.go(i,1,t);else motionDeck.seek(t);
        const v=el('scene'),panel=v._current,canvas=v.querySelector('canvas');
        const pin=['cx','cy'].map(k=>+el('pin').getAttribute(k));
        const x=Math.round((pin[0]-200)*canvas.width/1200),y=Math.round((pin[1]-155)*canvas.height/600);
        const [red,green,,alpha]=canvas.getContext('2d').getImageData(x,y,1,1).data;
        return {i,t,mode:canvas.dataset.renderer,aim:panel.camera.target,ball:panel.objects[1].position,
          pin,painted:red>green&&alpha>200,height:el('height').textContent,values:motionDeck.values};
      }));
    });
    for(const frame of frames){
      const {i,t,aim,ball,pin,painted,values,height}=frame;
      const u=2*Math.min(1,Math.max(0,(t-.1)/.8))-1,tip=[u,u*u,0];
      const close=(a,b)=>assert.ok(a.every((v,k)=>Math.abs(v-b[k])<1e-6),JSON.stringify(frame));
      assert.equal(frame.mode,mode);
      close(values.tip,tip);close(ball,tip);close(aim,i===2?[u,-1,0]:tip);
      close(pin,[800,i===2?450-50*Math.sqrt(3)*(1+u*u):450]);
      assert.ok(painted,JSON.stringify(frame));
      assert.equal(Number(height),Number((u*u).toFixed(2)));
    }
    await page.evaluate(()=>{motionDeck.go(0,1,.5);motionDeck.timeline(true)});
    await page.locator('.score-inputs select').selectOption('scene');
    const readout=await page.locator('.score-inputs span').textContent();
    assert.match(readout,/u = 0 .* tip = \[0, 0, 0\].*@param.u 200–1800 ms/);
    assert.deepEqual(errors,[]);
    await page.close();
  });
});
