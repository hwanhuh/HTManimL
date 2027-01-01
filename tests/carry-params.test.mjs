import test from 'node:test';
import assert from 'node:assert/strict';
import {bindingPlan} from '../skills/htmaniml/assets/bindings.mjs';
import {clocksFor} from '../skills/htmaniml/assets/clock.mjs';
import {expr} from '../skills/htmaniml/scripts/lib/bindings.mjs';
import {normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {audit,printAudit} from '../skills/htmaniml/scripts/lib/continuity.mjs';
import {circle} from '../skills/htmaniml/scripts/lib/shapes.mjs';

const scene=(...steps)=>({title:'Height',bare:true,steps});
const build=(...scenes)=>normalize({title:'Study',scenes});
const step=(u,v=1)=>({
  params:{u,v,unused:u},derive:{height:expr.mul('u','u')},
  nodes:[circle('point',0,0,12,{bind:{position:['height',expr.mul('v','v')]}})]
});
const before=step(0),after=step(2,3);
const carry={...after,carryParams:['u']};
const cross=(a,b)=>build(scene(a),scene(b));

test('only named inputs cross a boundary, even with one pooled program',()=>{
  for(const [names,from,to] of [
    [undefined,[0,1],[4,9]],[['u'],[1,1],[1,9]],[['v','u'],[1,4],[1,4]]
  ]){
    const deck=cross(before,{...after,carryParams:names});
    const [a,b]=deck.scenes.map(s=>s.steps[0]);
    assert.equal(a.program,b.program);
    const plan=bindingPlan(deck.programs,a,b,clocksFor);
    plan.sample(.3,.5); // The eased fraction is the default parameter clock.
    const xy=(node,left)=>{const {x,y}=plan.node(node,left);return [x,y]};
    assert.deepEqual(xy(a.nodes[0],true),from);
    assert.deepEqual(xy(b.nodes[0],false),to);
    assert.deepEqual(plan.snapshot(),{u:Math.sqrt(to[0]),v:Math.sqrt(to[1]),unused:2,height:to[0]});
    plan.sample(.93,.98);plan.sample(.3,.5);
    assert.deepEqual(xy(a.nodes[0],true),from);
    assert.deepEqual(a.params,before.params);
    assert.deepEqual(b.params,after.params);
  }
});

test('carryParams belongs to the first moving click and names distinct inputs at the actual boundary',()=>{
  for(const names of [null,true,'u',[],['u','u'],[''],['u',2],[,]])
    assert.throws(()=>cross(before,{...after,carryParams:names}),/carryParams.*distinct/);
  const noInputs={nodes:[circle('point',0,0,12)]};
  for(const [a,b] of [
    [before,{...after,carryParams:['height']}],[before,{...after,carryParams:['typo']}],
    [noInputs,carry],[before,{...noInputs,carryParams:['u']}],
    [before,{...carry,beats:[{at:.5,nodes:[],params:{v:1},derive:{}}]}]
  ])assert.throws(()=>cross(a,b),/carryParams needs input/);
  assert.throws(()=>build(scene(carry)),/carryParams.*first step/);
  assert.throws(()=>build(scene(before),scene(after,carry)),/carryParams.*first step/);
  assert.throws(()=>build(scene(before),{...scene(after),carryParams:['u']}),/carryParams.*first step/);
  assert.throws(()=>normalize({title:'Test',scenes:[scene(before)],carryParams:['u']}),/carryParams.*first step/);
  assert.throws(()=>cross(before,{...after,beats:[{...carry,at:.4}]}),/carryParams.*parent step/);
  assert.throws(()=>cross(before,{...carry,duration:0,cutReason:'Reset'}),/carryParams.*cut/);
  assert.throws(()=>cross(before,{...carry,transition:'dissolve',transitionReason:'New topic'}),/carryParams.*dissolve/);
  assert.throws(()=>cross(before,{...carry,timeline:{tracks:[{target:'@param.v'}]}}),/carryParams.*v/);
  assert.throws(()=>cross(before,{...after,timeline:{tracks:[{target:'@param.u'}]}}),/carryParams.*u/);
});

test('the advisory follows bound dependencies on the first segment and never fails strict checks',t=>{
  function changes(deck){return audit(deck.scenes,deck.programs)}
  const result=changes(cross(before,after));
  assert.deepEqual(result[0].endpointInterpolation,[{id:'point',params:['u','v']}]);
  const warnings=t.mock.method(console,'warn',()=>{});
  t.mock.method(console,'log',()=>{});
  printAudit(result,true);
  assert.match(warnings.mock.calls[0].arguments[0],/scene 2 step 1.*endpoint.*point.*u, v.*carryParams/);
  assert.deepEqual(changes(cross(before,carry))[0].endpointInterpolation,[{id:'point',params:['v']}]);
  for(const deck of [
    cross(before,{...after,carryParams:['u','v']}),
    cross(before,{...after,beats:[{...before,at:.2}]}),
    cross(before,{...after,duration:0}),cross(before,{...after,transition:'dissolve',transitionReason:'New topic'}),
    cross(before,{...after,nodes:[circle('point',50,50,12)]}),build(scene(before,after))
  ])assert.equal(changes(deck)[0].endpointInterpolation,undefined);
});
