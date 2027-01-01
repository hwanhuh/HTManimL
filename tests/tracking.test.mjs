import test from 'node:test';
import assert from 'node:assert/strict';
import {normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {box3d,mesh3d,project3d,view3d} from '../skills/htmaniml/scripts/lib/space.mjs';
import {circle} from '../skills/htmaniml/scripts/lib/shapes.mjs';

const face={object:'sheet',triangle:1,weights:[.2,.3,.5]};
const panel=(camera={},z=0,morph)=>view3d('v',200,160,1200,600,{
  camera:{yaw:0,pitch:0,fov:60,distance:6,...camera},
  objects:[mesh3d('sheet',{positions:[-1,-1,0,1,-1,0,1,1,0,-1,1,z],faces:[[0,1,2,3]]},
    {position:[2,1,0],scale:[2,3,1],rotation:[0,0,90],morph})]
});
const pin=point=>circle('pin',0,0,8,{pin:{view:'v',point}});
const build=(...frames)=>normalize({title:'Aim',scenes:[{title:'Follow',bare:true,
  steps:frames.map(nodes=>({nodes}))}]});
const close=(a,b)=>a.forEach((x,k)=>assert.ok(Math.abs(x-b[k])<1e-8,x+' != '+b[k]));

test('project3d, direct-entry pins and camera poses share object and indexed coordinates',()=>{
  const local={object:'sheet',local:[.25,.5,0]};
  const v=panel({},2);
  close(project3d(v,local),project3d(v,[.5,1.5,0]));
  // Quad triangle 1 is ACD. Its point (-.4,.6,1) is scaled before the rotation.
  close(project3d(v,face),project3d(v,[.2,.2,1]));
  for(const point of ['sheet',local,face]){
    const focused=panel({track:point,keyframes:[{at:.4,yaw:25}]},2);
    close(project3d(focused,point),[800,460]);
    const [view,mark]=build([focused,pin(point)]).scenes[0].steps[0].nodes;
    close([mark.x,mark.y],[800,460]);
    close(view.camera.target,view.camera.keyframes[0].target);
  }
  // An off-origin mesh's bounds and its model origin are distinct subjects.
  const off={...v,objects:[mesh3d('sheet',{positions:[2,2,0,4,2,0,2,4,0],indices:[0,1,2]})]};
  const aim=camera=>build([{...off,camera}]).scenes[0].steps[0].nodes[0].camera.target;
  assert.deepEqual(aim({target:'sheet'}),[3,3,0]);
  assert.deepEqual(aim({track:'sheet'}),[0,0,0]);
});

test('diagnose ambiguous tracking and malformed or unstable point references before playback',()=>{
  for(const track of ['missing',null,false,[],{}, {...face,local:[0,0,0]},
    {object:'sheet',local:[0,1,NaN]}, {...face,triangle:-1},{...face,triangle:2},
    {...face,triangle:.5},{...face,weights:[1,0]},{...face,weights:[0,0,.9]},
    {...face,weights:[.5,.6,-.1]},{...face,weights:Array(3)},{...face,weight:1}]){
    assert.throws(()=>build([panel({track})]),/camera.track/);
    assert.throws(()=>build([panel(),pin(track)]),/pin/);
  }
  for(const camera of [{track:'sheet',target:'sheet'},{track:'sheet',fit:true},
    {track:'sheet',keyframes:[{at:.6,target:[0,0,0]}]},{keyframes:[{at:.5,track:'sheet'}]}])
    assert.throws(()=>build([panel(camera)]),/camera.track/);
  for(const morph of [false,'auto','field','radial']){
    const end=panel({},2,morph);
    // A mark that is fading out or just entering can still read either mesh.
    assert.throws(()=>build([panel(),pin(face)],[end]),/triangle point.*morph:true/);
    assert.throws(()=>build([panel()],[end,pin(face)]),/triangle point.*morph:true/);
    assert.throws(()=>build([panel({track:face})],[end]),/triangle point.*morph:true/);
  }
  assert.doesNotThrow(()=>build([panel(),pin(face)],[panel({},2,true),pin(face)]));
});

test('camera and local or triangle pins keep pooled objects individually addressable',()=>{
  const objects=Array.from({length:36},(_,i)=>box3d('box'+i,[i,0,0],1));
  const view=view3d('v',0,0,900,600,{camera:{track:'box2',yaw:0,pitch:0},objects});
  const {batches,scenes}=build([view,pin({object:'box3',local:[.5,.5,.5]}),
    {...pin({...face,object:'box4'}),id:'other'}]);
  assert.equal(batches.length,1);
  const compiled=scenes[0].steps[0].nodes[0].objects;
  assert.equal(compiled.find(o=>o.batch===0).count,33);
  assert.deepEqual(compiled.filter(o=>o.batch==null).map(o=>o.id),['box2','box3','box4']);
});
