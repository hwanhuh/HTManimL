import test from 'node:test';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {box3d,points3d,project3d,vectors3d,view3d} from '../skills/htmaniml/scripts/lib/space.mjs';
import {circle} from '../skills/htmaniml/scripts/lib/shapes.mjs';

const row=[1,2,3],zero=[0,0,0];
const panel=(objects,camera)=>view3d('view',200,150,1200,600,{objects,camera});
const build=(...views)=>normalize({title:'Samples',scenes:[{title:'Follow',bare:true,
  steps:views.map(view=>({nodes:[view]}))}]});
const pin=point=>circle('mark',0,0,8,{pin:{view:'view',point}});
const cloud=points3d('cloud',new Float32Array([...zero,...row]));
const arrows=vectors3d('arrows',[zero,row],[row,[2,4,6]]);

test('packed xyz and segment buffers work with static instances, fitting and indexed points',()=>{
  const objects=[cloud,arrows];
  const view=panel(objects,{fit:true});
  const focused=panel(objects,{track:{object:'arrows',index:1,end:'to'}});
  const boxes=Array.from({length:36},(_,i)=>box3d('b'+i,[i,0,0],1));
  const deck=build(view,focused,panel([...objects,...boxes]));
  const [a,b,c]=deck.scenes[0].steps.map(s=>s.nodes[0]);
  assert.deepEqual(a.camera.target,row);
  assert.deepEqual(b.camera.target,[2,4,6]);
  assert.deepEqual(project3d(view,{object:'cloud',index:1}),[800,450]);
  assert.equal(deck.batches.length,3);
  assert.equal(deck.meshes.length,1);
  assert.deepEqual(c.objects.map(o=>o.count),[2,2,36]);
  assert.deepEqual(c.objects.map(o=>o.batch),[0,1,2]);
  assert.equal(Buffer.from(deck.batches[0],'base64').length,24);
  const data=Buffer.from(deck.batches[1],'base64');
  assert.deepEqual(Array.from({length:12},(_,i)=>data.readFloatLE(i*4)),[...zero,...row,...row,2,4,6]);
  assert.ok(!('positions' in a.objects[0]));
});

test('batch topology, coordinate precision, unsupported transforms and anchor validation',()=>{
  for(const renderScale of [NaN,0,-1,'1'])
    assert.throws(()=>build({...panel([cloud]),renderScale}),/renderScale/);
  for(const o of [points3d('p',[]),points3d('p',[1,2]),points3d('p',[1,2,1e40]),
    points3d('p',[[2,3,4],[1,2]]),points3d('p',row,{size:0}),points3d('p',row,{scale:2}),
    vectors3d('v',row,[1,2,NaN]),vectors3d('v',[row,row],[zero]),vectors3d('v',row,row,{width:-1})])
    assert.throws(()=>build(panel([o])),/expected|unsupported/);
  for(const next of [points3d('cloud',row),vectors3d('cloud',[row,row],[row,row]),box3d('cloud',row,1)])
    assert.throws(()=>build(panel([cloud]),panel([next])),/matching kinds and row counts/);
  for(const point of ['arrows',{object:'arrows',index:0},{object:'arrows',index:2,end:'to'},
    {object:'cloud',index:0,end:'from'},{object:'cloud',index:-1},{object:'cloud',index:1,extra:0}]){
    const view=panel([cloud,arrows]);
    assert.throws(()=>normalize({title:'Track',scenes:[{title:'Index',steps:[{nodes:[view,pin(point)]}]}]}),
      /valid batch index/);
  }
});

test('large point queues preserve exact depth and insertion order across paints',async()=>{
  const source=await readFile(new URL('../skills/htmaniml/assets/glyphs.js',import.meta.url),'utf8');
  const queue=vm.runInNewContext(source+'\npointQueue()');
  for(const n of [4097,0,3,8191]){
    const expected=[],actual=[];
    const ctx={fillRect(x,y,w,h){actual.push([this.fillStyle,x,y,w,h])}};
    queue.reset(2); // Force growth as mesh faces and clouds are added.
    for(let i=0;i<n;i++){
      const d=[1,1+Number.EPSILON,1-Number.EPSILON,1,2**(i%21-10)][i%5];
      const color=i%3?'red':'blue';
      if(i%7){
        queue.point(d,i+.5,-i+.5,1,color);
        expected.push([d,[color,i,-i,1,1]]);
      }else{
        queue.push([d,i]);
        expected.push([d,i]);
      }
    }
    for(const [,i] of queue.paintPoints(ctx)){ctx.fillStyle='green';actual.push(i)}
    assert.deepEqual(actual,expected.sort((a,b)=>b[0]-a[0]).map(row=>row[1]));
  }
});
