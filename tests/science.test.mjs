import test from 'node:test';
import assert from 'node:assert/strict';
import {normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {math,tex,text} from '../skills/htmaniml/scripts/lib/shapes.mjs';
import {view3d,mesh3d,box3d,sphere3d,surface3d,rod3d} from '../skills/htmaniml/scripts/lib/space.mjs';
const build=(...frames)=>normalize({languages:['en','ko'],title:'Formula',scenes:[
  {title:'Math',steps:frames.map(nodes=>({nodes}))}
]});
const panel=(...objects)=>view3d('graph',0,0,800,600,{objects});
test('inline SVG keeps both sides of every operator, including localized and standalone math',()=>{
  const deck=build([
    text('sentence',30,70,{ko:'$y^2=4px$에서 $AF<2p$',en:'Given $x+y=z$ and $BF=8BC=16t$'},{inlineMath:true}),
    math('small',30,130,tex`\theta=\angle BAH`,{display:false}),
    math('fraction',30,210,tex`\frac{a}{b}`,{display:false}),
    math('large',30,320,tex`\frac{a}{b}`)
  ]);
  const [sentence,small,fraction,large]=deck.scenes[0].steps[0].nodes;
  const glyphs=index=>{
    const codes=[];
    function read(part){
      if(typeof part==='string')return;
      if(part[1]['data-c'])codes.push(parseInt(part[1]['data-c'],16));
      part[2].forEach(read);
    }
    deck.formulas[index].parts.forEach(read);
    return String.fromCodePoint(...codes).normalize('NFKC');
  };
  const runs=lang=>sentence.runs[lang].filter(Number.isInteger).map(glyphs);
  assert.deepEqual(runs('ko'),['y2=4px','AF<2p']);
  assert.deepEqual(runs('en'),['x+y=z','BF=8BC=16t']);
  assert.equal(glyphs(small.formulas.en),'θ=∠BAH');
  assert.ok(deck.formulas[fraction.formulas.en].box[3]<deck.formulas[large.formulas.en].box[3]);
});
test('compile TeX and AMS math once per formula across languages and steps',async()=>{
  const source=tex`\begin{aligned}m'&=\max(m,\max_{i\in B}s_i)\\ \alpha&=\exp(m-m')\end{aligned}`;
  const eq=math('maximum',500,300,source);
  const A=math('A',400,150,{en:tex`\begin{bmatrix}1&2\\3&4\end{bmatrix}`,
    ko:tex`\color{#ffa055}{\frac{\mathbf q^\top \mathbf k}{\sqrt{d}}}`});
  const deck=build([eq,A],[{...eq,x:810},A]);
  assert.equal(deck.formulas.length,3);
  for(const f of deck.formulas){
    assert.ok(f.box[2]>0&&f.box[3]>0);
    assert.match(JSON.stringify(f.parts),/"path"/);
  }
  const doc=await bundle(deck);
  assert.ok(!doc.includes('function createSpace('));
  assert.doesNotMatch(doc,/mathjax\.cjs|<script src=/);
  assert.throws(()=>build([math('broken',20,20,tex`\missingcontrol`)]),/broken.*LaTeX/);
  assert.throws(()=>build([math('bad',10,10,tex`\href{https://example.com}{x}`)]),/LaTeX/);
});
test('3D mesh resources deduplicate between steps and retain different poses',async()=>{
  const box=box3d('a',[0,0,0],[1,2,3]);
  const field=()=>surface3d('f',(u,v)=>[u,u*v,v],{uSteps:3,vSteps:5,colorAt:(u,v)=>v<.5?'$accent':'#ff0'});
  const d=build([panel(box,field())],[panel({...box,rotation:[0,90,0]},field(),sphere3d('b',[1,0,1],.12))]);
  assert.equal(d.meshes.length,3);
  assert.equal(d.meshes[1].indices.length,3*5*6);
  assert.equal(d.meshes[1].vertices.length,4*6*11);
  assert.deepEqual(d.scenes[0].steps[1].nodes[0].objects[0].rotation,[0,90,0]);
  assert.match(await bundle(d),/function createSpace\(/);
  assert.deepEqual(rod3d('up',[0,-1,0],[0,4,0],.1).scale,[.1,5,.1]);
});
test('reject malformed mesh indices, duplicate IDs, degenerate transforms and invalid camera settings',()=>{
  const a=box3d('a',[0,0,0],1);
  assert.throws(()=>build([panel(a,a)]),/duplicate 3D/);
  assert.throws(()=>build([panel({...a,position:[NaN,0,1]})]),/invalid transform/);
  assert.throws(()=>build([{...panel(a),camera:{distance:-1}}]),/invalid camera/);
  assert.throws(()=>build([panel(mesh3d('x',{positions:[0,0,0,1,0,0,1,1,1],indices:[0,1,3]}))]),/indices/);
  assert.throws(()=>surface3d('bad',(u,v)=>[u,Infinity,v]),/finite/);
});
