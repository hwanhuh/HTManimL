// Coefficients shared by author-time layout, GPU and CPU. Column-major.
export const radians=Math.PI/180;
export const mv=(m,[x,y,z])=>[0,1,2].map(i=>m[i]*x+m[i+3]*y+m[i+6]*z);
const mul=(a,b)=>[0,3,6].flatMap(i=>mv(a,b.slice(i,i+3)));
export function rotate(angles){
  const [a,b,c]=angles.map(x=>x*radians);
  const [x,y,z]=[a,b,c].map(Math.cos), [u,v,w]=[a,b,c].map(Math.sin);
  return mul([z,w,0,-w,z,0,0,0,1],mul([y,0,-v,0,1,0,v,0,y],[1,0,0,0,x,u,0,-u,x]));
}
// Endpoints, rather than Euler angles, are the invariants of a rod.
// A crossing may collapse the rod for a single frame.
export function rodPose(a,b,radius){
  const [x,y,z]=b.map((v,i)=>v-a[i]),length=Math.hypot(x,y,z);
  return {position:a.map((v,i)=>(v+b[i])/2),
    scale:length>1e-10?[radius,length,radius]:[0,0,0],
    rotation:[Math.atan2(Math.hypot(x,z),y)/radians,Math.atan2(x,z)/radians,0]};
}
// A bound rod retains its radius even at a collapsed stop. Recompute its
// complete pose for fades, tracking and local-coordinate pins on either end.
export function boundObject(o,values){
  const {position,from,to}=o.bind;
  if(position!=null)return {...o,position:values[position]};
  const rod=[from==null?o.rod[0]:values[from],to==null?o.rod[1]:values[to]];
  const radius=o.rodRadius??o.scale[0];
  return {...o,rod,rodRadius:radius,...rodPose(...rod,radius)};
}
// Only imported Three.js snapshots use shortest-arc rotation. An authored
// 360° spin has a different meaning and must retain its complete turn.
export function snapshotRotation(a,b,t){
  const dot=a.reduce((v,x,i)=>v+x*b[i],0);
  const theta=Math.acos(Math.min(1,Math.abs(dot))),s=Math.sin(theta);
  const u=s<1e-6?1-t:Math.sin((1-t)*theta)/s;
  const v=(dot<0?-1:1)*(s<1e-6?t:Math.sin(t*theta)/s);
  const q=a.map((k,i)=>u*k+v*b[i]),len=Math.hypot(...q);
  const [x,y,z,w]=q.map(k=>k/len),pitch=2*(w*y-x*z);
  if(Math.abs(pitch)>1-1e-12)return [0,Math.sign(pitch)*90,Math.atan2(2*(w*z-x*y),1-2*(x*x+z*z))/radians];
  return [Math.atan2(2*(w*x+y*z),1-2*(x*x+y*y)),Math.asin(pitch),
    Math.atan2(2*(w*z+x*y),1-2*(y*y+z*z))].map(k=>k/radians);
}
export function view(c,orbit,aspect){
  const yaw=(c.yaw+orbit[0])*radians,pitch=Math.max(-90,Math.min(90,c.pitch+orbit[1]))*radians;
  const a=Math.cos(yaw),b=Math.sin(yaw),p=Math.cos(pitch),q=Math.sin(pitch);
  const f=1/Math.tan(c.fov*radians/2);
  const basis=mul(rotate([0,0,-(c.roll||0)]),[a,-b*q,b*p,0,p,q,-b,-a*q,a*p]);
  return {basis,target:c.target,distance:c.distance,f:[f/aspect,f]};
}
export const pointObject=point=>typeof point==='string'?point:point?.object;
// Read the same indexed vertices and morph phase as the renderer. A local
// coordinate is fixed in the object's frame, a triangle point deforms with it.
export function worldPoint(panel,point,meshes,buffers){
  const triple=v=>Array.isArray(v)&&v.length===3&&[...v].every(Number.isFinite);
  const fail=message=>{throw Error(panel.id+': '+message)};
  if(Array.isArray(point)){
    if(!triple(point))fail('expected a finite world point [x,y,z]');
    return point;
  }
  const id=pointObject(point),o=panel.objects.find(o=>o.id===id);
  if(!o)fail('unknown 3D point object '+id);
  if(o.glyph){
    const vector=o.glyph==='vectors',{index,end}=point;
    if(!Number.isInteger(index)||index<0||index>=o.count||
       Object.keys(point).some(k=>!['object','index','end'].includes(k))||
       (vector?!['from','to'].includes(end):end!==undefined))
      fail('expected a valid batch index'+(vector?' and end (from or to)':'')+' on '+id);
    const offset=index*(vector?6:3)+(end==='to'?3:0);
    const a=buffers[o.batch],b=buffers[o.batchTo];
    return [0,1,2].map(j=>{
      const k=offset+j;
      return b?a[k]+(b[k]-a[k])*o.phase:a[k];
    });
  }
  if(typeof point==='string')return o.position;
  let {local,triangle,weights}=point;
  if(Object.keys(point).some(k=>!['object','local','triangle','weights'].includes(k)))
    fail('unknown point property on '+id);
  if(local!==undefined){
    if(!triple(local)||triangle!==undefined||weights!==undefined)
      fail('use local:[x,y,z] alone on '+id);
  }else{
    const mesh=meshes[o.mesh],dest=meshes[o.meshTo];
    if(!Number.isInteger(triangle)||triangle<0||3*triangle>=mesh.indices.length||o.field!=null)
      fail('expected an indexed triangle in range on '+id);
    if(!triple(weights)||weights.some(x=>x<0||x>1)||Math.abs(weights[0]+weights[1]+weights[2]-1)>1e-9)
      fail('triangle weights on '+id+' must be three nonnegative numbers summing to one');
    local=[0,0,0];
    for(let j=0;j<3;j++){
      const index=11*mesh.indices[3*triangle+j];
      for(let k=0;k<3;k++){
        const a=mesh.vertices[index+k];
        local[k]+=weights[j]*(dest?a+(dest.vertices[index+k]-a)*o.phase:a);
      }
    }
  }
  const offset=mv(rotate(o.rotation),local.map((v,k)=>v*o.scale[k]));
  return o.position.map((v,k)=>v+offset[k]);
}
export function projectPoint(panel,point,orbit=[0,0],meshes,buffers){
  const {x,y,w,h,camera,angle=0}=panel;
  const c=view(camera,orbit,w/h);
  const world=worldPoint(panel,point,meshes,buffers);
  const [a,b,z]=mv(c.basis,world.map((u,i)=>u-c.target[i]));
  const depth=c.distance-z;
  if(depth<=c.distance*.005||depth>=c.distance*100)return null;
  const u=x+w/2*(1+c.f[0]*a/depth),v=y+h/2*(1-c.f[1]*b/depth);
  const [px,py]=panel.pivot??[x+w/2,y+h/2],r=angle*radians;
  return [px+Math.cos(r)*(u-px)-Math.sin(r)*(v-py),py+Math.sin(r)*(u-px)+Math.cos(r)*(v-py)];
}
