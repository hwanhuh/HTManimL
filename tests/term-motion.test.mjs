import test from 'node:test';
import assert from 'node:assert/strict';
import {normalize,readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {sharedSubjects} from '../skills/htmaniml/scripts/lib/continuity.mjs';
import {clocksFor} from '../skills/htmaniml/assets/clock.mjs';
import {math,tex,circle} from '../skills/htmaniml/scripts/lib/shapes.mjs';

const formula=opts=>math('sum',800,620,tex`\frac{\term{a}{x_1}+\term{b}{x_1}}{\term{d}{d}}`,opts);
const source=(id,opts)=>math(id,300,300,tex`\term{num}{x_1}`,opts);
const left={math:'left',term:'num'},right={math:'right',term:'num'};
const from={a:left,b:right},terms={target:'sum',channel:'terms'};
const prior={nodes:[source('left'),source('right'),formula({hiddenTerms:['a','b']})]};
const build=(last,first=prior)=>normalize({title:'Terms',scenes:[{title:'Terms',bare:true,
  steps:[first,{duration:2000,...last}]}]}).scenes[0].steps;
const arrival=(opts={},tracks)=>build({nodes:[formula({termFrom:from,...opts})],timeline:tracks&&{tracks}})[1];

test('terms use the segment clock, independent stagger, keys, term paths and inspector rows',async()=>{
  const recipe=await readDeck('skills/htmaniml/references/recipes/fractions.mjs');
  const [start,end]=recipe.scenes[0].steps.map(s=>s.nodes.find(n=>n.id==='result'));
  assert.deepEqual(start.formulas,end.formulas);
  assert.deepEqual(start.hiddenTerms,['a','join','b']);
  const [,step]=build({beats:[{...prior,at:.25}],nodes:[formula({termFrom:from})],
    timeline:{cues:{begin:100},tracks:[{...terms,terms:['a','b'],from:'begin',to:700,stagger:700,
      keys:[[300,.5],[500,.5]],ease:'linear',via:[730,200]}, {target:'sum',from:800}]}});
  const clock=clocksFor(step.timeline,'sum');
  assert.equal(clock('terms',.2,0,'a'),.5);
  assert.equal(clock('terms',.2,0,'b'),0);
  assert.equal(clock('all',.2,.7),0);
  assert.equal(clock('terms',.7,0,'a'),1);
  assert.equal(clock('terms',.7,0,'b'),.5);
  assert.equal(clock('terms',.7,.4,'d'),.4);
  assert.deepEqual(step.score.rows.slice(0,2).map(r=>[r.term,r.via,r.keys[0][0],r.keys.at(-1)[0]]),
    [['a',[730,200],600,1200],['b',[730,200],1300,1900]]);
});

test('cross-formula transfers use the immediately preceding pose and may be the only continuity',()=>{
  const [a,b]=build({nodes:[formula({termFrom:from})]},{nodes:[source('left'),source('right')]});
  assert.ok(sharedSubjects(a,b).length);
  assert.doesNotThrow(()=>arrival({termFrom:{a:[left,right],b:left}}));
  assert.throws(()=>build({beats:[{at:.25,nodes:[source('left')]}],
    nodes:[formula({termFrom:from})]}),/unknown source formula right/);
  assert.throws(()=>build({duration:0,nodes:[formula({termFrom:from})]}),/needs an animated/);
  assert.throws(()=>build({transition:'dissolve',transitionReason:'New topic',nodes:[formula({termFrom:from})]}),/needs an animated/);
  assert.throws(()=>build({nodes:[formula({termFrom:{a:left}})]},{nodes:[source('left',{fixed:true})]}),/camera space/);
  assert.throws(()=>build({nodes:[formula({termFrom:{a:left}})]},{nodes:[circle('left',100,100,10)]}),/unknown source formula/);
});

test('reject unknown, ambiguous, hidden or malformed terms and invalid path or clock declarations',()=>{
  for(const [opts,pattern] of [
    [{termFrom:{a:[left,{...left}]}},/distinct source/],
    [{termFrom:{a:{math:'left',term:'absent'}}},/unknown source term absent/],
    [{termFrom:{a:{math:'left'}}},/source term name/],
    [{termFrom:{a:{...left,wrong:true}}},/source term name/],
    [{termFrom:{a:'a'}},/hidden source/],
    [{hiddenTerms:['a']},/hidden destination/],
    [{hiddenTerms:['missing']},/hiddenTerms/],
    [{hiddenTerms:['d','d']},/hiddenTerms/],
    [{morph:false},/needs an animated/]
  ])assert.throws(()=>arrival(opts),pattern);
  for(const [track,pattern] of [
    [{terms:'missing'},/unknown destination term/],
    [{terms:[]},/select one or more/],
    [{terms:['a','a']},/conflicting/],
    [{terms:'a',via:[100,NaN]},/via must be a point/],
    [{terms:'a',via:[100]},/via must be a point/],
    [{terms:'a',channel:'opacity'},/require the terms channel/],
    [{terms:'a',objects:'a'},/object selection/],
    [{terms:['a','b'],stagger:100},/fit within/]
  ])assert.throws(()=>arrival({},[{...terms,...track}]),pattern);
  assert.throws(()=>arrival({termFrom:undefined},[{...terms,terms:'a',via:[1,2]}]),/visible source/);
  assert.throws(()=>build({nodes:[formula({morph:false})],timeline:{tracks:[{...terms,terms:'a'}]}}),/animated destination/);
});
