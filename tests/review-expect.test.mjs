import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalize,readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {addExpectations} from '../skills/htmaniml/scripts/lib/review-expect.mjs';
import {trackGaps} from '../skills/htmaniml/scripts/lib/timeline.mjs';
import {circle,text} from '../skills/htmaniml/scripts/lib/shapes.mjs';

const nodes=[circle('a',300,350,30),text('n',500,400,'42')];
const make=changes=>normalize({title:'Test',languages:['en','ko'],scenes:[
  {title:'Test',steps:[{nodes},{nodes,duration:2600,...changes}]}
]});

test('authored expectations catch invalid click times, IDs and fields at build time',()=>{
  const checks=[{target:'n',at:.3,equals:42,tolerance:.1},{target:'n',after:'a',minHeight:15},
    {target:'n',contains:{en:'42',ko:'42'}}];
  const deck=make({expect:checks});
  assert.equal(deck.scenes[0].steps[1].expect[1].at,1);
  for(const [bad,re] of [
    [{target:'no'},/unknown target/],[{target:'a',after:'a'},/after/],
    [{target:'a',at:1.2},/fraction/],[{target:'n',at:-.1},/fraction/],
    [{target:'n',equals:'42',tolerance:1},/tolerance/],
    [{target:'n',contains:{en:'42'}},/translations/],[{target:'n',minHeight:-1},/minHeight/],
    [{target:'n',visible:false,equals:'42'},/separate check/],[{target:'n',value:42},/unknown field/],
    [{target:'a',contains:'42'},/text or math/]
  ])assert.throws(()=>make({expect:[bad]}),re);
  assert.throws(()=>make({beats:[{at:.4,nodes,expect:checks}]}),/expect/);
  assert.throws(()=>make({duration:0,expect:checks}),/animated/);
  assert.throws(()=>addExpectations(deck,[{scene:0,step:2,target:'n'}]),/one-based/);
  assert.throws(()=>addExpectations(deck,[{scene:1,step:1,target:'n',at:.5}]),/animated/);
  addExpectations(deck,[{scene:1,step:2,target:'n',equals:'42'}]);
  assert.equal(deck.scenes[0].steps[1].expect.length,4);
});

test('the score distinguishes grouped targets and reports only uncovered explicit intervals',()=>{
  const schedule={tracks:[{target:['a','n'],from:0,to:500,label:'Focus'}]};
  const score=make({timeline:schedule}).scenes[0].steps[1].score;
  assert.deepEqual(score.rows.map(r=>[r.id,r.label,r.channel]),[['a','Focus','all'],['n','Focus','all']]);
  assert.deepEqual(score.gaps,[{start:500,end:2600}]);
  const hold={id:'a',keys:[[0,0],[250,1],[1750,1],[2200,0]]};
  assert.deepEqual(trackGaps([hold],2200),[{start:250,end:1750}]);
  assert.deepEqual(trackGaps([hold,{id:'n',keys:[[100,0],[1800,1]]}],2200),[]);
  const implicit=make({beats:[{at:.5,nodes}],timeline:{tracks:[{target:'n'}]}});
  assert.equal(implicit.scenes[0].steps[1].score.gaps,undefined);
});

test('the BF16 example retains the definition and checks the displayed frequencies and result order',async()=>{
  const deck=await readDeck('skills/htmaniml/references/recipes/bf16.mjs');
  const [a,b]=deck.scenes[2].steps,find=(p,id)=>p.nodes.find(n=>n.id===id);
  const parallel=await readDeck('skills/htmaniml/references/recipes/bf16-together.mjs');
  const both=parallel.scenes[2].steps[1];
  assert.equal(b.duration,both.duration);
  assert.deepEqual(both.nodes,b.nodes);
  assert.notDeepEqual(both.score,b.score);
  assert.deepEqual(find(a,'definition'),find(b,'definition'));
  assert.equal(find(deck.scenes[1].steps[0],'countE0').value,'6/8');
  assert.match(find(b,'evalE').value,/0\.81$/);
  assert.deepEqual(b.expect.filter(r=>r.after).map(r=>[r.after,r.target]),[['evalE','evalF'],['evalF','@caption']]);
  assert.deepEqual(deck.scenes.flatMap(s=>s.steps.filter(step=>step.score?.gaps)),[]);
});

test('draw completion requires a trace and a distinct ordered result',()=>{
  for(const [rule,re] of [
    [{target:'n',afterDraw:'a'},/polyline or link/],
    [{target:'n',afterDraw:'a',after:'a'},/either after or afterDraw/],
    [{target:'n',afterDraw:'a',visible:false},/hidden content/]
  ])assert.throws(()=>make({expect:[rule]}),re);
});
