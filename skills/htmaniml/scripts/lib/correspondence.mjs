// Offline correspondence for closed triangle meshes in the same local axes.
// Work in each object's centered, unit bounding box. Neither vertex numbers
// nor triangle winding are used to infer which part corresponds to which.
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
const scaled=(a,k)=>a.map(x=>x*k);
const dims=[0,1,2];
const min3=()=>[Infinity,Infinity,Infinity];
const max3=()=>[-Infinity,-Infinity,-Infinity];
const clean=n=>Math.round(n*1e6)/1e6;

function boundsTree(faces){
  const lo=min3(),hi=max3();
  for(const f of faces)for(let j=0;j<3;j++){
    lo[j]=Math.min(lo[j],f.lo[j]);hi[j]=Math.max(hi[j],f.hi[j]);
  }
  if(faces.length<=8)return {lo,hi,faces};
  const span=sub(hi,lo),axis=span.indexOf(Math.max(...span)),k=faces.length>>1;
  faces.sort((a,b)=>a.mid[axis]-b.mid[axis]);
  return {lo,hi,left:boundsTree(faces.slice(0,k)),right:boundsTree(faces.slice(k))};
}
function buildModel({vertices,indices},where){
  const lo=min3(),hi=max3(),points=[],faces=[],edges=new Map(),weld=new Map();
  for(const i of new Set(indices)){
    const p=vertices.slice(i*11,i*11+3);
    for(const j of dims){lo[j]=Math.min(lo[j],p[j]);hi[j]=Math.max(hi[j],p[j])}
    points[i]=p;
  }
  const center=lo.map((v,i)=>(v+hi[i])/2),scale=scaled(sub(hi,lo),.5);
  if(Math.min(...scale)<=0)throw Error(where+': automatic morph requires a closed volume');
  scale.fill(Math.max(...scale));
  const p=points.map(v=>v.map((x,i)=>(x-center[i])/scale[i]));
  const ids=p.map(v=>{
    const key=v.map(x=>Math.round(x*1e5)).join(',');
    if(!weld.has(key))weld.set(key,weld.size);
    return weld.get(key);
  });
  for(let i=0;i<indices.length;i+=3){
    const idx=indices.slice(i,i+3),[a,b,c]=idx.map(k=>p[k]),corners=idx.map(k=>ids[k]);
    const ab=sub(b,a),ac=sub(c,a),n=cross(ab,ac),d2=dot(n,n);
    if(new Set(corners).size<3||d2<1e-24)continue;
    for(let j=0;j<3;j++){
      const x=corners[j],y=corners[(j+1)%3],key=x<y?x+','+y:y+','+x;
      edges.set(key,(edges.get(key)??0)+1);
    }
    faces.push({a,b,c,n,d2,idx,ab,bc:sub(c,b),ca:sub(a,c),
      u:scaled(cross(ac,n),1/d2),v:scaled(cross(n,ab),1/d2),
      mid:dims.map(k=>a[k]+b[k]+c[k]),lo:dims.map(k=>Math.min(a[k],b[k],c[k])),
      hi:dims.map(k=>Math.max(a[k],b[k],c[k]))});
  }
  if(!faces.length||[...edges.values()].some(x=>x!==2))
    throw Error(where+': expected a closed two-manifold after seam welding. For an open patch use explicit correspondence or separate IDs.');
  return {center,scale,vertices,tree:boundsTree(faces)};
}
function hits(tree,origin,ray){
  const result=[];
  function visit(box){
    let a=0,b=Infinity;
    for(let j=0;j<3;j++){
      const x=box.lo[j]-origin[j]-1e-8,y=box.hi[j]-origin[j]+1e-8,z=ray[j];
      if(!z){if(x>0||y<0)return;continue}
      a=Math.max(a,(z<0?y:x)/z);b=Math.min(b,(z<0?x:y)/z);
      if(a>b)return;
    }
    if(!box.faces){visit(box.left);visit(box.right);return}
    for(const f of box.faces){
      const den=dot(f.n,ray);
      if(Math.abs(den)<1e-13)continue;
      const r=sub(origin,f.a),t=-dot(f.n,r)/den;
      if(t<=1e-8)continue;
      const u=dot(f.u,r)+t*dot(f.u,ray),v=dot(f.v,r)+t*dot(f.v,ray);
      if(u>=-1e-8&&v>=-1e-8&&u+v<=1+1e-8)result.push({t,u,v,f});
    }
  }
  visit(tree);
  return result.sort((a,b)=>a.t-b.t);
}
const origin=[0,0,0];
function radialSample(model,direction,axis){
  const all=hits(model.tree,origin,direction);
  if(!all.length||all.at(-1).t-all[0].t>1e-5)return null;
  // At a sharp crease use the triangle on this side of the atlas seam.
  const score=h=>Math.abs(h.f.n[axis])/Math.sqrt(h.f.d2);
  const {t,u,v,f}=all.reduce((a,b)=>score(a)>=score(b)?a:b);
  const p=direction.map((q,k)=>model.center[k]+q*t*model.scale[k]);
  const [a,b,c]=f.idx.map(k=>k*11),V=model.vertices;
  for(let j=3;j<11;j++)p.push((1-u-v)*V[a+j]+u*V[b+j]+v*V[c+j]);
  return p.map(clean);
}
function radial(a,b,n){
  const A=[],B=[],indices=[];
  for(const axis of dims)for(const sign of [-1,1]){
    for(let y=0;y<=n;y++)for(let x=0;x<=n;x++){
      const ray=[0,0,0],i=A.length/11;
      ray[axis]=sign;ray[(axis+1)%3]=sign*(2*x/n-1);ray[(axis+2)%3]=2*y/n-1;
      const p=radialSample(a,ray,axis),q=radialSample(b,ray,axis);
      if(!p||!q)return null;
      A.push(...p);B.push(...q);
      if(x&&y)indices.push(i-n-2,i-n-1,i,i-n-2,i,i-1);
    }
  }
  return [A,B].map(vertices=>({vertices,indices,kind:'radial'}));
}
function edgeDist(p,a,ab){
  const x=p[0]-a[0],y=p[1]-a[1],z=p[2]-a[2];
  const t=Math.max(0,Math.min(1,(x*ab[0]+y*ab[1]+z*ab[2])/dot(ab,ab)));
  return (x-t*ab[0])**2+(y-t*ab[1])**2+(z-t*ab[2])**2;
}
function boxDist(p,box){
  let dist=0;
  for(let j=0;j<3;j++){
    const d=Math.max(0,box.lo[j]-p[j],p[j]-box.hi[j]);
    dist+=d*d;
  }
  return dist;
}
function nearest(box,p,best){
  if(!box.faces){
    const x=boxDist(p,box.left),y=boxDist(p,box.right),left=x<=y;
    if(Math.min(x,y)<best)best=nearest(left?box.left:box.right,p,best);
    if(Math.max(x,y)<best)best=nearest(left?box.right:box.left,p,best);
    return best;
  }
  for(const f of box.faces){
    if(boxDist(p,f)>=best)continue;
    const q=sub(p,f.a),u=dot(q,f.u),v=dot(q,f.v);
    if(u>=0&&v>=0&&u+v<=1)best=Math.min(best,dot(q,f.n)**2/f.d2);
    else best=Math.min(best,edgeDist(p,f.a,f.ab),edgeDist(p,f.b,f.bc),edgeDist(p,f.c,f.ca));
  }
  return best;
}
// A small deterministic nudge keeps the parity test off grid-aligned edges.
// The unshifted point is used for the actual nearest-triangle distance.
function signedGrid(model,n){
  const raw=Buffer.alloc(n**3*2),coord=i=>2.4*(i/(n-1)-.5);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const p=[coord(x),coord(y),0];
    const zHits=hits(model.tree,[p[0]+1.173e-6,p[1]-2.371e-6,-2],[0,0,1]);
    const crossings=zHits.filter((h,i)=>!i||h.t-zHits[i-1].t>1e-7);
    let k=0;
    for(let z=0;z<n;z++){
      p[2]=coord(z);
      while(k<crossings.length&&crossings[k].t<2+p[2])k++;
      const d=Math.sqrt(nearest(model.tree,p,Infinity));
      const v=Math.min(32767,Math.max(1,Math.round(d*12000)));
      raw.writeInt16LE(k%2?-v:v,2*(x+n*(y+n*z)));
    }
  }
  return {center:model.center,scale:model.scale,grid:raw.toString('base64')};
}
export function morphCompiler(meshes){
  const fields=[],models=new Map(),pairs=new Map(),grids=new Map();
  function model(id,where){
    if(!models.has(id))models.set(id,buildModel(meshes[id],where));
    return models.get(id);
  }
  function grid(id,m,n){
    const key=id+'/'+n;
    if(!grids.has(key))grids.set(key,signedGrid(m,n));
    return grids.get(key);
  }
  function plan(p,q,where){
    const key=[p.mesh,q.mesh,q.morph,q.resolution].join('/');
    if(pairs.has(key)){
      const plan=pairs.get(key);
      if(plan.method==='field'&&(p.grid||q.grid))throw Error(where+': field morph supports plain object colors only. Remove vertex colors and UV grid.');
      return plan;
    }
    const a=model(p.mesh,where),b=model(q.mesh,where);
    const n=q.resolution??(q.morph==='field'?36:24);
    const atlas=q.morph==='field'?null:radial(a,b,n);
    let result;
    if(atlas){
      const index=meshes.push(...atlas)-2;
      result={method:'radial',a:index,b:index+1,resolution:n};
    }else{
      if(q.morph==='radial')throw Error(where+': missing or multiple radial intersections, try auto or field');
      const resolution=q.resolution??36;
      if(p.grid||q.grid||[a,b].some(m=>m.vertices.some((v,i)=>i%11>=8&&v!==1)))
        throw Error(where+': field morph supports plain object colors only. Remove vertex colors and UV grid.');
      const left=grid(p.mesh,a,resolution),right=grid(q.mesh,b,resolution);
      // Each lattice value is affine in time. Its interior interval adjoins
      // one endpoint. The union must cover the entire transition.
      const A=Buffer.from(left.grid,'base64'),B=Buffer.from(right.grid,'base64');
      let until=0,since=1;
      for(let j=0;j<A.length;j+=2){
        const x=A.readInt16LE(j),y=B.readInt16LE(j);
        if(x<0&&y<0){until=1;since=0;break}
        if(x<0)until=Math.max(until,x/(x-y));
        if(y<0)since=Math.min(since,x/(x-y));
      }
      if(since>=until)throw Error(where+': field blend loses its interior. Align volumes or add an intermediate pose.');
      const field=fields.push({n:resolution,a:left,b:right})-1;
      result={method:'field',field,resolution};
    }
    pairs.set(key,result);
    return result;
  }
  return {fields,plan};
}
