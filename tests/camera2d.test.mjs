import test from 'node:test';
import assert from 'node:assert/strict';
import {normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bindingPlan} from '../skills/htmaniml/assets/bindings.mjs';
import {clocksFor} from '../skills/htmaniml/assets/clock.mjs';
import {expr} from '../skills/htmaniml/scripts/lib/bindings.mjs';
import {audit} from '../skills/htmaniml/scripts/lib/continuity.mjs';
import {circle} from '../skills/htmaniml/scripts/lib/shapes.mjs';

const pose=(x,camera2d)=>({params:{x},nodes:[circle('dot',400,450,12)],camera2d});
const scene=(...steps)=>({title:'Camera',steps});
const build=(...scenes)=>normalize({title:'Test',scenes});

test('a camera can own the only binding, inherit a beat and use a parameter clock',()=>{
  const camera={bind:{center:['x',expr.pow('x',2)],zoom:expr.pow(2,'x'),anchor:[750,440]}};
  const data=build(scene(pose(0,camera),{...pose(2,camera),duration:2000,
    beats:[{at:.5,params:{x:1},nodes:pose(1).nodes,timeline:{tracks:[{target:'@param.x',from:500,ease:'linear'}]}}]}));
  const [first,last]=data.scenes[0].steps,beat=last.beats[0];
  assert.equal(data.programs.length,1);
  assert.deepEqual(last.camera2d.center,[2,4]);
  assert.deepEqual(beat.camera2d.center,[1,1]);
  assert.equal(last.camera2d.zoom,4);
  assert.ok(Object.values(last.camera2d.bind).every(Number.isInteger));
  assert.equal(camera.bind.center[0],'x');
  const plan=bindingPlan(data.programs,first,beat,clocksFor);
  for(const [time,x] of [[.75,.5],[.3,0],[.75,.5]]){
    plan.sample(time,time);
    const live=plan.camera(beat.camera2d,false);
    assert.deepEqual(live.center,[x,x*x]);
    assert.deepEqual(live.anchor,[750,440]);
    assert.equal(live.zoom,2**x);
  }
});

test('camera inputs stay local across scenes unless explicitly carried',()=>{
  const camera={bind:{center:['x',expr.pow('x',2)]}};
  for(const carryParams of [undefined,['x']]){
    const data=build(scene(pose(0,camera)),scene({...pose(2,camera),carryParams}));
    const [a,b]=data.scenes.map(s=>s.steps[0]);
    const plan=bindingPlan(data.programs,a,b,clocksFor);
    plan.sample(.5,.5);
    assert.deepEqual(plan.camera(a.camera2d,true).center,carryParams?[1,1]:[0,0]);
    assert.deepEqual(plan.camera(b.camera2d,false).center,carryParams?[1,1]:[2,4]);
    assert.deepEqual(audit(data.scenes,data.programs)[0].endpointInterpolation,
      carryParams?undefined:[{id:'@camera',params:['x']}]);
  }
});

test('camera fields, viewport dimensions and the live zoom domain are validated',()=>{
  for(const [bind,rx] of [
    [null,/nonempty/],[{},/nonempty/],[{x:1},/unsupported field/],[{zoom:'bad'},/unknown name/],
    [{center:[1,2,3]},/center expects vec2/],[{anchor:1},/anchor expects vec2/],
    [{zoom:[1,2]},/zoom expects scalar/],[{zoom:0},/positive/],[{zoom:-2},/positive/]
  ])assert.throws(()=>build(scene(pose(1,{bind}))),rx);
  for(const viewport of [null,1,[1,2,3],[0,0,10,-1],[0,0,0,10],[0,0,1,NaN],[0,0,,1],[-1,0,300,400],[1,2,1600,900]])
    assert.throws(()=>build(scene(pose(1,{viewport}))),/camera2d.viewport/);
  const data=build(scene(...[-1,1].map(x=>pose(x,{bind:{zoom:expr.pow('x',2)}}))));
  const [a,b]=data.scenes[0].steps,plan=bindingPlan(data.programs,a,b,clocksFor);
  plan.sample(.5,.5);
  assert.throws(()=>plan.camera(b.camera2d,false),/zoom must be finite and positive/);
  plan.sample(.25,.25);
  assert.equal(plan.camera(b.camera2d,false).zoom,.25);
});
