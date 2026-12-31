import test from 'node:test';
import assert from 'node:assert/strict';
import {normalize,readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {audit,printAudit} from '../skills/htmaniml/scripts/lib/continuity.mjs';
import {group,bridge} from '../skills/htmaniml/scripts/lib/staging.mjs';
import {alignPaths,stageCamera,tracing} from '../skills/htmaniml/assets/tracks.mjs';
import {circle,line,polyline} from '../skills/htmaniml/scripts/lib/shapes.mjs';
import {view3d,project3d,mesh3d} from '../skills/htmaniml/scripts/lib/space.mjs';

const make=(...steps)=>normalize({title:'study',scenes:steps.map((step,i)=>({title:String(i),steps:[step]}))});
const dot=circle('dot',100,200,12);
const layout=group('header',[line('bar',0,0,1600,0)],{fixed:true});
const from={nodes:[layout,dot]};
const to={nodes:[layout,circle('other',500,200,14)]};
test('a bridge is a reversible series of explicit poses, not a shared logo',()=>{
  const step=bridge(from,to,{beats:[{at:.5,keep:['dot','header'],take:['other'],nodes:[{...dot,x:214}]}]});
  assert.equal(step.beats[0].nodes.length,3);
  assert.equal(step.beats[0].nodes.find(n=>n.id==='dot').x,214);
  assert.equal(dot.x,100);
  assert.equal(audit(make(from,to).scenes)[0].kind,'unlinked');
  const changes=audit(make(from,step).scenes);
  assert.deepEqual(changes[0].segments.map(s=>s.shared),[['dot'],['other']]);
  assert.equal(changes[0].kind,'linked');
  assert.equal(audit(make(from,bridge(from,to,{beats:[{at:.45,keep:['dot']}]})).scenes)[0].kind,'unlinked');
  assert.throws(()=>bridge(from,to,{beats:[{at:.1,take:['typo']}]}),/cannot find/);
  assert.throws(()=>make(from,{...step,duration:0}),/cut cannot have beats/);
  assert.throws(()=>make(from,{...to,cutReason:'reason'}),/cutReason/);
  const cut=audit(make(from,{...to,duration:0,cutReason:'different experiment'}).scenes);
  assert.equal(cut[0].segments.length,0);
  assert.doesNotThrow(()=>printAudit(cut,true));
});
test('unequal paths retain both sets of corners and a trace uses travelled distance',()=>{
  const a=[[0,0],[3,0],[3,7]],b=[[0,0],[0,0],[0,5],[5,5]];
  const [x,y]=alignPaths(a,b);
  assert.ok(Math.abs(x[2][1]-2)<1e-12);
  assert.deepEqual(x.filter((p,i)=>i!==2),a);
  assert.deepEqual(y,[[0,0],[0,3],[0,5],[5,5]]);
  assert.deepEqual(tracing(b,.7).at(-1).map(Math.round),[2,5]);
  assert.deepEqual(tracing(a,0),[[0,0],[0,0]]);
  assert.ok(alignPaths([[7,5],[7,5]],a)[0].every(p=>p[0]===7&&p[1]===5));
  assert.throws(()=>make({nodes:[polyline('path',a,{draw:1.3})]}),/fraction/);
  assert.throws(()=>make({nodes:[{...dot,follow:'nowhere'}]}),/unknown trace/);
  assert.deepEqual(stageCamera({},{zoom:4},.5),[2,-800,-450]);
  assert.throws(()=>make({...from,camera2d:{zoom:-1}}),/camera2d/);
});
test('projection handles roll, panel rotation and camera depth, morph requires compatible indices',()=>{
  const panel=(indices=[0,1,2],cam={})=>view3d('view',20,10,600,400,{angle:90,
    camera:{yaw:0,pitch:0,fov:90,distance:4,...cam},
    objects:[mesh3d('patch',{positions:[-1,-1,0,1,-1,0,0,1,0],indices},{morph:true,position:[1,0,0]})]});
  const pos=project3d(panel(),'patch');
  assert.ok(Math.hypot(pos[0]-320,pos[1]-260)<1e-9);
  assert.ok(Math.abs(project3d(panel(undefined,{roll:90}),'patch')[0]-270)<1e-9);
  assert.throws(()=>project3d(panel(),[0,0,5]),/depth/);
  assert.throws(()=>make({nodes:[panel()]},{nodes:[panel([1,0,2])]}),/triangle indices/);
  assert.throws(()=>make({nodes:[{...dot,pin:{view:'view',point:[0,0,0]}}]}),/unknown pin/);
});
test('GWN connects all chapters and every beat, with all ten faces deforming together',async()=>{
  const deck=await readDeck('examples/gwn.mjs');
  const transitions=audit(deck.scenes);
  assert.equal(transitions.length,27);
  assert.equal(transitions.filter(t=>t.sceneChange).length,8);
  assert.deepEqual(transitions.filter(t=>t.kind!=='linked'),[]);
  const a=deck.scenes[5].steps.at(-1),b=deck.scenes[6].steps[0].beats[0];
  const areas=f=>f.nodes.find(n=>n.id==='sphere-view').objects.filter(o=>o.id.startsWith('area'));
  assert.equal(areas(b).length,10);
  for(const o of areas(b))assert.ok(o.morph&&areas(a).some(p=>p.id===o.id&&p.mesh!==o.mesh));
});
