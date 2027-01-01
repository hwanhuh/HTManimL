import test from 'node:test';
import assert from 'node:assert/strict';
import {readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';

const source='skills/htmaniml/references/recipes/qem.mjs';
const node=(pose,id)=>pose.nodes.find(n=>n.id===id);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];

test('QEM compares actual mesh edges using both endpoint quadrics at fixed midpoints',async()=>{
  const deck=await readDeck(source);
  const [start,detail,end]=deck.scenes[0].steps;
  const panel=node(start,'mesh');
  assert.deepEqual(node(end,'mesh'),panel);
  const triangles=panel.objects.filter(o=>o.id.startsWith('patch')).flatMap(o=>{
    const {vertices,indices}=deck.meshes[o.mesh];
    return Array.from({length:indices.length/3},(_,j)=>indices.slice(3*j,3*j+3)
      .map(i=>vertices.slice(11*i,11*i+3)));
  });
  assert.equal(triangles.length,56);
  // Independently form the 4×4 matrix Q from the compiled triangle buffers.
  for(const [id,length,cost] of [['A',1,.54],['B',2,.06]]){
    const {rod:[u,v]}=panel.objects.find(o=>o.id===id);
    const m=u.map((x,i)=>(x+v[i])/2);
    assert.ok(Math.abs(Math.hypot(...sub(u,v))-length)<1e-9);
    assert.ok(Math.hypot(...sub(node(start,id==='A'?'mid':'other').pin.point,m))<1e-9);
    const Q=Array.from({length:4},()=>Array(4).fill(0));
    for(const endpoint of [u,v]){
      // Mesh buffers store six decimal places, whereas rods retain full precision.
      const faces=triangles.filter(f=>f.some(p=>Math.hypot(...sub(p,endpoint))<1e-6));
      assert.equal(faces.length,6);
      for(const [a,b,c] of faces){
        const n=cross(sub(b,a),sub(c,a)),p=[...n,-dot(n,a)];
        for(let i=0;i<4;i++)for(let j=0;j<4;j++)Q[i][j]+=p[i]*p[j]/dot(n,n);
      }
    }
    const x=[...m,1];
    assert.ok(Math.abs(dot(x,Q.map(row=>dot(row,x)))-cost)<1e-9);
    assert.equal(node(start,'cost'+id).value,'E_'+id+'=?');
    assert.equal(node(start,'length'+id).value,'\\ell_'+id+'='+length.toFixed(2));
    assert.equal(node(end,'cost'+id).value,'E_'+id+'=6\\cdot'+(id==='A'?'0.30':'0.10')+'^2='+cost.toFixed(2));
  }
  // The foot lies in the highlighted plane and its segment is normal to it.
  const [a,b,c]=triangles[0],foot=node(detail,'foot').pin.point;
  const d=sub(foot,node(detail,'mid').pin.point);
  assert.ok(Math.abs(dot(sub(foot,a),cross(sub(b,a),sub(c,a))))<1e-9);
  for(const p of [b,c])assert.ok(Math.abs(dot(d,sub(p,a)))<1e-9);
  assert.ok(Math.abs(Math.hypot(...d)-.3)<1e-9);
});
