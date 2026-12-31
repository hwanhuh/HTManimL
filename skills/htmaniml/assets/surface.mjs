// Intersections live on global lattice edges. Construct oriented polygons
// from their common face contours. Neighbor cells see opposite windings of
// exactly the same segments, including alternating signs on a saddle face.
export function fieldCases(){
  const faces=[[0,4,6,2],[1,3,7,5],[0,1,5,4],[2,6,7,3],[0,2,3,1],[4,5,7,6]];
  const edge=(a,b)=>3*Math.min(a,b)+((a^b)===1?0:(a^b)===2?1:2);
  return Array.from({length:256},(_,mask)=>{
    const inside=i=>mask&(1<<i);
    const next=new Map(),loops=[];
    for(const f of faces)for(let i=0;i<4;i++){
      const a=f[i],b=f[(i+1)%4];
      if(inside(a)||!inside(b))continue;
      // Each negative run gets a separate segment. In a checkerboard this
      // connects around the two interior corners, independent of face order.
      let end=i+1;
      while(inside(f[(end+1)%4]))end++;
      next.set(edge(a,b),edge(f[end%4],f[(end+1)%4]));
    }
    while(next.size){
      const first=next.keys().next().value,cycle=[];
      let e=first;
      do {
        cycle.push(e);
        const to=next.get(e);
        if(to==null)throw Error('Broken contour');
        next.delete(e);e=to;
      }while(e!==first);
      loops.push(cycle);
    }
    return loops;
  });
}
export function fieldSampler(pair){
  const {a,b,n}=pair,N=n**3,step=2.4/(n-1),stride=[1,n,n*n];
  const offsets=[0,1,n,n+1,n*n,n*n+1,n*n+n,n*n+n+1];
  const cases=fieldCases();
  function decode(s){
    const bytes=atob(s),out=new Int16Array(N);
    for(let i=0;i<N;i++)out[i]=bytes.charCodeAt(i*2)|(bytes.charCodeAt(2*i+1)<<8);
    return out;
  }
  const A=decode(a.grid),B=decode(b.grid),cells=[],values=new Float32Array(N);
  for(let z=0;z<n-1;z++)for(let y=0;y<n-1;y++)for(let x=0;x<n-1;x++){
    const k=x+n*(y+n*z);
    let lo=Infinity,hi=-Infinity;
    for(const d of offsets){
      lo=Math.min(lo,A[k+d],B[k+d]);hi=Math.max(hi,A[k+d],B[k+d]);
    }
    if(lo<=0&&hi>0)cells.push(k);
  }
  const slots=new Int32Array(3*N),poly=new Int32Array(12);
  let vertices=new Float32Array(11*4*n*n),indices=new Uint32Array(30*n*n);
  const scale=[0,0,0],ctr=[0,0,0];
  const grow=buf=>{const out=new buf.constructor(buf.length*2);out.set(buf);return out};
  function put(index,x,y,z,nx,ny,nz){
    const i=index*11,r=Math.hypot(nx,ny,nz)||1;
    if(i+11>vertices.length)vertices=grow(vertices);
    vertices[i]=x;vertices[i+1]=y;vertices[i+2]=z;
    vertices[i+3]=nx/r;vertices[i+4]=ny/r;vertices[i+5]=nz/r;
    vertices[i+8]=vertices[i+9]=vertices[i+10]=1;
  }
  function deriv(k,s){
    const c=Math.floor(k/s)%n;
    if(c===0)return 2*(values[k+s]-values[k]);
    if(c===n-1)return 2*(values[k]-values[k-s]);
    return values[k+s]-values[k-s];
  }
  let last,mesh;
  return phase=>{
    if(phase===last)return mesh;
    for(let i=0;i<3;i++){
      scale[i]=a.scale[i]+(b.scale[i]-a.scale[i])*phase;
      ctr[i]=a.center[i]+(b.center[i]-a.center[i])*phase;
    }
    for(let i=0;i<N;i++){
      const d=A[i]+(B[i]-A[i])*phase;
      values[i]=Math.abs(d)<.01?.01:d;
    }
    slots.fill(-1);
    let count=0,num=0;
    for(let c=0;c<cells.length;c++){
      const k=cells[c];
      let mask=0;
      for(let i=0;i<8;i++)if(values[k+offsets[i]]<0)mask|=1<<i;
      if(!mask||mask===255)continue;
      const loops=cases[mask];
      for(let l=0;l<loops.length;l++){
        const loop=loops[l],m=loop.length;
        let x=0,y=0,z=0,nx=0,ny=0,nz=0;
        for(let j=0;j<m;j++){
          const e=loop[j],axis=e%3,p=k+offsets[Math.floor(e/3)],slot=3*p+axis;
          let id=slots[slot];
          if(id===-1){
            const q=p+stride[axis],t=values[p]/(values[p]-values[q]);
            const X=p%n+(axis===0?t:0),Y=Math.floor(p/n)%n+(axis===1?t:0),Z=Math.floor(p/(n*n))+(axis===2?t:0);
            id=slots[slot]=count++;
            put(id,ctr[0]+scale[0]*(step*X-1.2),ctr[1]+scale[1]*(step*Y-1.2),ctr[2]+scale[2]*(step*Z-1.2),
              ((1-t)*deriv(p,1)+t*deriv(q,1))/scale[0],
              ((1-t)*deriv(p,n)+t*deriv(q,n))/scale[1],
              ((1-t)*deriv(p,n*n)+t*deriv(q,n*n))/scale[2]);
          }
          poly[j]=id;
          const i=id*11;
          x+=vertices[i];y+=vertices[i+1];z+=vertices[i+2];
          nx+=vertices[i+3];ny+=vertices[i+4];nz+=vertices[i+5];
        }
        if(num+3*m>indices.length)indices=grow(indices);
        if(m===3){
          indices[num++]=poly[0];indices[num++]=poly[1];indices[num++]=poly[2];
        }else{
          // A fan per loop prevents two components sharing a cell vertex.
          const id=count++;
          put(id,x/m,y/m,z/m,nx,ny,nz);
          for(let j=0;j<m;j++){
            indices[num++]=id;indices[num++]=poly[j];indices[num++]=poly[(j+1)%m];
          }
        }
      }
    }
    last=phase;
    mesh={kind:'field',vertices:vertices.subarray(0,11*count),indices:indices.subarray(0,num)};
    return mesh;
  };
}
