import {pointObject} from '../../assets/projection.mjs';

// Run after validation, projection, framing and timeline resolution. An ID
// used by a pin or a per-object track always stays directly addressable.
// Only pool stationary objects with the same lifetimes and materials.
export function poolInstances(frames){
  const views=new Map(),batches=[];
  const view=id=>{
    if(!views.has(id))views.set(id,{nodes:[],skip:new Set()});
    return views.get(id);
  };
  for(const frame of frames){
    for(const n of frame.nodes){
      if(n.type==='view3d'){
        view(n.id).nodes.push(n);
        if(n.camera.track)view(n.id).skip.add(pointObject(n.camera.track));
      }
      if(pointObject(n.pin?.point))view(n.pin.view).skip.add(pointObject(n.pin.point));
    }
    for(const rule of frame.expect??[])for(const ref of [rule,rule.distanceTo])
      if(ref?.object!=null)view(ref.target).skip.add(ref.object);
    for(const row of frame.timeline?.tracks??[])if(row.object!=null)view(row.id).skip.add(row.object);
  }
  for(const {nodes,skip} of views.values()){
    if(nodes.every(n=>n.objects.length<32))continue;
    const items=new Map();
    nodes.forEach((n,i)=>{
      for(const o of n.objects){
        if(skip.has(o.id))continue;
        const first=items.get(o.id);
        if(o.morph||first&&JSON.stringify(first.o)!==JSON.stringify(o)){skip.add(o.id);continue}
        if(!first)items.set(o.id,{o,at:[i]});
        else first.at.push(i);
      }
    });
    const groups=new Map();
    for(const {o,at} of items.values()){
      if(skip.has(o.id))continue;
      const key=JSON.stringify([at,o.mesh,o.color,o.scale,o.rotation,o.grid,o.wire,o.wireWidth]);
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(o);
    }
    const replaced=new Map();
    for(const group of groups.values()){
      if(group.length<32)continue;
      const raw=Buffer.alloc(12*group.length);
      group.forEach((o,i)=>{
        o.position.forEach((x,j)=>raw.writeFloatLE(x,12*i+4*j));
        replaced.set(o.id,null);
      });
      const first=group[0],batch=batches.push(raw.toString('base64'))-1;
      replaced.set(first.id,{...first,position:[0,0,0],batch,count:group.length});
    }
    if(replaced.size)for(const n of nodes)
      n.objects=n.objects.map(o=>replaced.has(o.id)?replaced.get(o.id):o).filter(Boolean);
  }
  return batches;
}
