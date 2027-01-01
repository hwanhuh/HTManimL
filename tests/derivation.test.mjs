import test from 'node:test';
import assert from 'node:assert/strict';
import {normalize,readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {alignTerms} from '../skills/htmaniml/scripts/lib/staging.mjs';
import {math,tex,text} from '../skills/htmaniml/scripts/lib/shapes.mjs';
import {clocksFor} from '../skills/htmaniml/assets/clock.mjs';

const first=math('a',0,0,tex`x\term{eq}{=}3`);
const second=math('b',0,0,tex`2x\term{is}{=}6`);
const make=(nodes,track={})=>normalize({title:'x',scenes:[{title:'x',bare:true,
  steps:[{nodes:[first]},{duration:1200,nodes,timeline:{cues:{go:200},tracks:[
    {target:'a',channel:'terms',terms:'eq',from:'go+100',...track}
  ]}}]}]}).scenes[0].steps[1];

test('aligned equations preserve IDs and resolve measured named terms before stacking',async()=>{
  const lines=alignTerms('result',[first,second],{term:['eq','is'],gap:26,x:300,y:400});
  const step=make(lines,{swing:14,pivot:[220,420],duration:500,ease:'linear'});
  assert.deepEqual(step.nodes.map(n=>n.id),['a','b']);
  const row=step.score.rows[0];
  assert.deepEqual(row.pivot,[220,420]);assert.equal(row.swing,14);
  assert.deepEqual(row.keys,[[300,0],[800,1]]);
  assert.equal(clocksFor(step.timeline,'a')('terms',550/1200,0,'eq'),.5);
  assert.equal(first.place2d,undefined);
  const deck=await readDeck('skills/htmaniml/references/recipes/derivation.mjs');
  const [a,b]=deck.scenes[0].steps[1].timeline.tracks;
  assert.deepEqual([a.keys[0][0],a.keys[1][0],b.keys[0][0],b.keys[1][0]],[80,1120,790,1830]);
});

test('reject missing relations, invalid timing windows and rotations that lack an origin',()=>{
  assert.throws(()=>alignTerms('bad',[]),/math rows/);
  assert.throws(()=>alignTerms('bad',[text('t',0,0,'=')]),/math rows/);
  assert.throws(()=>alignTerms('bad',[first,second],{term:['eq']}),/one term name/);
  assert.throws(()=>alignTerms('bad',[first],{gap:-1}),/nonnegative gap/);
  assert.throws(()=>make(alignTerms('bad',[first,second])),/unknown or hidden term/);
  for(const [opts,rx] of [
    [{duration:0},/positive/],[{duration:300,to:600},/cannot be combined/],[{duration:1100},/fit within/],
    [{swing:NaN},/finite degrees/],[{pivot:[1,2]},/pivot needs swing/],
    [{swing:15,pivot:[0]},/point/],[{swing:33,terms:undefined,channel:'all'},/terms channel/]
  ])assert.throws(()=>make([first],opts),rx);
  assert.throws(()=>make([{...first,hiddenTerms:['eq']}],{swing:5}),/visible source/);
});
