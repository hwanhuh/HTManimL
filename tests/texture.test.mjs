import test from 'node:test';
import assert from 'node:assert/strict';
import {normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {mesh3d,view3d,surface3d,texture3d} from '../skills/htmaniml/scripts/lib/space.mjs';

const geometry={positions:[-1,-1,0,1,-1,0,1,1,0],uv:[0,0,1,0,1,1],indices:[0,1,2]};
const compile=(...items)=>normalize({title:'Test',scenes:[{title:'Test',steps:items.map(object=>
  ({nodes:[view3d('window',0,0,600,500,{objects:[object]})]}))}]});
const model=options=>mesh3d('face',geometry,options);

test('texture3d samples texel centers once and pools identical indexed and parametric maps',async()=>{
  const texture=texture3d(2,1,(u,v,i,j)=>{
    assert.equal(v,.5);assert.equal(j,0);assert.equal(u,i/2+.25);
    return i===0?'#12ab34':[21,22,23,0];
  });
  const data=compile(model({texture}),surface3d('sheet',(u,v)=>[u,v,0],{
    uSteps:2,vSteps:1,texture:{...texture,rgba:[...texture.rgba]},uvClip:[.1,0,.6,1]}));
  assert.deepEqual([...Buffer.from(data.textures[0].data,'base64')],[18,171,52,255,21,22,23,0]);
  assert.equal(data.textures.length,1);
  const [a,b]=data.scenes[0].steps.map(s=>s.nodes[0].objects[0]);
  assert.equal(a.texture,0);assert.equal(b.texture,0);
  assert.equal(a.color,'#ffffff');
  assert.deepEqual(a.uvClip,[0,0,1,1]);
  assert.deepEqual(b.uvClip,[.1,0,.6,1]);
  assert.equal(compile(model({uvClip:[.1,0,.1,1]})).textures[0].width,1);
  assert.doesNotMatch(await bundle(compile(model())),/function createTextures/);
});

test('reject missing UVs, invalid pixel data, malformed windows and automatic remeshing',()=>{
  const texture=texture3d(1,1,()=>'#aabbcc');
  for(const [w,h] of [[0,1],[1,1025],[1.5,1]])
    assert.throws(()=>texture3d(w,h,()=>null),/width and height/);
  for(const rgba of [[0,0,0,128],[1,2,3],[0,-5,0,255],[1,0,.1,0],[,1,1,0]])
    assert.throws(()=>compile(model({texture:{...texture,rgba}})),/RGBA|alpha/);
  assert.throws(()=>texture3d(1,1,()=>[999,0,0,255]),/RGBA/);
  assert.throws(()=>compile(mesh3d('face',{...geometry,uv:undefined},{texture})),/UV coordinates/);
  for(const uvClip of [[0,0,1],null,[.9,0,.2,1],[0,.9,1,.5],[-1,0,1,1],[0,0,1,2],[0,0,1,NaN]])
    assert.throws(()=>compile(model({uvClip})),/uvClip/);
  assert.throws(()=>compile(model({texture}),mesh3d('face','sphere',{morph:'auto'})),/indexed morph/);
});
