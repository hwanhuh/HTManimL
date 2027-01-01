import test from 'node:test';
import assert from 'node:assert/strict';
import {audit} from '../skills/htmaniml/scripts/lib/continuity.mjs';
import {normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {box3d,project3d,rod3d,view3d} from '../skills/htmaniml/scripts/lib/space.mjs';
import {expr} from '../skills/htmaniml/scripts/lib/bindings.mjs';
import {circle} from '../skills/htmaniml/scripts/lib/shapes.mjs';
import {worldPoint} from '../skills/htmaniml/assets/projection.mjs';

const zero=[0,0,0];
const panel=(objects,camera)=>view3d('v',200,160,1200,600,{camera,objects});
const build=(...steps)=>normalize({title:'Live geometry',scenes:[{title:'Aim',bare:true,steps}]});
const box=bind=>box3d('box',zero,1,{bind});
const rod=bind=>rod3d('rod',zero,[0,1,0],.03,{bind});

test('3D positions, rod endpoints, camera target and projected pins share a typed slot',()=>{
  const camera={bind:{target:'point'},keyframes:[{at:.4,yaw:25}]};
  const view=panel([[box({position:'point'})],rod({to:'point'})],camera);
  const nodes=[view,circle('pin',0,0,5,{pin:{view:'v',point:{object:'rod',local:[0,.5,0]}}})];
  const deck=build(...[0,2].map(x=>({nodes,params:{x},derive:{point:['x',expr.mul('x','x'),0]}})));
  const [start,end]=deck.scenes[0].steps.map(s=>s.nodes[0]);
  assert.equal(deck.programs.length,1);
  assert.deepEqual(start.objects[1].scale,[0,0,0]);
  assert.equal(start.objects[1].rodRadius,.03);
  assert.deepEqual(end.objects[0].position,[2,4,0]);
  assert.deepEqual(end.objects[1].rod,[zero,[2,4,0]]);
  assert.deepEqual(end.camera.target,[2,4,0]);
  assert.deepEqual(end.camera.keyframes[0].target,[2,4,0]);
  assert.equal(end.camera.bind.target,end.objects[1].bind.to);
  assert.equal(end.camera.bind.target,end.objects[0].bind.position);
  const tip=worldPoint(end,nodes[1].pin.point,deck.meshes);
  assert.ok(tip.every((x,i)=>Math.abs(x-end.camera.target[i])<1e-8));
  const pin=deck.scenes[0].steps[1].nodes[1];
  assert.ok(Math.hypot(pin.x-800,pin.y-460)<1e-8);
  assert.equal(view.objects[0][0].bind.position,'point');
  assert.throws(()=>project3d(view,'box'),/static pose/);
});

test('isolated nested bindings compile and live geometry is never pooled as stationary',()=>{
  const objects=Array.from({length:35},(_,i)=>box3d('b'+i,zero,1,{bind:{position:[i,0,0]}}));
  const deck=build({nodes:[panel(objects)]});
  assert.equal(deck.programs.length,1);
  assert.equal(deck.batches,undefined);
  assert.equal(deck.scenes[0].steps[0].nodes[0].objects[30].position[0],30);
});

test('reject conflicting owners, unknown names, invalid expressions and dimensional mistakes',()=>{
  const target={bind:{target:zero}};
  for(const [object,camera,rx] of [
    [box({position:'missing'}),{},/unknown name/],
    [box({from:zero}),{},/unsupported field/],
    [box({position:()=>zero}),{},/finite number/],
    [box({position:expr.div(zero,0)}),{},/non-finite/],
    [rod({position:zero}),{},/unsupported field/],
    [rod({to:[1,2]}),{},/3D point/],
    [rod({from:[0,0,0]}),{bind:{target:1}},/3D point/],
    [box(),{bind:{yaw:90}},/unsupported field/],
    [box(),{...target,track:'box'},/conflicts/],
    [box(),{...target,fit:true},/conflicts/],
    [box(),{...target,target:zero},/conflicts/],
    [box(),{...target,keyframes:[{at:.5,fit:true}]},/camera.bind/],
    [box(),{keyframes:[{at:.5,...target}]},/camera.bind/]
  ])assert.throws(()=>build({nodes:[panel([object],camera)]}),rx);
  assert.throws(()=>rod3d('rod',zero,zero,.1,{rotation:zero,bind:{to:zero}}),/conflict/);
});

test('the continuity audit identifies uncarried 3D inputs by view, camera and object',()=>{
  const view=panel([box({position:'point'}),rod({to:'point'})],{bind:{target:'point'}});
  const scenes=[0,2].map(x=>({title:'Aim',bare:true,derive:{point:['x',expr.mul('x','x'),0]},
    steps:[{nodes:[view],params:{x},duration:1800}]}));
  function notes(){
    const data=normalize({title:'3D',scenes});
    return audit(data.scenes,data.programs)[0].endpointInterpolation;
  }
  assert.deepEqual(notes(),['v/@camera','v/box','v/rod'].map(id=>({id,params:['x']})));
  scenes[1].steps[0].carryParams=['x'];
  assert.equal(notes(),undefined);
});
