import test from 'node:test';
import assert from 'node:assert/strict';
import {normalize,readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {clocksFor,motionEase,trackAt} from '../skills/htmaniml/assets/clock.mjs';
import {circle} from '../skills/htmaniml/scripts/lib/shapes.mjs';
import {group} from '../skills/htmaniml/scripts/lib/staging.mjs';
import {mesh3d,view3d} from '../skills/htmaniml/scripts/lib/space.mjs';
import {fieldSampler,fieldCases} from '../skills/htmaniml/assets/surface.mjs';

const dots=group('dots',[circle('a',10,10,20),circle('b',20,10,20)]);
const make=(timeline,extra={})=>normalize({title:'test',scenes:[{title:'t',steps:[{nodes:dots},
  {nodes:dots,duration:1600,timeline,...extra}]}]}).scenes[0].steps[1];
const joint={cues:{startB:'go+160',go:200},tracks:[
  {target:'$dots',from:'go',to:'end-160',stagger:160,ease:'linear'},
  {target:'b',channel:'opacity',from:0,to:300,ease:'linear'},
  {target:'@camera',from:'startB',keys:[[600,.6],[920,.6],[1030,.55]],ease:'linear'}
]};
test('cue offsets, overlapping channels, holds, reversal and stagger are random-access',()=>{
  const {timeline,score}=make(joint);
  assert.equal(score.rows.length,4);
  assert.deepEqual(score.marks.map(c=>c.ms),[200,360]);
  const a=clocksFor(timeline,'a'),b=clocksFor(timeline,'b');
  assert.ok(Math.abs(a('all',820/1600,0)-.5)<1e-12);
  assert.equal(b('all',300/1600,0),0);assert.equal(b('opacity',300/1600,0),1);
  const keys=timeline.tracks.at(-1).keys;
  assert.deepEqual([2000,600,760,920,1030,0,760].map(t=>trackAt(keys,t)),[1,.6,.6,.6,.55,0,.6]);
  assert.ok(Math.abs(motionEase(.32,[.2,.2,.8,.8])-.32)<1e-6);
  assert.equal(motionEase(1,[.4,.1,.5,.7]),1);
});
test('each beat has a local clock and the inspector shows absolute click times',()=>{
  const segment={cues:{begin:40},tracks:[{target:'a',from:'begin',to:'end-20'}]};
  const s=make(segment,{beats:[{at:.25,nodes:dots,timeline:segment}]});
  assert.equal(s.beats[0].timeline.duration,400);
  assert.equal(s.timeline.duration,1200);
  assert.deepEqual(s.score.rows.map(r=>r.keys.map(k=>k[0])),[[40,380],[440,1580]]);
  assert.deepEqual(s.score.marks.map(m=>m.ms),[40,440]);
});
test('bad selectors and timing mistakes are diagnosed at build time',()=>{
  for(const [bad,rx] of [
    [{target:'a',from:'miss'},/unknown cue/],[{target:'missing'},/unknown target/],
    [{target:'$empty'},/empty group/],[{target:'$dots',stagger:1},/fit within/],
    [{target:'a',keys:[[90,.4],[80,.5]]},/increase/],[{target:'b',channel:'camera'},/invalid camera/],
    [{target:'a',ease:[.2,2,0,1]},/Bézier/],[{target:'a',keys:[[300,-1]]},/invalid key/]
  ])assert.throws(()=>make({tracks:[bad]}),rx);
  assert.throws(()=>make({...joint,cues:{a:'b',b:'a'}}),/cyclic/);
  assert.throws(()=>make({tracks:[{target:'a'},{target:'$dots'}]}),/conflicting/);
});
test('object phases are independent of the camera and other objects',()=>{
  const nodes=[view3d('v',0,0,900,600,{objects:['a','b'].map(id=>mesh3d(id,'box'))})];
  const s=make({tracks:[{target:'v',channel:'camera',to:400},
    {target:'v',channel:'morph',objects:['a','b'],from:600,to:1200,stagger:300}]},{nodes});
  const f=clocksFor(s.timeline,'v');
  assert.equal(f('camera',900/1600,0),1);
  assert.equal(f('morph',900/1600,0,'a'),.5);assert.equal(f('morph',900/1600,0,'b'),0);
  assert.throws(()=>make({tracks:[{target:'v',channel:'objects',objects:['bad']}]},{nodes}),/unknown object/);
});
function pair(first,second,mode){
  return normalize({title:'test',scenes:[{title:'t',steps:[first,second].map(g=>({
    nodes:[view3d('v',0,0,900,600,{objects:[mesh3d('obj',g,{morph:mode,resolution:14})]})]
  }))}]});
}
test('automatic remeshing samples cube creases, and does not infer a volume for open meshes',()=>{
  const result=pair('box','sphere','auto');
  const c=result.scenes[0].steps[1].nodes[0].objects[0].correspondence;
  assert.equal(c.method,'radial');
  const a=result.meshes[c.a],b=result.meshes[c.b];
  assert.deepEqual(a.indices,b.indices);assert.equal(a.vertices.length,b.vertices.length);
  for(let i=0;i<a.vertices.length;i+=11){
    const x=a.vertices.slice(i,i+3),y=b.vertices.slice(i,i+3);
    assert.equal(Math.max(...x.map(Math.abs)),.5);
    assert.ok(Math.abs(Math.hypot(...y)-1)<.012);
    assert.ok(x.every((v,j)=>Math.abs(v/Math.hypot(...x)-y[j]/Math.hypot(...y))<1e-5));
  }
  const open={positions:[0,0,0,0,1,0,1,0,1],indices:[0,1,2]};
  assert.throws(()=>pair('box',open,'auto'),/closed/);
  assert.throws(()=>pair('box','sphere',true),/matching vertex/);
  assert.throws(()=>pair('box','sphere','whatever'),/invalid mesh morph/);
});
function checkSurface(mesh){
  const {indices,vertices}=mesh,n=vertices.length/11;
  assert.ok(n>30&&vertices.every(Number.isFinite));
  const edges=new Map();
  for(let i=0;i<indices.length;i+=3)for(let j=0;j<3;j++){
    const a=indices[i+j],b=indices[i+(j+1)%3];
    assert.ok(a!==b&&a<n&&b<n);
    const k=Math.min(a,b)*n+Math.max(a,b);
    edges.set(k,(edges.get(k)??0)+(a<b?1:256));
  }
  // Each shared edge has one incidence per direction.
  for(const sum of edges.values())assert.equal(sum,257);
  return n-edges.size+indices.length/3;
}
test('all 256 cell cases have closed cycles and each edge crossing is used once',()=>{
  const table=fieldCases();
  for(const [mask,cycles] of table.entries()){
    const expected=[];
    for(let j=0;j<8;j++)for(let i=0;i<3;i++){
      if((j>>i)&1)continue;
      if(((mask>>j)&1)!==((mask>>(j+(1<<i)))&1))expected.push(j*3+i);
    }
    assert.ok(cycles.every(c=>c.length>=3));
    assert.deepEqual(cycles.flat().sort((a,b)=>a-b),expected);
  }
});
test('sphere → torus changes topology, keeps shared edges and permits deterministic resampling',async()=>{
  const deck=await readDeck('skills/htmaniml/examples/morph.mjs');
  assert.deepEqual(deck.scenes.flatMap(s=>s.steps).slice(1).map(s=>s.nodes.find(n=>n.id==='model').objects[0].correspondence.method),['radial','field','field']);
  const evalAt=fieldSampler(deck.fields[0]);
  const prior=evalAt(.7).vertices.slice();
  for(const phase of [.01,.25,.5,.66,.69,.7,.71,.72,.73,.74,.75,.8,.95,.99]){
    const euler=checkSurface(evalAt(phase));
    if(phase<.70)assert.equal(euler,2);
    if(phase>.75)assert.equal(euler,0);
  }
  assert.deepEqual(evalAt(.7).vertices,prior);
  const reverse=fieldSampler(deck.fields[1]);
  assert.deepEqual(evalAt(.75).indices.slice(),reverse(.25).indices);
});
