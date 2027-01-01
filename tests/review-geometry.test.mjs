import test from 'node:test';
import assert from 'node:assert/strict';
import {normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {addExpectations} from '../skills/htmaniml/scripts/lib/review-expect.mjs';
import {circle,line,math,tex} from '../skills/htmaniml/scripts/lib/shapes.mjs';

const nodes=[circle('p',300,350,30),line('axis',400,450,800,450),math('eq',900,450,tex`\term{x}{x}^2`)];
const make=expect=>normalize({title:'Test',scenes:[{title:'Test',steps:[{nodes},{nodes,expect}]}]});

test('sample functions at build time and reject malformed references or nonfinite measurements',()=>{
  const deck=make([{target:'p',at:[.75,.25],equals:t=>[100*t,100*t*t]}]);
  assert.deepEqual(deck.scenes[0].steps[1].expect.map(c=>c.equals),[[75,56.25],[25,6.25]]);
  addExpectations(deck,[{scene:1,step:2,target:'axis',at:[.1,.9],anchor:'end',distanceTo:{target:'eq',term:'x'},equals:0}]);
  assert.equal(deck.scenes[0].steps[1].expect.length,4);
  assert.throws(()=>addExpectations(deck,[{scene:1,step:1,target:'p',equals:()=>[0,0]}]),/JSON/);
  for(const [bad,re] of [
    [{at:[]},/fraction/],[{at:[.2,NaN]},/fraction/],[{equals:[1,Infinity]},/finite/],
    [{equals:t=>[t,NaN]},/finite/],[{equals:()=>undefined},/finite/],
    [{distanceTo:'missing',equals:0},/unknown target/],[{distanceTo:'eq',equals:-1},/distance/],
    [{anchor:'end'},/anchor/],[{anchor:'wrong'},/anchor/],[{distanceTo:null,equals:0},/distanceTo/],
    [{distanceTo:{target:'axis',anchor:'end',bogus:true},equals:2},/unknown field/],
    [{distanceTo:{target:'eq',term:'z'},equals:1},/unknown term/],[{object:'ball'},/object/],
    [{visible:false},/separate check/],[{tolerance:-1},/tolerance/]
  ])assert.throws(()=>make([{target:'p',equals:[1,2],...bad}]),re);
});
