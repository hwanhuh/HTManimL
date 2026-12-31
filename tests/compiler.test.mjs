import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {rect,circle,text,link,path} from '../skills/htmaniml/scripts/lib/shapes.mjs';

const box=rect('box',1,2,3,4);
const talk=(...steps)=>({title:'Example',scenes:[{title:'Claim',steps}]});
const check=(...nodes)=>normalize(talk({nodes}));
test('normalizes nested drawings, theme colors and translated headers',()=>{
  const raw=talk({nodes:[[box,null],false,text('value',0,0,42,{fill:'#abc'})]});
  raw.languages=['ko','en'];
  raw.scenes[0].title={ko:'제목',en:'Title'};
  const deck=normalize(raw,'en');
  const nodes=deck.scenes[0].steps[0].nodes;
  assert.equal(nodes[1].fill,'#aabbcc');
  assert.equal(nodes[1].value,'42');
  assert.equal(nodes.at(-1).value.ko,'제목');
  assert.equal(deck.lang,'en');
  assert.equal(box.fill,undefined);
  delete raw.scenes[0].title.ko;
  assert.throws(()=>normalize(raw),/translations/);
});
test('rejects ambiguous identities, endpoints, paths and geometry before building',()=>{
  assert.throws(()=>check(box,box),/duplicate node/);
  assert.throws(()=>check({...box,x:NaN}),/finite/);
  assert.throws(()=>check({...box,pivot:[1]}),/pivot/);
  assert.throws(()=>check({...box,delay:.8,span:.4}),/timing/);
  assert.throws(()=>check(box,link('wire','box','missing')),/missing endpoint/);
  assert.throws(()=>check(path('bad','M')),/SVG path/);
  assert.throws(()=>normalize(talk({nodes:[box]},{nodes:[circle('box',0,0,5)]})),/changed type/);
});
test('intermediate poses validate split and merge references in temporal order',()=>{
  const dot=circle('dot',30,20,4,{enterFrom:'box',exitTo:'output'});
  const before={nodes:[box]}, after={nodes:[{...box,id:'output'}],beats:[{at:.3,nodes:[dot]}]};
  const steps=normalize(talk(before,after)).scenes[0].steps;
  assert.equal(steps.length,2);
  assert.equal(steps[1].beats[0].nodes[0].id,'dot');
  assert.throws(()=>normalize(talk(before,{...after,nodes:[]})),/unknown exitTo/);
  assert.throws(()=>normalize(talk(after)),/preceding step/);
  for(const times of [[0],[1],[.7,.5],[.5,.5]]){
    assert.throws(()=>normalize(talk(before,{nodes:[],beats:times.map(at=>({at,nodes:[]}))})),/increase strictly/);
  }
});
test('embedded content cannot close the data script or title',async()=>{
  const value='</title></script><script>globalThis.leaked=true</script>';
  const deck=normalize({...talk({nodes:[text('a',20,20,value)]}),title:value});
  const doc=await bundle(deck);
  assert.equal(doc.includes(value),false);
  const data=JSON.parse(doc.match(/id="motion-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(data.title,value);
  assert.equal((doc.match(/<script[ >]/g)||[]).length,2);
  assert.doesNotMatch(doc,/<(?:script|link|img)\s[^>]*(?:src|href)=/);
});
