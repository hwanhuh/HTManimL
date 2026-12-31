import test from 'node:test';
import assert from 'node:assert/strict';
import {normalize,readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {mesh3d,view3d} from '../skills/htmaniml/scripts/lib/space.mjs';
import {fromThree,threeCore} from '../skills/htmaniml/scripts/lib/three.mjs';
import {bridge} from '../skills/htmaniml/scripts/lib/staging.mjs';
import {snapshotRotation,rotate} from '../skills/htmaniml/assets/projection.mjs';

const compile=object=>normalize({title:'Probe',scenes:[{title:'Pose',bare:true,
  steps:[{nodes:[view3d('v',0,0,700,700,{camera:{fit:true},objects:[object]})]}]}]});
const positions=[-1,-1,0,1,-1,0,1,1,0,-1,1,0];
test('ordered face loops hide only the generated diagonal and preserve source order',async()=>{
  const model=compile(mesh3d('f',{positions,faces:[[0,1,2,3],[0,1,2]]},{wire:true}));
  assert.deepEqual(model.meshes[0].indices,[0,1,2,0,2,3,0,1,2]);
  assert.deepEqual(model.meshes[0].edges,[5,3,7]);
  for(const f of [[0,1],[1,0,0],[0,2,4],[0,1,2,3,4]])
    assert.throws(()=>compile(mesh3d('f',{positions,faces:[f]})),/face|indices/);
  assert.throws(()=>compile(mesh3d('f',{positions,faces:[],indices:[0,1,2]})),/either/);
  assert.throws(()=>compile(mesh3d('f',{positions,indices:[0,1,2]},{wireWidth:-1})),/wireWidth/);
  const study=await readDeck('skills/htmaniml/references/recipes/edges.mjs');
  const [before,after]=study.meshes.slice(-2);
  assert.deepEqual(before.indices,after.indices);
  assert.deepEqual(before.vertices,after.vertices);
  assert.equal(after.edges.filter(e=>e===5).length,24);
});
test('fit ignores vertices outside the actual Three.js draw range',()=>{
  const T=threeCore();
  const camera=(unused,indexed)=>{
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute([...positions.slice(0,9),unused,0,0],3));
    if(indexed)g.setIndex([3,2,1,0,1,2]);
    g.setDrawRange(indexed?3:0,3);
    return compile(fromThree('f',g)).scenes[0].steps[0].nodes[0].camera;
  };
  for(const indexed of [true,false])assert.deepEqual(camera(0,indexed),camera(1000,indexed));
});
test('Three.js snapshot interpolation follows the short arc even across a pole',()=>{
  const T=threeCore();
  for(const vector of [[0,0,180],[29,90,42],[57,-90,-11],[0,0,0]]){
    const pose=delta=>new T.Quaternion().setFromEuler(new T.Euler(...vector.map((k,i)=>(k+(i===2?delta:0))*Math.PI/180),'ZYX'));
    const a=pose(-1),b=pose(1),v=snapshotRotation(a.toArray(),b.toArray().map(k=>-k),.5);
    const matrix=new T.Matrix3().setFromMatrix4(new T.Matrix4().makeRotationFromQuaternion(pose(0))).toArray();
    rotate(v).forEach((x,i)=>assert.ok(Math.abs(x-matrix[i])<1e-6));
  }
});
test('a bridge runs travel instructions once without mutating a shared author pose',()=>{
  const mark={id:'v',via:[8,9],delay:.2,camera:{target:'m',turns:1,keyframes:[{at:.5,yaw:26}]}};
  const source={nodes:[mark]},dest={nodes:[{...mark,via:[1,2]}]};
  const out=bridge(source,dest,{beats:[{at:.2,keep:['v']},{at:.4,take:['v']},{at:.6,take:['v']}]});
  for(const pose of [out.beats[0],out.beats[2],out])assert.deepEqual(pose.nodes[0],{id:'v',camera:{target:'m'}});
  assert.deepEqual(out.beats[1].nodes[0].via,[1,2]);
  assert.equal(mark.camera.turns,1);
});
