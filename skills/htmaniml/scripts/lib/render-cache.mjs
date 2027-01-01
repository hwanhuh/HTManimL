// Only the PNG at a given clock position is reusable. Always apply the
// current hold count, encode settings, audio and subtitles to this run.
import {createHash,randomUUID} from 'node:crypto';
import {mkdir,open,rename,rm,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';

const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');

// Table indices may change everywhere after a single edit. Use a local
// numbering per transition to preserve identity tests (e.g. two distinct
// images with identical pixels) and fingerprint only the referenced data.
function transitionKeys({deck,html,width,height,fps,theme,lang},browser){
  const {scenes,images,formulas,textures,meshes,batches,fields,programs,bindingTables,...settings}=deck;
  // A constant table may feed many programs. Fingerprint it once, in place
  // of its deck-wide index, without invalidating unrelated transitions.
  const tables=bindingTables?.map(digest);
  const graphs=tables?programs.map(p=>({...p,ops:p.ops.map(op=>op[2]?.table==null?op:
    [op[0],op[1],{table:tables[op[2].table]}])})):programs;
  const tag='<script id="motion-data" type="application/json">';
  const start=html.indexOf(tag),end=html.indexOf('</script>',start+tag.length);
  if(start<0||end<0)throw Error('Expected compiled HTManimL data for --cache.');
  const player=createHash('sha256').update(html.slice(0,start)).update(html.slice(end)).digest('hex');
  const base=digest([player,settings,lang??deck.lang,theme,width,height,fps,browser,process.platform,process.arch]);
  const fingerprints=new Map();
  return (scene,step)=>{
    const current=scenes[scene].steps[step];
    const prior=step?scenes[scene].steps[step-1]:scenes[scene-1]?.steps.at(-1);
    const local=new Map();
    function ref(pool,index){
      if(index==null)return;
      if(!fingerprints.has(pool))fingerprints.set(pool,new Map());
      const table=fingerprints.get(pool);
      if(!table.has(index))table.set(index,digest(pool[index]));
      if(!local.has(pool))local.set(pool,new Map());
      const ids=local.get(pool);
      if(!ids.has(index))ids.set(index,ids.size);
      return [ids.get(index),table.get(index)];
    }
    function object(o,arrival){
      const pair=arrival?o.correspondence:null;
      const correspondence=pair?.method==='field'?{...pair,field:ref(fields,pair.field)}:
        pair?{...pair,a:ref(meshes,pair.a),b:ref(meshes,pair.b)}:undefined;
      return {...o,texture:ref(textures,o.texture),mesh:ref(meshes,o.mesh),batch:ref(batches,o.batch),correspondence};
    }
    function node(n,arrival){
      if(n.type==='view3d')return {...n,objects:n.objects.map(o=>object(o,arrival))};
      if(n.type==='image')return {...n,image:ref(images,n.image)};
      const language=lang??deck.lang;
      if(n.type==='math')return {...n,formulas:ref(formulas,n.formulas[language])};
      if(n.runs)return {...n,runs:n.runs[language]?.map(v=>typeof v==='number'?ref(formulas,v):v)};
      return n;
    }
    function pose(p,arrival){
      // The next transition sees only the preceding boundary pose. Its
      // arrival beats, timeline and mesh correspondence have already ended.
      const {params,bindingScene,camera2d,layout}=p;
      const props=arrival?p:{params,bindingScene,camera2d,layout};
      return {...props,program:ref(graphs,p.program),nodes:p.nodes.map(n=>node(n,arrival)),
        beats:props.beats?.map(b=>pose(b,true))};
    }
    return digest([base,scene,step,prior&&pose(prior,false),pose(current,true)]);
  };
}

// A checksum covers both the sample key and bytes. A partial write, a
// swapped entry or a damaged file can never supply an unchecked frame.
const checksum=(key,bytes)=>createHash('sha256').update(key).update(bytes).digest();
async function readFrame(file,key,limit){
  let handle;
  try{
    handle=await open(file,'r');
    const info=await handle.stat();
    if(!info.isFile()||info.size<=32||info.size>limit)return;
    const data=await handle.readFile(),bytes=data.subarray(32);
    if(checksum(key,bytes).equals(data.subarray(0,32)))return bytes;
  }catch(error){
    if(error.code!=='ENOENT')throw error;
  }finally{await handle?.close()}
}

export function renderCache(options,browser){
  const keyFor=transitionKeys(options,browser);
  // Bump this directory version for changes to screenshot setup or format.
  const root=resolve(options.cache,'htmaniml-v1');
  const limit=5*options.width*options.height+65536;
  const steps=new Map();
  let hits=0,misses=0;
  return {
    async capture(sample,paint){
      const {scene,step,t}=sample,id=scene+'.'+step;
      if(!steps.has(id))steps.set(id,{key:keyFor(scene,step)});
      const segment=steps.get(id),dir=join(root,segment.key);
      const key=digest([segment.key,t]),file=join(dir,key+'.frame');
      const found=await readFrame(file,key,limit);
      if(found){hits++;return found}
      misses++;
      segment.ready??=mkdir(dir,{recursive:true});
      await segment.ready;
      const bytes=await paint(sample),temp=join(dir,randomUUID()+'.tmp');
      try{
        await writeFile(temp,[checksum(key,bytes),bytes],{flag:'wx'});
        await rename(temp,file);
      }finally{await rm(temp,{force:true})}
      return bytes;
    },
    get stats(){
      const renderedSteps=[...steps.values()].filter(s=>s.ready).length;
      return {hits,misses,reusedSteps:steps.size-renderedSteps,renderedSteps};
    }
  };
}
