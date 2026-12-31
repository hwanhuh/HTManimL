import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {circle,rect,link} from '../skills/htmaniml/scripts/lib/shapes.mjs';
import {view3d,mesh3d,rod3d,box3d} from '../skills/htmaniml/scripts/lib/space.mjs';
import {fromThree,threeCore} from '../skills/htmaniml/scripts/lib/three.mjs';
import {bridge} from '../skills/htmaniml/scripts/lib/staging.mjs';

const T=threeCore(), scene=(title,...steps)=>({title,bare:true,steps});
function world(i){
  const mesh=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial());
  mesh.rotation.z=(179+2*i)*Math.PI/180;
  return {nodes:[circle('ref',100,100,12),view3d('world',400,50,800,800,{
    camera:{yaw:0,pitch:0,turns:i},objects:[
      rod3d('axis',[0,0,0],[.02*i-.01,1,-2],.03),fromThree('part',mesh),
      box3d('turn',[0,0,1],.2,{rotation:[0,360*i,0]})
    ]})]};
}
const pose=i=>({nodes:[view3d('panel',400,50,800,800,{
  camera:{distance:4,fov:40,yaw:0,pitch:0},objects:[mesh3d('cell',{
    positions:[-1,-1,0,1,-1,0,1,1,0,-1,1,0],
    ...(i?{faces:[[0,1,2,3]]}:{indices:[0,1,2,0,2,3]})
  },{color:'#f8ffff',wire:'#14192c',wireWidth:6,morph:true})]
})]});
const route=angle=>({nodes:[circle('end',0,0,9,{follow:'path'}),rect('a',300,300,20,30),
  rect('b',500,300,20,30),link('path','a','b',{angle})]});
const held={nodes:[circle('ball',800,450,10,{via:[500,150]})]};
const deck=normalize({title:'Motion',ease:'linear',scenes:[
  scene('Geometry',pose(0),pose(1)),
  scene('Pose',world(0),world(1),{nodes:[circle('ref',100,100,12)]}),
  scene('Link',route(0),route(90)),
  scene('Local',...[250,1250].map(x=>({nodes:[circle('hud',x,450,12,{fixed:true})]}))),
  scene('Hold',held,bridge(held,{nodes:[circle('ball',1300,450,10)]},{beats:[{at:.5,keep:['ball']}]}))
]});

test('face boundaries and object constraints hold while seeking in either direction',async t=>{
  const html=await bundle(deck);
  const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader']});
  t.after(()=>browser.close());
  for(const mode of ['webgl2','canvas2d'])await t.test(mode,async()=>{
    const p=await browser.newPage({viewport:{width:980,height:620}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    if(mode==='canvas2d')await p.evaluate(()=>{
      const original=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        return type==='webgl2'?null:original.call(this,type,...args);
      };
    });
    await p.setContent(html);
    const data=await p.evaluate(async()=>{
      await window.motionDeckReady;
      const get=id=>document.querySelector('[data-id="'+id+'"]');
      function probe(i,j,read,times=[.25,.5,.75,.25]){
        motionDeck.go(i,j);
        return times.map(t=>{motionDeck.seek(t);return read(t)});
      }
      const colors=probe(0,1,()=>{
        const c=get('panel').querySelector('canvas'),ctx=c.getContext('2d');
        const scan=ctx.getImageData(0,Math.floor(c.height/2),c.width,1).data;
        const pixels=Array.from({length:c.width},(_,i)=>scan[i*4+3]>220?scan[i*4]:255);
        return [c.dataset.renderer,pixels[Math.floor(c.width/2)],Math.min(...pixels.slice(0,c.width/4))];
      },[0,.5,1,.5,0]);
      const poses=probe(1,1,t=>{
        const [rod,snapshot,turn]=get('world')._current.objects;
        const [x,y]=rod.rotation.map(v=>v*Math.PI/180),h=rod.scale[1]/2;
        const d=[Math.sin(x)*Math.sin(y),Math.cos(x),Math.sin(x)*Math.cos(y)];
        const gap=Math.hypot(...rod.position.map((v,i)=>v-h*d[i]));
        const angle=snapshot.rotation[2]*Math.PI/180;
        return [gap,Math.sin(angle-(179+2*t)*Math.PI/180),turn.rotation[1]-t*360];
      });
      const camera=probe(1,2,()=>get('world')._current.camera.yaw,[.05,.21,.3]);
      const links=probe(2,1,()=>{
        const m=get('end'),r=get('path');
        const a=r.getPointAtLength(r.getTotalLength()).matrixTransform(r.getScreenCTM());
        const b=new DOMPoint(+m.getAttribute('cx'),+m.getAttribute('cy')).matrixTransform(m.getScreenCTM());
        return Math.hypot(a.x-b.x,a.y-b.y);
      });
      const local=probe(3,1,t=>+get('hud').getAttribute('cx')-250-1000*t);
      const held=probe(4,1,()=>+get('ball').getAttribute('cx')-800,[.1,.25,.4]);
      return {colors,poses,camera,links,local,held};
    });
    const {colors,...values}=data;
    for(const [i,[backend,v,border]] of colors.entries()){
      assert.equal(backend,mode);
      assert.ok(border<80,'the exterior edge remains visible');
      assert.ok(i===2?v>166:i%2?v>70&&v<140:v<40,'only the diagonal fades '+JSON.stringify(colors));
    }
    for(const [key,all] of Object.entries(values))for(const v of all.flat())assert.ok(Math.abs(v)<.001,key+' '+v);
    assert.deepEqual(errors,[]);
    await p.close();
  });
});
