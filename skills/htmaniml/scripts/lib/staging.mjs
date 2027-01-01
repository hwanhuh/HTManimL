export {frame2d,arrange,nextTo,alignTo,alignTerms,surround} from './layout.mjs';
import {inGroup} from './layout.mjs';
// Authoring helpers expand into ordinary poses. They never depend on
// which frames happened to be visited before the current one.
export const group=(id,nodes,style={})=>{
  if(typeof id!=='string'||!id)throw Error('group requires a name');
  return [nodes].flat(Infinity).filter(Boolean).map(n=>({
    ...n,...style,...(n.group&&n.group!==id?{groups:[...new Set([...(n.groups??[]),n.group])]}:{}),group:id
  }));
};
export function bridge(from,to,{duration=1400,beats=[],...options}={}){
  if(to.beats?.length)throw Error('bridge needs a destination without existing beats');
  if(!(Number.isFinite(duration)&&duration>0))throw Error('bridge duration must be positive');
  const select=(step,keys)=>{
    if(!Array.isArray(keys))throw Error('keep and take must be arrays of IDs or groups');
    const nodes=step.nodes.flat(Infinity).filter(Boolean);
    for(const k of keys)if(!nodes.some(n=>n.id===k||inGroup(n,k)))
      throw Error('bridge cannot find '+k);
    return nodes.filter(n=>keys.includes(n.id)||keys.some(k=>inGroup(n,k)));
  };
  // A via point and a camera path describe the journey into a pose.
  // Keeping that pose must never start the journey a second time.
  const hold=({via,enterFrom,delay,span,termFrom,...mark})=>{
    if(mark.camera){
      const {turns,keyframes,...pose}=mark.camera;
      mark.camera=pose;
    }
    return mark;
  };
  let taken=new Set();
  const stages=beats.map(({keep=[],take=[],nodes=[],...pose})=>{
    // An explicit intermediate pose wins over an inherited mark.
    const items=new Map();
    for(const n of select(from,keep))items.set(n.id,hold(n));
    const arriving=select(to,take);
    for(const n of arriving)items.set(n.id,taken.has(n.id)?hold(n):n);
    taken=new Set(arriving.map(n=>n.id));
    for(const n of nodes.flat(Infinity).filter(Boolean)){
      items.set(n.id,n);
      taken.delete(n.id);
    }
    return {...pose,nodes:[...items.values()]};
  });
  const nodes=taken.size?to.nodes.flat(Infinity).filter(Boolean).map(n=>taken.has(n.id)?hold(n):n):to.nodes;
  return {...to,...options,duration,nodes,beats:stages};
}
