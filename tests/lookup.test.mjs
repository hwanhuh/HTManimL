import test from 'node:test';
import assert from 'node:assert/strict';
import {expr} from '../skills/htmaniml/scripts/lib/bindings.mjs';
import {bindingPlan} from '../skills/htmaniml/assets/bindings.mjs';
import {clocksFor} from '../skills/htmaniml/assets/clock.mjs';
import {normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {circle,text,numberText,math,line} from '../skills/htmaniml/scripts/lib/shapes.mjs';

const {bucket,lookup,choose,paint,fixed}=expr;
const make=(derive,nodes=[],stops=[0,1])=>normalize({title:'Table',languages:['en','ko'],
  scenes:[{title:'Test',derive,steps:stops.map(x=>({params:{x},nodes}))}]});
function sampler(deck){
  const [a,b]=deck.scenes[0].steps;
  const plan=bindingPlan(deck.programs,a,b,clocksFor,deck.bindingTables);
  return t=>{plan.sample(t,t);return plan.snapshot()};
}

test('lookup floors and clamps, vector rows remain usable in arithmetic and geometry',()=>{
  const rows=[[10,20],[30,40],[50,60]];
  const deck=make({
    p:lookup('x',rows),q:expr.add('p',[1,2]),path:['p','q'],
    height:expr.z(lookup('x',[[0,1,2],[3,4,5],[6,7,8]])),
    value:lookup('x',[5,10,15]),label:choose('x',['x','y',{en:'z',ko:'끝'}]),
    color:paint('x',['#abc','none','$ink'])
  },[circle('mark',0,0,2,{bind:{position:'p',fill:'color'}}),
     text('label',0,0,'',{bind:{text:'label'}})],[-1,3]);
  const [a,b]=deck.scenes[0].steps;
  assert.equal(a.nodes[0].fill,'#aabbcc');
  assert.equal(a.nodes[1].value,'x');
  assert.deepEqual(b.nodes[1].value,{en:'z',ko:'끝'});
  assert.equal(b.nodes[0].fill,deck.theme.ink);
  const sample=sampler(JSON.parse(JSON.stringify(deck)));
  rows[1][0]=999; // Deck constants are detached from author input.
  for(const [t,k] of [[0,0],[.25,0],[.49999,0],[.5,1],[.74999,1],[.75,2],[1,2],[.5,1]]){
    const v=sample(t),x=k*20+10;
    assert.deepEqual(v.path,[[x,x+10],[x+1,x+12]]);
    assert.equal(v.height,3*k+2);
    assert.equal(v.value,5*(k+1));
    assert.ok([v,v.path,...v.path,v.label].every(Object.isFrozen));
  }
});

test('bucket includes exact bounds, fixed follows numberText rounding and normalizes negative zero',()=>{
  const sample=sampler(make({bin:bucket('x',[-.5,0,.5]),shown:fixed('x',2)},[],[-1,1]));
  for(const t of [.249999,.25,.250001,.499999,.5,.500001,.749999,.75,.750001]){
    const {x,bin,shown}=sample(t);
    assert.equal(bin,x<-.5?0:x<0?1:x<.5?2:3);
    assert.equal(shown,+x.toFixed(2)||0);
  }
  // Decimal rounding uses toFixed, including ties where Math.round differs.
  assert.equal(sampler(make({v:fixed(-1.125,2)}))(0).v,-1.13);
});

test('large tables are interned once across distinct programs and sampled by index',()=>{
  const N=50000,rows=Array.from({length:N},(_,i)=>[i,2*i]);
  const steps=[0,N-1].map((x,i)=>({params:{x},nodes:[],derive:{
    p:lookup('x',rows),same:lookup('x',rows.map(r=>[...r])),y:expr.y('p'),changed:i
  }}));
  const deck=normalize({title:'Pool',scenes:[{title:'Table',steps}]});
  assert.equal(deck.bindingTables.length,1);
  assert.equal(deck.programs.length,2);
  for(const p of deck.programs){
    assert.equal(p.ops.filter(op=>op[0]==='lookup').length,1);
    assert.equal(p.names.p,p.names.same);
    assert.ok(JSON.stringify(p).length<500);
  }
  let reads=0;
  const t=deck.bindingTables[0];
  t.rows=new Proxy(t.rows,{get(a,k){if(k!=='length')reads++;return a[k]}});
  const sample=sampler(deck);
  for(let i=0;i<100;i++){
    const at=((i*79)%101)/100;
    assert.equal(sample(at).y,2*Math.floor((N-1)*at));
  }
  assert.equal(reads,200); // One row per program per frame, independent of N.
});

test('the compiler checks every literal, translation, type, arity and display owner',()=>{
  for(const [v,rx] of [
    [lookup('x'),/expects 2/],[lookup('x',[]),/nonempty/],[lookup('x','column'),/array/],
    [lookup('x',[0,1,NaN]),/row 2/],[lookup('x',[0,,2]),/row 1/],
    [lookup('x',[[1,2],[1]]),/matching/],[lookup('x',[[0,1,2,3]]),/vector/],
    [lookup('x',[[0,1],[0,Infinity]]),/row 1/],[lookup('x',[1,()=>2]),/finite/],
    [bucket('x',[1,1]),/strictly increasing/],[bucket('x',[0,-2]),/strictly increasing/],
    [bucket('x',[1,Infinity]),/finite/],[bucket('x',[]),/nonempty/],
    [fixed('x',11),/precision/],[fixed('x',.5),/precision/],[fixed('x','x'),/precision/],
    [choose('x',['ok',{en:'no'}]),/translations/],[choose('x',[42]),/string/],
    [choose('x',['ok',()=>1]),/string/],[paint('x',['none','url(#bad)']),/theme token/],
    [paint('x',['$missing']),/unknown theme token/],[paint('x',[{}]),/color/],
    [lookup([1,2],[1]),/scalar/],[bucket(choose('x',['x']),[0]),/scalar/],
    [expr.mul(paint('x',['#abc']),1),/cannot combine/]
  ])assert.throws(()=>make({bad:v}),rx);
  const label=choose('x',['one','two']),bind={text:label};
  for(const [node,rx] of [
    [text('t',0,0,'',{bind:{text:1}}),/expects text/],
    [text('t',0,0,'',{bind,matchWords:true}),/plain text/],
    [text('t',0,0,'',{bind,inlineMath:true}),/plain text/],
    [numberText('n',0,0,1,{bind}),/plain text/],
    [math('eq',0,0,'1',{bind}),/unsupported field/],
    [line('l',0,0,1,1,{bind:{fill:paint('x',['#fff'])}}),/unsupported field/],
    [circle('c',0,0,1,{bind:{fill:label}}),/expects paint/],
    [circle('c',0,0,1,{bind:{r:label}}),/expects scalar/]
  ])assert.throws(()=>make({},[node]),rx);
});
