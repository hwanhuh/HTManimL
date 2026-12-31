import test from 'node:test';
import assert from 'node:assert/strict';
import {normalize,readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bridge} from '../skills/htmaniml/scripts/lib/staging.mjs';
import {math,tex,circle,link} from '../skills/htmaniml/scripts/lib/shapes.mjs';

const eq=(value,opts)=>math('f',800,300,value,opts);
const compile=(...steps)=>normalize({title:'Terms',scenes:[{title:'Terms',bare:true,steps}]});
const initial={nodes:[eq(tex`2\term{one}{x_1}`)]};
const split={nodes:[eq(tex`\term{a}{x_1}+\term{b}{x_1}`,{termFrom:{a:'one',b:'one'}})]};
const collect={nodes:[eq(tex`2\term{one}{x_1}`,{termFrom:{one:['a','b']}})]};

test('named TeX retains operator spacing, colors and the MathJax layout',()=>{
  const deck=compile({nodes:[
    eq(tex`\frac{x_1+y}{\sqrt{D}}`),
    math('annotated',800,500,tex`\frac{\term{입력}{x_1}\term{plus}{+}\textcolor{#387ac3}{\term{value}{y}}}{\sqrt{D}}`)
  ]});
  const [plain,named]=deck.formulas;
  assert.deepEqual(named.box,plain.box);
  assert.deepEqual(named.terms,['입력','plus','value']);
  const markup=JSON.stringify(named.parts);
  assert.match(markup,/"data-term-id":"입력"/);
  assert.match(markup,/#387ac3/);
  assert.doesNotMatch(markup,/HTManimLTerm/);
  assert.equal(plain.terms,undefined);
  const custom=compile({nodes:[eq(tex`\newcommand{\term}[1]{\mathbf{#1}}\term{x}`)]});
  assert.equal(custom.formulas[0].terms,undefined);
});

test('named correspondences are local to adjacent poses including bridge holds',async()=>{
  const recipe=await readDeck('skills/htmaniml/references/recipes/named-terms.mjs');
  assert.deepEqual(recipe.scenes[0].steps[1].nodes[0].terms,['a','b']);
  const staged=bridge(initial,split,{beats:[{at:.55,take:['f']}]});
  const {scenes}=compile(initial,staged,collect);
  const [,step]=scenes[0].steps;
  assert.deepEqual(step.beats[0].nodes[0].termFrom,{a:'one',b:'one'});
  assert.equal(step.nodes[0].termFrom,undefined);
  assert.doesNotThrow(()=>compile(initial,{...collect,beats:[{...split,at:.5}]}));
});

test('reject ambiguous, unprinted, unbound and malformed names early',()=>{
  const bad=(value,options)=>()=>compile(initial,{nodes:[eq(value,options)]});
  assert.throws(bad(tex`\term{a}{x}+\term{a}{x}`),/duplicate term a/);
  assert.throws(bad(tex`\term{a}{x+\term{b}{y}}`),/nested term/);
  assert.throws(bad(tex`x+\term{a}{\,}`),/no printed marks/);
  assert.throws(bad(tex`\term{two words}{x}`),/valid name/);
  assert.throws(bad(tex`\term{missing}`),/expected.*term/);
  assert.throws(bad(tex`\term{a}{x}`,{termFrom:{b:'one'}}),/unknown destination term b/);
  assert.throws(bad(tex`\term{a}{x}`,{termFrom:{a:'gone'}}),/unknown source term gone/);
  assert.throws(bad(tex`\term{a}{x}`,{termFrom:{a:['one','one']}}),/distinct source/);
  assert.throws(bad(tex`\term{a}{x}`,{termFrom:{a:'one'},morph:false}),/needs an animated/);
  assert.throws(()=>compile(split),/needs an animated/);
  assert.throws(()=>normalize({title:'T',languages:['en','ko'],scenes:[{title:'t',steps:[
    {nodes:[eq({en:tex`\term{label}{x}`,ko:'x'})]}]}]}),/same term names/);
});

test('link and pin validation covers terms, camera spaces and dependency cycles',()=>{
  const dot=circle('d',0,0,7),wire=opts=>link('route','d','f',opts);
  const pin=term=>({...dot,pin:{math:'f',term}});
  const withMarks=(...nodes)=>()=>compile({nodes:[...initial.nodes,...nodes]});
  assert.doesNotThrow(withMarks(pin('one'),wire({targetTerm:'one'})));
  assert.throws(withMarks(dot,wire({targetTerm:'other'})),/unknown targetTerm/);
  assert.throws(withMarks(dot,wire({sourceTerm:'one'})),/unknown sourceTerm/);
  assert.throws(withMarks(pin('other')),/unknown math pin/);
  assert.throws(withMarks({...pin('one'),fixed:true}),/camera space/);
  assert.throws(()=>compile({nodes:[eq(tex`\term{one}{x}`,{follow:'route'}),pin('one'),wire({})]}),/cyclic/);
});
