import test from 'node:test';
import assert from 'node:assert/strict';
import {axes, grid, plot, stagger, strip, voxelTile, voxels} from '../skills/htmaniml/scripts/lib/primitives.mjs';
import {normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';

const lookup = (nodes,id) => nodes.find(n=>n.id===id);
const ids = nodes => nodes.map(n=>n.id).sort();
const close = (a,b,tol=1e-6) => assert.ok(Math.abs(a-b)<tol, a + ' ≠ ' + b);
const corners = path => path.d.replace(/[MLZ]/g,' ').trim().split(/\s+/).map(Number);

test('stagger gives equal durations with a common timeline and no singleton delay', () => {
  const schedule = Array.from({length:5}, (_,i)=>stagger(i,5,0.4));
  assert.equal(schedule[0].delay,0);
  assert.equal(schedule[4].delay+schedule[4].span,1);
  schedule.forEach(({span,delay},i)=>{close(span,0.6);close(delay,i/10)});
  assert.deepEqual(stagger(0,1),{delay:0,span:1});
  assert.throws(()=>stagger(3,3), /zero-based/);
  assert.throws(()=>stagger(0,2,1), /spread/);
});

test('matrix flattens to a strip, keeping boxes and labels bound to values', () => {
  const values = [0,1,2,3,4,5];
  const before = grid('t',100,200,2,3,{values,cell:50,gap:5,
    style:(_,row,col)=>({fill:row===1&&col===0?'$accent':'$surface'})});
  const after = strip('t',300,400,values,{w:42,h:50,spread:.45});
  assert.deepEqual(ids(before),ids(after));
  assert.equal(lookup(before,'t-0-label').value,'0');
  assert.equal(lookup(before,'t-3').x,100);
  assert.equal(lookup(before,'t-3').y,255);
  assert.equal(lookup(before,'t-3').fill,'$accent');
  assert.equal(lookup(after,'t-3').x,300+3*47);
  assert.equal(lookup(after,'t-3-label').x,lookup(after,'t-3').x+21);
  close(lookup(after,'t-3-label').delay,lookup(after,'t-3').delay);
  close(lookup(after,'t-5-label').delay,.45);
});

test('permutation moves objects by identity, even when labels repeat',()=>{
  const a = strip('row',0,0,'001',{cell:40,gap:0,keys:['a','b','c']});
  const b = strip('row',0,0,'010',{cell:40,gap:0,keys:['b','c','a']});
  assert.deepEqual(ids(a),ids(b));
  assert.equal(lookup(a,'row-a').x,0);
  assert.equal(lookup(b,'row-a').x,80);
  assert.equal(lookup(b,'row-a-label').value,'0');
  assert.throws(()=>strip('bad',0,0,'101',{keys:[1,'1',0]}), /unique key/);
  assert.throws(()=>grid('bad',0,0,2,3,{values:[0]}), /one value/);
});

test('integer lattice projects onto three equal-length axes with z pointing up',()=>{
  const nodes = voxels('v',[[0,0,0],[1,0,0],[0,1,0],[0,0,1]],{size:40});
  const origin = corners(lookup(nodes,'v-0_0_0-top'));
  for(const key of ['1_0_0','0_1_0','0_0_1']){
    const [x,y] = corners(lookup(nodes,'v-'+key+'-top'));
    close(Math.hypot(x-origin[0],y-origin[1]),40,.001);
    assert.equal(y<origin[1],key==='0_0_1');
  }
  assert.throws(()=>voxels('v',[[1,1,2],[1,1,2]]),/duplicate voxel/);
  assert.throws(()=>voxels('v',[[0,1.5,2]]),/integer/);
});

test('unfolding preserves all face ids and ordered token bounds across depth ordering',()=>{
  const points = [[2,2,0],[-2,-2,0],[0,0,0]];
  const iso = voxels('v',points);
  const flat = voxels('v',points,{mode:'strip',x:800,y:450,width:310,height:24,gap:5});
  assert.deepEqual(ids(iso),ids(flat));
  assert.equal(iso.length,points.length*3);
  assert.ok(iso[0].id.startsWith('v--2_-2_0'));
  points.forEach((p,i)=>{
    const name = 'v-'+p.join('_');
    const x = 645+i*105;
    assert.deepEqual(corners(lookup(flat,name+'-top')),[x,438,x+100,438,x+100,462,x,462]);
    for(const side of ['left','right']){
      const q = corners(lookup(flat,name+'-'+side));
      assert.deepEqual(q.slice(0,4),[q[6],q[7],q[4],q[5]]);
    }
  });
});

test('one chart maps both data and independent annotations with screen y inverted', ()=>{
  const chart = axes('chart',150,300,1000,400,{xDomain:[-2,6],yDomain:[-1,1],xTicks:[0,2],yTicks:0});
  assert.deepEqual(chart.at(-2,1),[150,300]);
  assert.deepEqual(chart.at(6,-1),[1150,700]);
  assert.deepEqual(chart.at(2,0),[650,500]);
  assert.equal(lookup(chart.nodes,'chart-x1').x,650);
  assert.deepEqual(plot('line',chart,[[0,1],[2,0]]).points,[[400,300],[650,500]]);
  assert.throws(()=>axes('bad',0,0,4,4,{xDomain:[1,1]}),/domain/);
  assert.throws(()=>plot('bad',chart,[[0,NaN],[1,1]]),/coordinate/);
});

test('helper output compiles in bilingual multi-step scenes without shared state',()=>{
  const xy=axes('axes',160,270,760,375);
  const values=[{en:'in',ko:'입력'},'01'];
  const steps = ['iso','strip'].map(mode=>({nodes:[
    xy.nodes,plot('trend',xy,[[0,0],[1,1]]),
    grid('grid',100,200,1,2,{values}),strip('bits',500,500,'10'),
    voxels('shape',[[1,2,3],[0,1,2]],{mode,spread:.3})
  ]}));
  const source = {title:'Deck',languages:['ko','en'],scenes:[{title:'Test',steps}]};
  const a=normalize(source), b=normalize(source);
  assert.deepEqual(a,b);
  assert.deepEqual(lookup(a.scenes[0].steps[0].nodes,'grid-0-label').value,values[0]);
});

test('unfold a chosen voxel into a custom rectangle with consistent face IDs',()=>{
  const p=[1,2,3];
  const before=voxels('v',[p],{style:(_,point,face)=>({opacity:point[2]===3 && face==='top'?1:.2})});
  const after=voxelTile('v',p,20,110,50,30,{fill:'#ff0'});
  assert.deepEqual(before.map(n=>n.id),after.map(n=>n.id));
  assert.deepEqual(before.map(n=>n.opacity),[.2,.2,1]);
  assert.equal(after[2].d,'M20 110 L70 110 L70 140 L20 140 Z');
  assert.throws(()=>voxelTile('v',p,1,2,-5,5),/invalid tile/);
});
