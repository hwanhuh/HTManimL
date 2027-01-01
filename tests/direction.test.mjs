import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, writeFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {circle,numberText,link,text,image} from '../skills/htmaniml/scripts/lib/shapes.mjs';
import {box3d,view3d,mesh3d} from '../skills/htmaniml/scripts/lib/space.mjs';
import {paintOrder,commonWords} from '../skills/htmaniml/assets/tracks.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';

const compile=(...steps)=>normalize({title:'Test',scenes:[{title:'Test',steps}]});
const pose=(...nodes)=>({nodes});
const map=ids=>new Map(ids.map(id=>[id,true]));

test('paint order retains retiring labels and matches repeated words once',()=>{
  assert.deepEqual(paintOrder(map(['old','base','tip','end']),map(['base','new','end'])),['old','base','new','tip','end']);
  assert.deepEqual(paintOrder(map(['base','heading']),map(['base'])),['base','heading']);
  assert.deepEqual(commonWords(['a','b','a'],['a','a','b','a']),[[0,0],[1,2],[2,3]]);
});

test('caption timing spans the whole click and invalid claims fail at build time',()=>{
  const a=pose(circle('a',800,450,20)),b={...a,duration:2000,captionAt:.75,caption:'Answer',beats:[{...a,at:.4}]};
  const score=compile(a,b).scenes[0].steps[1].score;
  assert.deepEqual(score.rows[0].keys,[[1500,0],[2000,1]]);
  assert.throws(()=>compile(a,{...b,captionAt:1}),/captionAt/);
  assert.throws(()=>compile(a,{...b,beats:[{...a,at:.4,caption:'Earlier'}]}),/beat captions/);
  assert.throws(()=>compile(a,{...b,beats:[{...a,at:.3},{...a,at:.6,caption:''}]}),
    /beat 2 conflicts with captionAt.*remove captionAt/);
  assert.throws(()=>compile(a,{...b,timeline:{tracks:[{target:'@caption'}]}}),/captionAt/);
  assert.throws(()=>compile(pose(numberText('count',10,10,Infinity))),/finite/);
  assert.throws(()=>compile(pose(numberText('count',10,10,5,{increment:2}))),/increment/);
  assert.throws(()=>compile(pose(text('q',10,10,'$x',{inlineMath:true}))),/balanced/);
});

test('links reject cyclic routes, mixed camera spaces and invalid port fractions',()=>{
  const a=circle('a',80,80,10),b=circle('b',120,80,10);
  assert.throws(()=>compile(pose({...a,follow:'l'},b,link('l','a','b'))),/cyclic/);
  assert.throws(()=>compile(pose({...a,fixed:true},b,link('l','a','b'))),/camera space/);
  assert.throws(()=>compile(pose(a,b,link('l','a','b',{bendAt:1.5}))),/fraction/);
});

test('embedded media deduplicates locally without serializing file URLs',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'motion-media-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const url=pathToFileURL(join(dir,'pixel.png'));
  writeFileSync(url,Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64'));
  const asset=src=>image('figure',0,0,500,400,src,{alt:'Pixel'});
  const frame=pose(asset(url)),deck=compile(frame,frame);
  const withFont=font=>normalize({title:'Lab',fonts:[font],scenes:[{title:'Lab',steps:[frame]}]});
  assert.throws(()=>withFont({family:'Lab',src:url}),/WOFF/);
  assert.throws(()=>withFont({family:'Lab',src:new URL('https://example.org/font.ttf')}),/local/);
  assert.throws(()=>withFont({family:'Lab',weight:[800,300],src:url}),/weight/);
  assert.equal(deck.images.length,1);
  assert.ok(!(await bundle(deck)).includes(dir));
  assert.throws(()=>compile(pose(asset(new URL('https://example.org/test.png')))),/local/);
});

test('static copies pool once while tracked, pinned and moving objects retain their IDs',()=>{
  const frame=i=>pose(
    view3d('v',0,0,900,600,{objects:Array.from({length:64},(_,j)=>box3d('b'+j,[j,j===5?i:0,0],1))}),
    circle('pin',0,0,4,{pin:{view:'v',point:'b7'}}));
  const deck=compile(frame(0),{...frame(1),timeline:{tracks:[{target:'v',objects:'b3',channel:'objects'}]}});
  const objects=deck.scenes[0].steps[0].nodes[0].objects;
  assert.equal(deck.batches.length,1);
  assert.equal(Buffer.from(deck.batches[0],'base64').length,61*12);
  assert.deepEqual(objects.map(o=>o.id),['b0','b3','b5','b7']);
  assert.equal(objects[0].count,61);
});

test('a cached field plan cannot bypass the grid restriction',()=>{
  const frame=to=>pose(view3d('panel',0,0,500,500,{objects:[0,1].map(i=>
    mesh3d('body'+i,to?'sphere':'box',{morph:'field',resolution:14,grid:to?i:0}))}));
  assert.throws(()=>compile(frame(false),frame(true)),/UV grid/);
});
