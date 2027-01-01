import {projectPoint,rodPose} from '../../assets/projection.mjs';
import {prepareCamera} from './camera.mjs';
import {glyphCompiler} from './instances.mjs';
import {textureCompiler} from './texture.mjs';
export {texture3d} from './texture.mjs';
export {dollyZoom} from './camera.mjs';
// All user functions run at compile time. The player receives poses and numeric buffers.
const finite=Number.isFinite, vec=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(finite);
const size3=s=>finite(s)?[s,s,s]:s;
const check=(ok,msg)=>{if(!ok)throw new Error(msg)};
const unit=v=>{const len=Math.hypot(...v)||1;return v.map(x=>x/len)};
const diff=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];

export const view3d=(id,x,y,w,h,options={})=>({type:'view3d',id,x,y,w,h,...options});
export const points3d=(id,positions,options={})=>({id,glyph:'points',positions,...options});
export const vectors3d=(id,from,to,options={})=>({id,glyph:'vectors',from,to,...options});
export const mesh3d=(id,geometry,options={})=>({id,geometry,...options});
export const box3d=(id,position,size,options={})=>mesh3d(id,'box',{position,scale:size3(size),...options});
export const sphere3d=(id,position,radius,options={})=>mesh3d(id,'sphere',{position,scale:size3(radius),...options});
export const cylinder3d=(id,position,radius,height,options={})=>mesh3d(id,'cylinder',{position,scale:[radius,height,radius],...options});
export function rod3d(id,from,to,radius,options={}){
  check(vec(from,3)&&vec(to,3),id+': invalid rod endpoints');
  const pose=rodPose(from,to,radius);
  check(pose.scale[1]>0||options.bind!=null,id+': zero length rod');
  if(options.bind!=null){
    check(finite(radius)&&radius>0,id+': invalid rod radius');
    check(!['position','rotation','scale'].some(k=>Object.hasOwn(options,k)),id+': bound rod endpoints conflict with transforms');
  }
  return mesh3d(id,'cylinder',{...pose,rod:[from,to],...options,...(options.bind!=null?{rodRadius:radius}:{})});
}

