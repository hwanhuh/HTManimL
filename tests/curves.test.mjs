import test from 'node:test';
import assert from 'node:assert/strict';
import {pathBlend,tracing} from '../skills/htmaniml/assets/tracks.mjs';
import {bindingPlan} from '../skills/htmaniml/assets/bindings.mjs';
import {clocksFor} from '../skills/htmaniml/assets/clock.mjs';
import {expr} from '../skills/htmaniml/scripts/lib/bindings.mjs';
import {parametric,sampleCurve} from '../skills/htmaniml/scripts/lib/primitives.mjs';
import {normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';

const close=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,a+' ≠ '+b);
test('compatible arc groups interpolate radii, rotation and endpoints but preserve both flags',()=>{
  const a='M-60,0 A60 30 -15 0 1 60 0 20 10 30 1 0 0 0Z';
  const b='M -1.2e2 6 A 120 60 45 01120 12 A 40 50 60 1 0 2 4 Z';
  const sample=pathBlend(a,b);
  assert.equal(sample(0),a);
  assert.equal(sample(.5),'M -90 3 A 90 45 15 0 1 90 6 A 30 30 45 1 0 1 2 Z');
  assert.equal(sample(1),b);
  assert.equal(pathBlend('m1 2a4 8 0 1 0-8 0','m5 4a8 10 30 1 0 -16 2')(.5),
    'm 3 3 a 6 9 15 1 0 -12 1');
});
test('a mismatched branch, command, coordinate system or incomplete arc switches atomically',()=>{
  const a='M 0 0 A 60 60 0 0 1 120 0';
  for(const b of ['M 0 0 A 120 120 0 1 1 240 0','M 0 0 A 120 120 0 0 0 240 0',
    'M 0 0 L 240 0','M 0 0 a 120 120 0 0 1 240 0','M 0 0 A 120 120 0 0 1 240']){
    const sample=pathBlend(a,b);
    assert.equal(sample(.499),a);
    assert.equal(sample(.5),b);
  }
});
function curvePlan(fn,options){
  const {nodes}=parametric('curve',fn,{at:'u',marker:true,tangent:true,trace:true,...options});
  const steps=[0,1].map(u=>({params:{u},nodes}));
  const data=normalize({title:'Parameter test',scenes:[{title:'Curve',bare:true,steps}]});
  const [a,b]=data.scenes[0].steps;
  const plan=bindingPlan(data.programs,a,b,clocksFor);
  return t=>{
    plan.sample(t,t);
    return Object.fromEntries(a.nodes.map(n=>[n.id,plan.node(n,true)]));
  };
}
test('a trimmed parabola samples the input interval, independently of arc length',()=>{
  const sample=curvePlan(u=>[u,expr.mul(u,u)],{segments:7,trace:{from:.25},tangent:{length:2}});
  const {curve,'curve-marker':point,'curve-trace':trace,'curve-tangent':line}=sample(.5);
  assert.deepEqual([point.x,point.y],[.5,.25]);
  assert.deepEqual(trace.points[0],[.25,.0625]);
  assert.deepEqual(trace.points.at(-1),[point.x,point.y]);
  assert.ok(tracing(curve.points,.5).at(-1)[0]>.59);
  close(line.y2-line.y1,line.x2-line.x1);
  close(Math.hypot(line.y2-line.y1,line.x2-line.x1),2);
  assert.deepEqual(sample(.1)['curve-trace'].points.at(-1),[.1,.1*.1]);
  assert.equal(sample(.5)['curve-marker'].y,.25);
});
test('tangent probes stay in the domain and a zero direction collapses safely',()=>{
  const sample=curvePlan(u=>[u,expr.sqrt(u)]);
  assert.ok(Number.isFinite(sample(0)['curve-tangent'].x1));
  assert.ok(Number.isFinite(sample(1)['curve-tangent'].x2));
  const flat=curvePlan(u=>[expr.pow(expr.sub(u,.5),2),7],{tangent:{
    direction:u=>[expr.sub(u,.5),0]}})(.5)['curve-tangent'];
  assert.deepEqual([flat.x1,flat.y1,flat.x2,flat.y2],[0,7,0,7]);
  assert.throws(()=>parametric('bad',u=>[u,0],{segments:0}),/segments/);
  assert.throws(()=>parametric('bad',u=>[u,0],{trace:{draw:.2}}),/parameter trace/);
  assert.throws(()=>parametric('bad',u=>[u,0],{tangent:{length:-1}}),/length/);
});
test('adaptive sampling spends additional probes where curvature grows and respects error on a quadratic',()=>{
  const f=u=>[320*u,200*u*u];
  const fine=sampleCurve('fine',f,{tolerance:.1});
  const rough=sampleCurve('rough',f,{tolerance:1});
  assert.ok(fine.samples>rough.samples);
  const points=fine.nodes[0].points;
  assert.equal(fine.samples,4*(points.length-1)+1);
  assert.ok(fine.maxError<=.1);
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i-1],[u,v]=points[i];
    close((y+v)/2-f((x+u)/640)[1],fine.maxError);
  }
});
test('a declared pole splits the reciprocal before sampling and never serializes its callback',()=>{
  const probes=[];
  const result=sampleCurve('inverse',function reciprocal(x){
    probes.push(x);
    return [x,80/x];
  },{domain:[-2,2],breaks:[0],gap:.1,tolerance:.25});
  assert.equal(result.samples,probes.length);
  assert.ok(probes.every(x=>Math.abs(x)>=.1));
  const [left,right]=result.nodes;
  assert.deepEqual(result.nodes.map(n=>n.id),['inverse-0','inverse-1']);
  assert.ok(left.points.every(([x])=>x<0)&&right.points.every(([x])=>x>0));
  const [p,q]=right.points;
  assert.ok(q[0]-p[0]<right.points.at(-1)[0]-right.points.at(-2)[0]);
  assert.deepEqual(JSON.parse(JSON.stringify(result)),result);
});
test('invalid domains, unreported singularities and exhausted budgets fail with context',()=>{
  const draw=options=>sampleCurve('bad',x=>[x,1/x],{domain:[-1,1],...options});
  assert.throws(()=>draw({}),/bad.*finite.*at 0.*breaks/);
  assert.throws(()=>draw({domain:[1,1]}),/domain/);
  assert.throws(()=>draw({breaks:[0],gap:0}),/gap/);
  assert.throws(()=>draw({breaks:[0,.1],gap:.06}),/gaps/);
  assert.throws(()=>draw({tolerance:0}),/tolerance/);
  let calls=0;
  assert.throws(()=>sampleCurve('limited',u=>[u,++calls],{maxSamples:10}),/limited.*maxSamples=10.*tolerance/);
  assert.equal(calls,10);
});
