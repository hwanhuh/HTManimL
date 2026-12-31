import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {normalize,readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {view3d,box3d,dollyZoom} from '../skills/htmaniml/scripts/lib/space.mjs';
import {threeCore,fromThree} from '../skills/htmaniml/scripts/lib/three.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';

const cameraPath=vm.runInNewContext(await readFile('skills/htmaniml/assets/camera.js','utf8')+'\ncameraPath');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
function shot(camera,objects=[box3d('p',[2,0,1],2),box3d('q',[-2,0,1],2)]){
  const nodes=[view3d('test',0,0,600,450,{camera,objects})];
  return normalize({title:'Cam',scenes:[{title:'Shot',steps:[{nodes}]}]}).scenes[0].steps[0].nodes[0];
}
test('frame world-space geometry, target a named mesh, diagnose invalid shots',()=>{
  const {camera:c}=shot({fit:['p','q'],padding:1,fov:60});
  assert.deepEqual(c.target,[0,0,1]);
  close(c.distance,Math.sqrt(11)*2);
  assert.deepEqual(shot({target:'q'}).camera.target,[-2,0,1]);
  assert.throws(()=>shot({fit:'missing'}),/unknown camera subject/);
  assert.throws(()=>shot({keyframes:[{at:.7},{at:.5}]}),/increase strictly/);
  assert.throws(()=>shot({padding:.4}),/invalid camera/);
  assert.throws(()=>dollyZoom({distance:0,fov:45},10),/positive distance/);
});
test('camera moves smoothly through authored poses and can take a long orbit',()=>{
  const start=shot({yaw:350,pitch:0}).camera;
  const end=shot({yaw:10,pitch:0}).camera;
  close(cameraPath(start,end)(.5).yaw,360);
  close(cameraPath(start,{...end,turns:1})(.5).yaw,540);
  const sample=cameraPath(start,shot({yaw:10,keyframes:[{at:.32,yaw:0,pitch:47,roll:-10,target:'p'}]}).camera);
  close(sample(.32).pitch,47);close(sample(.32).target[0],2);
  close(sample(.32).roll,-10);close(sample(.32).yaw,360);
  for(let k=0;k<=100;k++)assert.ok(sample(k/100).pitch<=47);
});
test('the dolly maintains magnification through 101 intermediate samples',async()=>{
  const d=await readDeck('skills/htmaniml/examples/dolly.mjs');
  const [,wide,long]=d.scenes[0].steps.map(s=>s.nodes.find(n=>n.type==='view3d').camera);
  const size=c=>c.distance*Math.tan(c.fov*Math.PI/360);
  const sample=cameraPath(wide,long);
  for(let i=0;i<=100;i++)close(size(sample(i/100)),size(wide));
  assert.doesNotMatch(await bundle(d),/three\.cjs|WebGLRenderer|TorusKnotGeometry/);
});
test('Three.js groups, instancing, colors and static geometry survive compilation',()=>{
  const T=threeCore(), g=new T.Group();
  g.position.set(4,1,0);
  g.rotation.y=Math.PI/2;
  const a=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:0x22ccba}),2);
  a.name='tile';
  a.setMatrixAt(1,new T.Matrix4().makeTranslation(0,0,2));
  g.add(a);
  const objects=fromThree('world',g);
  assert.deepEqual(objects.map(o=>o.id),['world:tile:0','world:tile:1']);
  assert.equal(objects[0].color,'#22ccba');
  close(objects[1].position[0],6);
  assert.equal(shot({fit:true},objects).objects[1].mesh,0);
  assert.ok(fromThree('knot',new T.TorusKnotGeometry())[0].geometry.indices.length>500);
  a.material.transparent=true;
  assert.throws(()=>fromThree('world',g),/transparent/);
});