function sampled(fn,m,n,colorAt){
  check([m,n].every(v=>Number.isInteger(v)&&v>0&&v<=512),'Expected 1–512 subdivisions per axis');
  const positions=[],uv=[],indices=[],colors=[];
  for(let j=0;j<=n;j++)for(let i=0;i<=m;i++){
    const u=i/m,v=j/n,p=fn(u,v);
    check(vec(p,3),'Surface must return a finite [x,y,z] at '+[u,v]);
    positions.push(...p); uv.push(u,v);
    if(colorAt)colors.push(colorAt(u,v,p));
    if(i&&j){
      const d=j*(m+1)+i, a=d-m-2;
      indices.push(a,a+1,d,a,d,d-1);
    }
  }
  return {positions,indices,uv,...(colorAt?{colors}:{})};
}
export function surface3d(id,fn,{uSteps=32,vSteps=32,colorAt,...opts}={}){
  return mesh3d(id,sampled(fn,uSteps,vSteps,colorAt),{color:'#ffffff',...opts});
}
function primitive(kind){
  if(kind==='sphere'){
    const g=sampled((u,v)=>{
      const a=u*2*Math.PI,b=(v-.5)*Math.PI;
      return [Math.cos(b)*Math.sin(a),Math.sin(b),Math.cos(b)*Math.cos(a)];
    },32,20);
    g.normals=g.positions;
    return g;
  }
  const positions=[],normals=[],indices=[],uv=[];
  const add=(p,n,t=[0,0])=>{positions.push(...p);normals.push(...n);uv.push(...t);return positions.length/3-1};
  if(kind==='box'){
    for(let i=0;i<3;i++)for(const sign of [-1,1]){
      const normal=[0,0,0];normal[i]=sign;
      const start=positions.length/3;
      for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
        const p=normal.map(x=>x/2);
        p[(i+1)%3]=(u-.5)*sign; p[(i+2)%3]=v-.5;
        add(p,normal,[u,v]);
      }
      indices.push(start,start+1,start+2,start,start+2,start+3);
    }
  }else if(kind==='cylinder'){
    const point=i=>[Math.sin(Math.PI*i/16),Math.cos(Math.PI*i/16)];
    for(let i=0;i<32;i++){
      const [a,b]=point(i),[c,d]=point(i+1);
      const u=add([a,-.5,b],[a,0,b]),v=add([c,-.5,d],[c,0,d]);
      const w=add([a,.5,b],[a,0,b]),z=add([c,.5,d],[c,0,d]);
      indices.push(u,v,z,u,z,w);
      for(const sign of [-1,1]){
        const y=sign*.5,N=[0,sign,0];
        indices.push(add([0,y,0],N),add([a,y,b],N),add([c,y,d],N));
      }
    }
  }else throw Error('Unknown primitive '+kind);
  return {positions,normals,indices,uv};
}
const toArray=v=>ArrayBuffer.isView(v)?Array.from(v):v;
const round=x=>Math.round(x*1e6)/1e6;
function pack(input,resolveColor,where){
  const data=typeof input==='string'?primitive(input):input;
  const positions=toArray(data?.positions);
  let indices=toArray(data?.indices),edges;
  if(data?.faces!=null){
    check(indices==null&&Array.isArray(data.faces),where+': supply either faces or indices');
    indices=[];edges=[];
    // One bit per edge opposite a triangle vertex. Do not draw the AC
    // diagonal introduced when a convex ABCD is split into ABC and ACD.
    for(const f of data.faces){
      check(Array.isArray(f)&&(f.length===3||f.length===4)&&new Set(f).size===f.length,
        where+': each face needs three or four distinct vertex indices');
      const [a,b,c,d]=f;
      if(f.length===4){indices.push(a,b,c,a,c,d);edges.push(5,3)}
      else{indices.push(a,b,c);edges.push(7)}
    }
  }
  const n=positions?.length/3;
  check(Number.isInteger(n)&&n>=3&&vec(positions,n*3),where+': invalid positions');
  check(Array.isArray(indices)&&indices.length>=3&&indices.length%3===0&&indices.every(i=>Number.isInteger(i)&&i>=0&&i<n),where+': invalid triangle indices');
  let normals=toArray(data.normals);
  if(normals==null){
    normals=Array(n*3).fill(0);
    for(let k=0;k<indices.length;k+=3){
      const tri=indices.slice(k,k+3);
      const [a,b,c]=tri.map(i=>positions.slice(3*i,3*i+3));
      const normal=cross(diff(b,a),diff(c,a));
      for(const i of tri)for(let j=0;j<3;j++)normals[i*3+j]+=normal[j];
    }
  }
  check(vec(normals,n*3),where+': invalid normals');
  const uv=toArray(data.uv);
  if(uv!=null)check(vec(uv,n*2),where+': invalid uv coordinates');
  if(data.colors)check(Array.isArray(data.colors)&&data.colors.length===n,where+': expected one color per vertex');
  const vertices=[];
  for(let i=0;i<n;i++){
    const hex=resolveColor(data.colors?.[i]??'#ffffff');
    const normal=unit(normals.slice(3*i,3*i+3));
    vertices.push(...positions.slice(3*i,3*i+3),...normal,uv?.[2*i]??0,uv?.[2*i+1]??0,
      ...[1,3,5].map(j=>parseInt(hex.slice(j,j+2),16)/255));
  }
  return {vertices:vertices.map(round),indices,...(edges?{edges}:{}),kind:typeof input==='string'?input:'mesh'};
}

