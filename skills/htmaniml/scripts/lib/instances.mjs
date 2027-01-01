import {pointObject} from '../../assets/projection.mjs';

// Run after validation, projection, framing and timeline resolution. An ID
// used by a pin or a per-object track always stays directly addressable.
// Only pool stationary objects with the same lifetimes and materials.
export function poolInstances(frames,batches=[]){
  const views=new Map();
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
        if(o.batch!=null||o.texture!=null||o.uvClip||o.bind||o.morph||first&&JSON.stringify(first.o)!==JSON.stringify(o)){skip.add(o.id);continue}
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

// A row is xyz for a point or xyz xyz for a directed segment. Store each
// field once. No per-member objects, expression slots or timeline entries.
export function glyphCompiler(){
  const batches=[],buffers=[],known=new Map();
  function pack(o,color,where){
    const fail=msg=>{throw Error(where+' / '+o.id+': '+msg)};
    const vector=o.glyph==='vectors',style=vector?'width':'size';
    const fields=['id','glyph','color',style,...(vector?['from','to']:['positions'])];
    for(const k of Object.keys(o))if(!fields.includes(k))fail('unsupported batch field '+k);
    const size=o[style]??(vector?2:4);
    if(!Number.isFinite(size)||size<=0)fail('expected positive '+style);
    function triples(input){
      if(Array.isArray(input)&&Array.isArray(input[0])){
        if(!Array.from(input).every(v=>Array.isArray(v)&&v.length===3&&Array.from(v).every(Number.isFinite)))
          fail('expected xyz triples');
        input=input.flat();
      }
      if(!(Array.isArray(input)||ArrayBuffer.isView(input))||!input.length||input.length%3)
        fail('expected a nonempty array of xyz triples');
      return input;
    }
    const a=triples(vector?o.from:o.positions),b=vector?triples(o.to):null;
    if(b&&a.length!==b.length)fail('expected matching origins and endpoints');
    const count=a.length/3,stride=vector?6:3;
    const raw=Buffer.alloc(4*stride*count);
    for(let i=0;i<count;i++)for(let j=0;j<stride;j++){
      const v=(j<3?a:b)[i*3+j%3];
      if(!Number.isFinite(v)||!Number.isFinite(Math.fround(v)))fail('expected finite float32 coordinates at row '+i);
      raw.writeFloatLE(v,4*(i*stride+j));
    }
    const key=raw.toString('base64');
    if(!known.has(key)){
      known.set(key,batches.push(key)-1);
      buffers.push(new Float32Array(raw.buffer,raw.byteOffset,raw.length/4));
    }
    return {id:o.id,glyph:o.glyph,size,color:color(o.color??'$accent'),batch:known.get(key),count};
  }
  return {pack,batches,buffers};
}
