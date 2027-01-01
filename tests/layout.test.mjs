import test from 'node:test';
import assert from 'node:assert/strict';
import {normalize,readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {circle,link,math,rect,text,tex} from '../skills/htmaniml/scripts/lib/shapes.mjs';
import {alignTo,arrange,bridge,frame2d,group,nextTo,surround} from '../skills/htmaniml/scripts/lib/staging.mjs';

const make=(...steps)=>normalize({title:'Layout',scenes:[{title:'Layout',bare:true,steps}]});
const dot=circle('dot',0,0,12),box=rect('box',0,0,100,80);
const formula=math('eq',0,0,tex`y\term{op}{=}2x`);
test('selection through nested groups and frames preserves ordinary IDs, tags and bridge semantics',()=>{
  const marks=group('outside',[group('inside',[frame2d('unit',dot)]),box]);
  const a={nodes:marks};
  const b={nodes:marks,timeline:{tracks:[{target:'$inside',to:450},{target:'box',from:450}]}};
  const result=make(a,b).scenes[0].steps[1];
  assert.deepEqual(result.timeline.tracks.map(t=>t.id),['dot','box']);
  assert.equal(result.nodes[0].group,'outside');
  for(const name of ['inside','outside','unit']){
    const held=bridge(a,a,{beats:[{at:.5,keep:[name]}]}).beats[0].nodes;
    const selected=make(a,{nodes:marks,timeline:{tracks:[{target:'$'+name}]}}).scenes[0].steps[1];
    assert.deepEqual(held.map(n=>n.id),name==='outside'?['dot','box']:['dot']);
    assert.deepEqual(selected.timeline.tracks.map(t=>t.id),held.map(n=>n.id));
  }
  assert.ok(!('frames2d' in result.nodes[0]));
  assert.equal(dot.group,undefined);
  assert.equal(marks[0].frames2d[0].id,'unit');
});

test('placement dependencies are checked in the same local frame before bundling',()=>{
  const fails=(nodes,rx)=>assert.throws(()=>make({nodes}),rx);
  fails([nextTo(dot,'box'),nextTo(box,'dot')],/cyclic/);
  fails([frame2d('bad',[dot],{scale:0})],/invalid transform/);
  fails([frame2d('bad',[dot],{pivot:[10]})],/invalid transform/);
  fails([frame2d('bad',[dot],{clip:[0,90]})],/invalid clip/);
  fails([frame2d('bad',dot,{opacity:0})],/unknown option/);
  fails([arrange('table',[box,dot],{columns:0})],/arrangement/);
  fails([frame2d('box',dot),box],/duplicate frame/);
  fails([frame2d('a',dot),nextTo(box,'dot')],/sibling/);
  fails([frame2d('a',dot),frame2d('a',box,{x:10})],/conflicting frame/);
  fails([arrange('table',[dot,nextTo(box,'dot')])],/wrap relative/);
  fails([box,nextTo(dot,'box',{side:'left',align:'right'})],/nextTo/);
  fails([box,alignTo(dot,'box','middle')],/alignment/);
  fails([dot,surround('edge','dot',{pad:-1})],/surround/);
  fails([dot,surround('edge','dot',{fixed:true})],/camera/);
  fails([frame2d('both',[dot,{...box,fixed:true}])],/camera/);
  fails([dot,box,frame2d('net',link('wire','dot','box'))],/overlay/);
  fails([formula,alignTo(dot,{math:'eq',term:'bad'},'centerX')],/unknown or hidden term/);
  fails([dot,alignTo(formula,'dot','centerX',{term:'missing'})],/unknown or hidden term/);
  assert.throws(()=>nextTo([box,dot],'other'),/one mark/);
  assert.doesNotThrow(()=>make({nodes:[nextTo(frame2d('panel',box),'content'),frame2d('content',dot)]}));
});

test('layout code ships only when used, including a temporary beat',async()=>{
  const plain={nodes:[text('words',0,0,'Plain')]};
  const beat={...plain,beats:[{at:.5,nodes:[frame2d('side',plain.nodes,{x:40})]}]};
  assert.doesNotMatch(await bundle(make(plain)),/function createLayout\(/);
  assert.match(await bundle(make(plain,beat)),/function createLayout\(/);
  const deck=await readDeck('skills/htmaniml/references/recipes/layout.mjs');
  const [first,open,last]=deck.scenes[0].steps;
  const marks=pose=>pose.nodes.filter(n=>!n.id.startsWith('@'));
  assert.deepEqual(marks(first),marks(last));
  assert.deepEqual(first.layout,last.layout);
  assert.equal(open.layout.find(n=>n.id==='pairs').arrange.columns,2);
  assert.equal(open.layout.find(n=>n.id==='pairs').children.length,6);
});