export function sceneCompiler(){
  const meshes=[], names=new Map(), known=new Map(), glyphs=glyphCompiler(), maps=textureCompiler();
  function prepare(n,where,resolveColor){
    const fail=msg=>{throw Error(where+': '+msg)};
    if(!(n.w>0&&n.h>0)||!Array.isArray(n.objects))fail('view3d needs positive bounds and an objects array');
    if(n.renderScale!==undefined&&(!finite(n.renderScale)||n.renderScale<=0))
      fail('renderScale needs a positive number');
    n.interactive??=false;
    if(typeof n.interactive!=='boolean'||(n.label!=null&&typeof n.label!=='string'))fail('invalid view3d controls or label');
    const ids=new Set();
    const rgb=v=>{const hex=resolveColor(v);if(hex==='none')fail('use an opaque 3D color');return hex};
    n.objects=n.objects.flat(Infinity).filter(o=>o!=null&&o!==false).map(o=>{
      const {id,geometry}=o;
      if(typeof id!=='string'||!id||ids.has(id))fail('missing or duplicate 3D object id '+id);
      ids.add(id);
      if(o.glyph==='points'||o.glyph==='vectors')return glyphs.pack(o,rgb,where);
      const scale=size3(o.scale??1),position=o.position??[0,0,0],rotation=o.rotation??[0,0,0];
      const collapsed=o.bind&&o.rod&&scale?.[1]===0&&o.rodRadius>0;
      if(![scale,position,rotation].every(v=>vec(v,3))||!collapsed&&scale.some(x=>x<=0))fail('invalid transform on '+id);
      const grid=o.grid??0;
      if(!finite(grid)||grid<0||grid>512)fail('invalid grid on '+id);
      const wire=o.wire===true?'#18333f':o.wire;
      const wireWidth=o.wireWidth??(wire?1.8:0);
      if(!finite(wireWidth)||wireWidth<0||(!wire&&wireWidth>0))fail('wireWidth needs a wire color and a nonnegative width on '+id);
      if(wire!=null&&wire!==false&&typeof wire!=='string')fail('invalid wire on '+id);
      const material=maps.prepare(o,fail);
      if(!known.has(geometry)){
        const model=pack(geometry,rgb,where+' / '+id);
        const key=typeof geometry==='string'?geometry:JSON.stringify(model);
        if(!names.has(key))names.set(key,meshes.push(model)-1);
        known.set(geometry,names.get(key));
      }
      if(o.morph!=null&&![true,false,'auto','radial','field'].includes(o.morph))fail('invalid mesh morph');
      if(o.resolution!=null&&(!Number.isInteger(o.resolution)||o.resolution<12||o.resolution>64))fail('resolution must be 12–64');
      const same=(a,b)=>a.every((x,i)=>x===b[i]);
      // Overrides on a spread copy opt out of derived transforms.
      const rod=o.rod&&rodPose(...o.rod,scale[0]);
      const ends=rod&&same(position,rod.position)&&same(rotation,rod.rotation)&&same(scale,rod.scale)?{rod:o.rod}:{};
      const snapshot=o.snapshot&&same(rotation,o.snapshot.angles)?{quaternion:o.snapshot.q}:{};
      const live=o.bind?{bind:o.bind,...(o.rod?{rodRadius:o.rodRadius}:{})}:{};
      return {id,...ends,...snapshot,...live,...material,mesh:known.get(geometry),...(wire?{wire:rgb(wire),wireWidth}:{}),...(o.morph?{morph:o.morph,resolution:o.resolution}:{}),position,scale,rotation,grid,color:rgb(o.color??(o.texture?'#ffffff':'$accent'))};
    });
    n.camera=prepareCamera(n,meshes,fail,glyphs.buffers);
  }
  return {meshes,prepare,batches:glyphs.batches,buffers:glyphs.buffers,textures:maps.textures};
}

// Project the authored pose through the same camera used for playback.
export function project3d(panel,point){
  if(panel?.type!=='view3d')throw Error('project3d needs a view3d node');
  if(panel.camera?.bind||panel.objects?.flat(Infinity).some(o=>o?.bind))
    throw Error('project3d needs a static pose. Use pin for live 3D bindings.');
  const copy={...panel};
  const compiler=sceneCompiler();
  compiler.prepare(copy,panel.id,()=>'#ffffff');
  const projected=projectPoint(copy,point,undefined,compiler.meshes,compiler.buffers);
  if(!projected)throw Error('project3d point outside camera depth range');
  return projected;
}
