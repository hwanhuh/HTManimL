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
export function projectPoint(panel,point,orbit=[0,0]){
  const {x,y,w,h,camera,angle=0}=panel;
  const c=view(camera,orbit,w/h);
  const world=typeof point==='string'?panel.objects.find(o=>o.id===point)?.position:point;
  if(!Array.isArray(world)||world.length!==3||!world.every(Number.isFinite))
    throw Error('Expected a world point or object ID in '+panel.id+': '+point);
  const [a,b,z]=mv(c.basis,world.map((u,i)=>u-c.target[i]));
  const depth=c.distance-z;
  if(depth<=c.distance*.005||depth>=c.distance*100)return null;
  const u=x+w/2*(1+c.f[0]*a/depth),v=y+h/2*(1-c.f[1]*b/depth);
  const [px,py]=panel.pivot??[x+w/2,y+h/2],r=angle*radians;
  return [px+Math.cos(r)*(u-px)-Math.sin(r)*(v-py),py+Math.sin(r)*(u-px)+Math.cos(r)*(v-py)];
}
