import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {renderCache} from '../skills/htmaniml/scripts/lib/render-cache.mjs';

async function fixture(t){
  const cache=await mkdtemp(join(tmpdir(),'htmaniml-cache-'));
  t.after(()=>rm(cache,{recursive:true,force:true}));
  const prior={nodes:[{type:'image',image:0},{type:'text',runs:{en:['x',0],ko:null}}],
    params:{x:0},bindingScene:0,program:0,beats:[{nodes:[]}]};
  const objects=[{mesh:0,batch:0,correspondence:{method:'field',field:0}},
    {mesh:1,correspondence:{method:'radial',a:2,b:3}}];
  const current={nodes:[{type:'math',formulas:{en:1,ko:1}}],
    beats:[{nodes:[{type:'view3d',objects}],at:.4}]};
  const deck={lang:'en',theme:{bg:'#ffffff'},appearance:{},fonts:['font'],
    images:['photo'],formulas:['inline','display','unused'],programs:['program'],batches:['offsets'],
    meshes:['A','B','radial A','radial B'],fields:['field'],scenes:[{steps:[prior]},{steps:[current]}]};
  return {cache,deck,width:640,height:360,fps:8};
}
const frame={scene:1,step:0,t:.5};
function open(options,browser='123',player='code'){
  const html='<script id="motion-data" type="application/json">'+JSON.stringify(options.deck)+'</script>'+player;
  return renderCache({...options,html},browser);
}

test('keys track the two poses, the player, display options and resource contents',async t=>{
  const options=await fixture(t);
  const paint=()=>Buffer.from('fresh');
  await open(options).capture(frame,()=>Buffer.from('original'));
  async function check(cache,expected){
    const result=await cache.capture(frame,paint);
    assert.equal(result.toString(),expected);
  }
  for(const change of [{fps:10},{width:800},{height:540},{lang:'ko'},{theme:'dark'}])
    await check(open({...options,...change}),'fresh');
  await check(open(options,'124'),'fresh');
  await check(open(options,'123','new player'),'fresh');
  for(const [pool,ids] of Object.entries({fonts:[0],images:[0],programs:[0],formulas:[0,1],
    meshes:[0,1,2,3],fields:[0],batches:[0],theme:['bg'],appearance:['ink']})){
    for(const id of ids){
      const edited=structuredClone(options);
      edited.deck[pool][id]='edited';
      await check(open(edited),'fresh');
    }
  }
  const shifted=structuredClone(options);
  shifted.deck.scenes[0].steps[0].layout=[{id:'previous',x:200,children:[]}];
  await check(open(shifted),'fresh');
  // A preceding beat is already over. The current beat is in the sampled step.
  const edited=structuredClone(options);
  edited.deck.scenes[0].steps[0].beats[0].at=.1;
  edited.deck.formulas[2]='unrelated';
  await check(open({...edited,jobs:1,crf:25,hold:300}),'original');
  edited.deck.scenes[1].steps[0].beats[0].at=.6;
  await check(open(edited),'fresh');
});

test('an edited table invalidates only transitions whose programs reference it',async t=>{
  const options=await fixture(t);
  const {deck}=options;
  deck.programs=[{ops:[['input','x'],['lookup',0,{table:1}]]}];
  deck.bindingTables=[{kind:'lookup',rows:[1,2]},{kind:'lookup',rows:[3,4]}];
  await open(options).capture(frame,()=>Buffer.from('original'));
  deck.bindingTables.shift();
  deck.programs[0].ops[1][2].table=0;
  assert.equal((await open(options).capture(frame,()=>assert.fail('renumbered table'))).toString(),'original');
  deck.bindingTables[0].rows[1]=5;
  assert.equal((await open(options).capture(frame,()=>Buffer.from('edited'))).toString(),'edited');
});

test('texture pixels follow the referenced material across pool renumbering',async t=>{
  const options=await fixture(t),{deck}=options;
  const face=deck.scenes[1].steps[0].beats[0].nodes[0].objects[0];
  deck.textures=['unused','checker'];face.texture=1;
  await open(options).capture(frame,()=>Buffer.from('original'));
  deck.textures.shift();face.texture=0;
  assert.equal((await open(options).capture(frame,()=>assert.fail('renumbered texture'))).toString(),'original');
  deck.textures[0]='stripes';
  assert.equal((await open(options).capture(frame,()=>Buffer.from('edited'))).toString(),'edited');
});

test('incomplete or corrupt entries are isolated and repaired one sample at a time',async t=>{
  const options=await fixture(t);
  const cache=open(options);
  await assert.rejects(cache.capture(frame,async()=>{throw Error('interrupted')}),/interrupted/);
  const draw=({t})=>Buffer.from('clock '+t);
  await cache.capture(frame,draw);
  const files=async()=>(await readdir(options.cache,{recursive:true})).filter(f=>f.endsWith('.frame')).map(f=>join(options.cache,f));
  const [first]=await files(),good=await readFile(first);
  await writeFile(first+'.tmp',good);
  const endpoint={...frame,t:1};
  await cache.capture(endpoint,draw);
  const other=(await files()).find(file=>file!==first);
  const damaged=Buffer.from(good);
  damaged[damaged.length-1]^=1;
  for(const bad of [good.subarray(0,20),damaged,await readFile(other)]){
    await writeFile(first,bad);
    const retry=open(options);
    assert.deepEqual(await retry.capture(frame,draw),draw(frame));
    assert.deepEqual(await readFile(first),good);
    assert.deepEqual(await retry.capture({...endpoint,repeat:30},()=>assert.fail('missed endpoint')),draw(endpoint));
    assert.deepEqual(retry.stats,{hits:1,misses:1,reusedSteps:0,renderedSteps:1});
  }
});
