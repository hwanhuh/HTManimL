import test from 'node:test';
import assert from 'node:assert/strict';
import {normalize,readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {math,tex,numberText} from '../skills/htmaniml/scripts/lib/shapes.mjs';
import {view3d,box3d} from '../skills/htmaniml/scripts/lib/space.mjs';
import {audit} from '../skills/htmaniml/scripts/lib/continuity.mjs';

const compile=nodes=>normalize({title:'Notation',scenes:[{title:'Demo',steps:[{nodes}]}]});
test('stretchable braces retain clipped numeric viewports',()=>{
  const {formulas}=compile([math('byte',500,300,
    tex`\underbrace{\mathtt{0x3C}}_{8\;\mathrm{bits}}\longrightarrow\underbrace{\mathtt{000}}_{3\;\mathrm{bits}}`)]);
  const views=[];
  function walk([tag,attrs,children]){
    if(tag==='svg')views.push(attrs.viewBox);
    for(const child of children)if(Array.isArray(child))walk(child);
  }
  formulas[0].parts.forEach(walk);
  assert.ok(views.length>0);
  assert.ok(views.every(v=>v.split(' ').length===4&&v.split(' ').every(x=>Number.isFinite(+x))));
});
test('a live reading requires a camera and valid quantity',()=>{
  const view=view3d('studio',0,0,800,480,{objects:[box3d('cube',[0,0,0],1)]});
  const reading=(property,points)=>numberText('n',10,10,1,{readout:{view:'studio',property,points}});
  assert.throws(()=>compile([reading('distance')]),/readout/);
  assert.throws(()=>compile([view,reading('angle')]),/readout/);
  assert.throws(()=>compile([view,reading('heightPercent',[[0,0],[1,1]])]),/two world points/);
  assert.doesNotThrow(()=>compile([view,reading('heightPercent',[[0,0,0],[0,1,0]])]));
});
test('the two directing studies build from the skill and keep a common subject',async()=>{
  for(const name of ['focus','unpack']){
    const d=await readDeck('skills/htmaniml/references/recipes/'+name+'.mjs');
    assert.deepEqual(d.languages,['en','ko']);
    assert.ok(d.scenes[0].steps[1].score.rows.length>0);
    assert.ok(audit(d.scenes)[0].segments.every(b=>b.shared.length>0));
  }
});
