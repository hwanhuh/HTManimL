import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {bindingPlan} from '../skills/htmaniml/assets/bindings.mjs';
import {clocksFor} from '../skills/htmaniml/assets/clock.mjs';
import {expr} from '../skills/htmaniml/scripts/lib/bindings.mjs';
import {normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {circle,line,numberText,polyline,text} from '../skills/htmaniml/scripts/lib/shapes.mjs';
import {mesh3d,view3d} from '../skills/htmaniml/scripts/lib/space.mjs';

const {mul,add,div}=expr;
const deck=(...steps)=>normalize({title:'Test',scenes:[{title:'Bindings',bare:true,steps}]});
const dot=bind=>circle('dot',0,0,10,{bind});
const pose=(x,extra)=>({params:{x},nodes:[dot({x:'x'})],...extra});
test('strict build ships indexed data, evaluates numeric stops and reuses the program',t=>{
  const folder=mkdtempSync(join(tmpdir(),'htmaniml-bind-'));
  t.after(()=>rmSync(folder,{recursive:true,force:true}));
  const output=join(folder,'parabola.html');
  execFileSync(process.execPath,['skills/htmaniml/scripts/deck.mjs','build',
    'skills/htmaniml/references/recipes/parabola.mjs',output,'--strict']);
  const html=readFileSync(output,'utf8');
  const data=JSON.parse(html.match(/id="motion-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
  const steps=data.scenes[0].steps;
  assert.equal(data.programs.length,1);
  assert.ok(steps.every(s=>s.program===0&&!s.beats));
  assert.deepEqual(steps.map(s=>s.nodes.find(n=>n.id==='point').y),[680,320]);
  assert.equal(steps[1].nodes.find(n=>n.id==='height').value.en,'4.00');
  assert.equal(steps[1].score.rows[0].id,'@param.x');
  assert.doesNotMatch(html,/\beval\s*\(|new Function\s*\(|tangentAt/);
});
test('a deck without bindings omits the graph and evaluator',async()=>{
  const data=deck({nodes:[circle('dot',0,0,10)]});
  assert.ok(!('programs' in data));
  assert.doesNotMatch(await bundle(data),/function bindingEvaluator/);
});
test('typed forward references, vector arithmetic, point lists and component extraction',()=>{
  const derive={
    xy:[expr.x('p'),'sq'],end:add('xy',[2,3]),sq:expr.pow('x',2),
    segment:['xy','end'],p:div(mul(2,[4,'x',8]),4),
    z:expr.z('p'),angle:expr.atan2(expr.y('p'),'z')
  };
  const nodes=[dot({position:'xy'}),line('segment',0,0,0,0,{bind:{from:'xy',to:'end'}}),
    polyline('path',[],{bind:{points:'segment'}}),numberText('result',0,0,0,{bind:{number:'z'}})];
  const source=pose(3,{derive,nodes});
  const data=deck(source);
  const [a,b,c,d]=data.scenes[0].steps[0].nodes;
  assert.deepEqual([a.x,a.y],[2,9]);
  assert.deepEqual([b.x1,b.y1,b.x2,b.y2],[2,9,4,12]);
  assert.deepEqual(c.points,[[2,9],[4,12]]);
  assert.equal(d.number,4);
  assert.deepEqual(nodes[0].bind,{position:'xy'});
  assert.deepEqual(data,deck(source));
});
test('bad dependencies, operations, types, field conflicts and unsupported nested bindings fail at build',()=>{
  const input=pose(1);
  const bad=bind=>({nodes:[dot(bind)]});
  const cyclic=[];cyclic.push(cyclic,2);
  for(const [change,rx] of [
    [{params:{x:Infinity}},/finite/],[{params:{'x.y':2}},/invalid name/],
    [{derive:{x:1}},/duplicate/],[{derive:{a:'b',b:'a'}},/cyclic dependency.*a.*b.*a/],
    [{derive:{a:'typo'}},/unknown name typo/],[{derive:{y:cyclic}},/cyclic expression/],
    [bad({x:()=>1}),/finite number/],[bad({x:'x+1'}),/unknown name/],
    [bad({x:{op:'constructor',args:[1]}}),/unknown operation/],
    [bad({x:expr.sin('x',2)}),/expects 1/],[bad({x:expr.asin(2)}),/non-finite/],
    [bad({x:mul([0,0],[1,2])}),/cannot combine/],[bad({x:expr.z([0,1])}),/vector/],
    [bad({x:[1,2]}),/expects scalar/],[bad({position:[1,2,3]}),/2D point/],
    [bad({position:[1,2],x:0}),/duplicate binding/],[bad({radius:'x'}),/unsupported field/],
    [bad({r:-2}),/negative r/],[bad({opacity:2}),/must be in/],
    [{nodes:[{...dot({x:1}),follow:'route'}]},/conflicts/],
    [{nodes:[text('plain',0,0,'n',{bind:{number:'x'}})]},/numberText/],
    [{nodes:[polyline('ray',[],{bind:{points:[0,1]}})]},/expects points/],
    [{nodes:[view3d('v',0,0,600,400,{objects:[[mesh3d('p','box',{bind:{position:[1,2,3]}})]]})]},/3D camera or object/]
  ])assert.throws(()=>deck({...input,...change}),rx);
  for(const [track,rx] of [
    [{target:'@param.bad'},/both endpoints/],
    [{target:'@param.x',channel:'opacity'},/invalid opacity/]
  ])assert.throws(()=>deck(input,pose(2,{timeline:{tracks:[track]}})),rx);
});
test('the live sampler reports a domain error inside a segment and remains seekable',()=>{
  const data=deck(...[-1,1].map(x=>pose(x,{derive:{inverse:div(1,'x')}})));
  const sample=bindingPlan(data.programs,...data.scenes[0].steps,clocksFor);
  assert.throws(()=>sample.sample(.5,.5),/inverse.*div.*non-finite/);
  sample.sample(.75,.75);
  assert.deepEqual(sample.snapshot(),{x:.5,inverse:2});
});
