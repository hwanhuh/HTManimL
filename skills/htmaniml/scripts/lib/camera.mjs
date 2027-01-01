import {worldPoint} from '../../assets/projection.mjs';

// Solve framing in world space. Use a bounding sphere so rotating the
// camera around a fitted object never reveals a clipped corner.
const finite=Number.isFinite;
const vector=v=>Array.isArray(v)&&v.length===3&&v.every(finite);
function bounds(objects,meshes,buffers){
  const lo=[Infinity,Infinity,Infinity],hi=lo.map(v=>-v);
  let radius=0;
  const used=new Map();
  function each(fn){
    for(const obj of objects){
      if(obj.glyph){
        const data=buffers[obj.batch];
        for(let k=0;k<data.length;k+=3)fn([data[k],data[k+1],data[k+2]]);
        continue;
      }
      const m=meshes[obj.mesh].vertices;
      const [x,y,z]=obj.rotation.map(a=>a*Math.PI/180);
      const sx=Math.sin(x),sy=Math.sin(y),sz=Math.sin(z),cx=Math.cos(x),cy=Math.cos(y),cz=Math.cos(z);
      if(!used.has(obj.mesh))used.set(obj.mesh,new Set(meshes[obj.mesh].indices));
      for(const i of used.get(obj.mesh)){
        const k=i*11;
        const u=m[k]*obj.scale[0], v=m[k+1]*obj.scale[1], w=m[k+2]*obj.scale[2];
        const a=cy*u+sy*(sx*v+cx*w), b=cx*v-sx*w;
        fn([cz*a-sz*b+obj.position[0], sz*a+cz*b+obj.position[1],
          -sy*u+cy*(sx*v+cx*w)+obj.position[2]]);
      }
    }
  }
  each(p=>{for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],p[i]);hi[i]=Math.max(hi[i],p[i])}});
  const center=lo.map((x,i)=>(x+hi[i])/2);
  each(p=>{radius=Math.max(radius,Math.hypot(...p.map((v,i)=>v-center[i])))});
  return {center,radius};
}
export function prepareCamera(n,meshes,fail,buffers){
  const defaults={yaw:30,pitch:23,roll:0,distance:8,fov:38,target:[0,0,0]};
  function pose(raw,inherited){
    const {yaw,pitch,roll,fov}=Object.assign({},inherited,raw);
    let {distance,target}=Object.assign({},inherited,raw);
    const {fit,padding=1.13,turns=0}=raw;
    if(![yaw,pitch,roll,fov,distance,padding].every(finite)||!Number.isInteger(turns)||
      Math.abs(pitch)>90||fov<5||fov>150||distance<=0||padding<1)fail('invalid camera');
    const select=ids=>{
      if(ids===true&&n.objects.length)return n.objects;
      const list=Array.isArray(ids)?ids:[ids];
      if(!list.length)fail('camera selection cannot be empty');
      return list.map(id=>{
        const item=n.objects.find(o=>o.id===id);
        if(!item)fail('unknown camera subject '+id);
        return item;
      });
    };
    if(fit!=null){
      const {center,radius}=bounds(select(fit),meshes,buffers);
      if(!(radius>0))fail('camera subject has no extent');
      target=center;
      const half=Math.atan(Math.tan(fov*Math.PI/360)*Math.min(1,n.w/n.h));
      distance=radius*padding/Math.sin(half);
    }else if(typeof target==='string')target=bounds(select(target),meshes,buffers).center;
    if(!vector(target))fail('invalid camera target');
    return {yaw,pitch,roll,fov,distance,target,turns};
  }
  const raw=n.camera??{}, {track}=raw;
  if(track!==undefined&&(raw.target!==undefined||raw.fit!==undefined||Array.isArray(track)))
    fail('camera.track needs an object point without target or fit');
  const end=pose(raw,defaults);
  if(track!==undefined){
    try{end.target=worldPoint(n,track,meshes,buffers)}
    catch(err){fail('camera.track: '+err.message)}
    end.track=track;
  }
  if(!Array.isArray(raw.keyframes??[]))fail('camera.keyframes must be an array');
  let t=0;
  const keyframes=(raw.keyframes??[]).map(v=>{
    if(!finite(v?.at)||v.at<=t||v.at>=1||v.keyframes!=null)fail('camera keyframes must increase strictly between 0 and 1');
    if(v.bind!==undefined||raw.bind&&(v.target!==undefined||v.fit!==undefined))
      fail('set camera.bind on the pose and omit target and fit from its keyframes');
    if(v.track!==undefined||track!==undefined&&(v.target!==undefined||v.fit!==undefined))
      fail('set camera.track on the pose and omit target and fit from its keyframes');
    t=v.at;
    return {at:t,...pose(v,end)};
  });
  return {...end,keyframes,...(raw.bind?{bind:raw.bind}:{})};
}
export function dollyZoom(camera,fov){
  if(!finite(camera?.distance)||camera.distance<=0||![camera.fov,fov].every(d=>finite(d)&&d>=5&&d<=150))
    throw Error('dollyZoom requires a positive distance and two valid FOV values');
  const {fit,keyframes,...pose}=camera;
  return {...pose,fov,distance:camera.distance*Math.tan(camera.fov*Math.PI/360)/Math.tan(fov*Math.PI/360)};
}
