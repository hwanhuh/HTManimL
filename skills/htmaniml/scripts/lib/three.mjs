import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
export const threeCore=()=>require('../vendor/three.cjs');

// Snapshot at author time. The browser gets the same compact buffers and
// poses used by the built-in renderer, including the non-WebGL fallback.
function extract(g,vertexColors,T){
  const pos=g.getAttribute('position');
  if(!pos||pos.itemSize!==3)throw Error('Three.js geometry needs a position attribute');
  const copy=(attr,n)=>Array.from({length:attr.count},(_,i)=>
    [attr.getX(i),attr.getY(i),...(n===3?[attr.getZ(i)]:[])]).flat();
  const normal=g.getAttribute('normal'),uv=g.getAttribute('uv');
  const index=g.getIndex(), max=index?index.count:pos.count;
  const start=g.drawRange.start,end=Math.min(max,start+g.drawRange.count);
  const data={positions:copy(pos,3),indices:Array.from({length:end-start},(_,i)=>index?index.getX(i+start):i+start)};
  if(normal)data.normals=copy(normal,3);
  if(uv)data.uv=copy(uv,2);
  const color=vertexColors&&g.getAttribute('color');
  if(color)data.colors=Array.from({length:color.count},(_,i)=>
    '#'+new T.Color(color.getX(i),color.getY(i),color.getZ(i)).getHexString());
  return data;
}
export function fromThree(id,root,options={}){
  const T=threeCore();
  if(root?.isBufferGeometry)return [{id,geometry:extract(root,true,T),color:'#ffffff',...options}];
  if(!root?.isObject3D)throw Error(id+': expected a Three.js Object3D or BufferGeometry');
  const cache=new Map(), result=[];
  root.updateWorldMatrix(true,true);
  function visit(obj,key){
    if(!obj.visible)return;
    if(obj.isMesh){
      const mat=obj.material;
      if(Array.isArray(mat)||obj.isSkinnedMesh||obj.morphTargetInfluences?.length||mat?.map||mat?.isShaderMaterial)
        throw Error(key+': use a static mesh and one solid-color material per mesh');
      if(mat?.opacity!==1||mat?.transparent)throw Error(key+': transparent materials are unsupported');
      const count=obj.isInstancedMesh?obj.count:1;
      for(let j=0;j<count;j++){
        const world=obj.matrixWorld.clone(),color=mat.color?.clone()??new T.Color(1,1,1);
        if(obj.isInstancedMesh){
          const local=new T.Matrix4();
          obj.getMatrixAt(j,local);world.multiply(local);
          if(obj.instanceColor){const tint=new T.Color();obj.getColorAt(j,tint);color.multiply(tint)}
        }
        const p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3();
        world.decompose(p,q,s);
        if(Math.min(...s.toArray())<=0)throw Error(key+': positive scale required');
        const reconstructed=new T.Matrix4().compose(p,q,s);
        if(reconstructed.elements.some((v,i)=>Math.abs(v-world.elements[i])>1e-5))
          throw Error(key+': bake shear into the geometry before converting');
        const euler=new T.Euler().setFromQuaternion(q,'ZYX');
        const cacheKey=obj.geometry.uuid+':'+Boolean(mat.vertexColors);
        if(!cache.has(cacheKey))cache.set(cacheKey,extract(obj.geometry,mat.vertexColors,T));
        const rotation=[euler.x,euler.y,euler.z].map(T.MathUtils.radToDeg);
        result.push({id:obj.isInstancedMesh?key+':'+j:key,geometry:cache.get(cacheKey),color:'#'+color.getHexString(),
          position:p.toArray(),rotation,snapshot:{angles:rotation.slice(),q:q.normalize().toArray()},scale:s.toArray(),...options});
      }
    }
    if(obj.isLine||obj.isPoints||obj.isSprite)throw Error(key+': use triangle geometry, e.g. TubeGeometry for curves');
    obj.children.forEach((child,i)=>visit(child,key+':'+(child.name||i)));
  }
  visit(root,id);
  if(!result.length)throw Error(id+': no visible meshes');
  return result;
}
