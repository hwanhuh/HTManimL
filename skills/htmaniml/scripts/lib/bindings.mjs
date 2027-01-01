import {bindingMath,bindingEvaluator,boundNode,boundCamera} from '../../assets/bindings.mjs';
import {boundObject} from '../../assets/projection.mjs';

// Only literal table entries can be strings other than names.
const selectors=['lookup','bucket','fixed','choose','paint'];
const components=['x','y','z'];
export const expr=Object.freeze(Object.fromEntries([...Object.keys(bindingMath),...components,...selectors]
  .map(op=>[op,(...args)=>({op,args})])));

const fields={
  circle:['x','y','r','fill','stroke'], rect:['x','y','w','h','rx','fill','stroke'],
  text:['x','y','number','text','fill','stroke'], math:['x','y','fill'],
  image:['x','y','w','h'], view3d:['x','y','w','h'],
  line:['x1','y1','x2','y2','stroke'], polyline:['points','draw','fill','stroke'],
  link:['draw','stroke'], path:['fill','stroke']
};
const pairs={position:['x','y'],from:['x1','y1'],to:['x2','y2']};
const record=v=>v&&typeof v==='object'&&!Array.isArray(v)&&
  [Object.prototype,null].includes(Object.getPrototypeOf(v));

export function bindingCompiler(languages,color){
  const programs=[],pool=new Map(),tables=[],tableIds=new Map(),known=new WeakMap();

  const nested=n=>n?.type==='view3d'&&(n.camera?.bind!==undefined||
    Array.isArray(n.objects)&&n.objects.flat(Infinity).some(o=>o?.bind!==undefined));

  // Validate and copy every row, including entries unreachable at either stop.
  // Reused arrays are scanned once. Equal literals across different programs
  // share one serialized table as well.
  function table(kind,source,where){
    const fail=message=>{throw Error(where+': '+message)};
    if(!Array.isArray(source)||!source.length)fail('expected a nonempty literal array');
    if(known.get(source)?.has(kind))return known.get(source).get(kind);
    const size=Array.isArray(source[0])?source[0].length:0;
    const rows=Array.from(source,(row,i)=>{
      if(kind==='bucket'){
        if(!Number.isFinite(row)||i&&row<=source[i-1])fail('bounds must be finite and strictly increasing');
      }else if(kind==='lookup'){
        if(size){
          if(![2,3].includes(size)||!Array.isArray(row)||row.length!==size||!Array.from(row).every(Number.isFinite))
            fail('row '+i+' needs a matching finite 2D or 3D vector');
          return Array.from(row);
        }
        if(!Number.isFinite(row))fail('row '+i+' needs a finite number');
      }else if(kind==='paint'){
        if(typeof row!=='string')fail('row '+i+' needs a color');
        return color(row,where+' / row '+i);
      }else if(typeof row!=='string'){
        if(!record(row)||!languages.every(l=>Object.hasOwn(row,l)&&typeof row[l]==='string'))
          fail('row '+i+' needs a string or all translations ('+languages.join(', ')+')');
        return Object.fromEntries(languages.map(l=>[l,row[l]]));
      }
      return row;
    });
    const entry={kind,rows},key=JSON.stringify(entry);
    if(!tableIds.has(key))tableIds.set(key,tables.push(entry)-1);
    const id=tableIds.get(key);
    if(!known.has(source))known.set(source,new Map());
    known.get(source).set(kind,id);
    return id;
  }
  function compile(scene,step,nodes,where,copy){
    const camera=step.camera2d?.bind;
    if(camera===undefined&&step.params===undefined&&step.derive===undefined&&scene.derive===undefined&&
       !nodes.some(n=>n?.bind!==undefined||nested(n)))return nodes;
    const fail=message=>{throw Error(where+' / bindings: '+message)};
    for(const [key,map] of [['params',step.params],['derive',step.derive],['derive',scene.derive]])
      if(map!==undefined&&!record(map))fail(key+' must be a name map');
    const params={...step.params},derive={...scene.derive,...step.derive};
    const ops=[],types=[],slots=new Map(),named=new Map(),stack=new Set(),visiting=new Set();
    const lowered=new WeakMap();
    function emit(op,type){
      const key=JSON.stringify(op);
      if(slots.has(key))return slots.get(key);
      const i=ops.length;
      ops.push(op);types.push(type);slots.set(key,i);
      return i;
    }
    for(const name of [...Object.keys(params),...Object.keys(derive)]){
      if(!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)||Object.hasOwn(Object.prototype,name))
        fail('invalid name '+name);
      if(Object.hasOwn(params,name)&&Object.hasOwn(derive,name))fail('duplicate parameter and derived name '+name);
    }
    for(const [name,value] of Object.entries(params)){
      if(!Number.isFinite(value))fail('parameter '+name+' must be a finite number');
      named.set(name,emit(['input',name],'scalar'));
    }
    function resolve(name,context){
      if(named.has(name))return named.get(name);
      if(!Object.hasOwn(derive,name))fail(context+' refers to unknown name '+name);
      if(stack.has(name))fail('cyclic dependency '+[...stack,name].join(' → '));
      stack.add(name);
      const i=lower(derive[name],name);
      stack.delete(name);named.set(name,i);
      return i;
    }
    function lower(value,context){
      if(Number.isFinite(value))return emit(value,'scalar');
      if(typeof value==='string')return resolve(value,context);
      if(lowered.has(value))return lowered.get(value);
      if(visiting.has(value))fail(context+' has a cyclic expression');
      visiting.add(value);
      const i=compound(value,context);
      visiting.delete(value);lowered.set(value,i);
      return i;
    }
    function compound(value,context){
      if(Array.isArray(value)){
        const slots=Array.from(value,v=>lower(v,context));
        if([2,3].includes(slots.length)&&slots.every(i=>types[i]==='scalar'))
          return emit(['vec',...slots],'vec'+slots.length);
        if(slots.length>=2&&slots.every(i=>types[i]==='vec2'))return emit(['points',...slots],'points');
        fail(context+' needs a 2D or 3D vector or at least two 2D points');
      }
      if(!record(value)||typeof value.op!=='string'||!Array.isArray(value.args)||
          Object.keys(value).some(k=>!['op','args'].includes(k)))
        fail(context+' needs a finite number, name, vector or expression');
      const {op,args}=value;
      if(selectors.includes(op)){
        if(args.length!==2)fail(context+' / '+op+' expects 2 arguments');
        const input=lower(args[0],context);
        if(types[input]!=='scalar')fail(context+' / '+op+' expects a scalar input');
        if(op==='fixed'){
          const precision=args[1];
          if(!Number.isInteger(precision)||precision<0||precision>10)fail(context+' / fixed needs precision 0–10');
          return emit([op,input,{precision}],'scalar');
        }
        const id=table(op,args[1],where+' / bindings: '+context+' / '+op);
        const first=tables[id].rows[0];
        if(op==='lookup'&&Array.isArray(first)){
          // Fetch a vector once. Lower its components to scalar slots so the
          // usual vector arithmetic, position and path bindings all apply.
          const row=emit([op,input,{table:id}],'row');
          const indices=first.map((_,axis)=>emit(['component',row,{axis}],'scalar'));
          return emit(['vec',...indices],'vec'+first.length);
        }
        return emit([op,input,{table:id}],op==='choose'?'text':op==='paint'?'paint':'scalar');
      }
      const component=components.indexOf(op);
      if(component<0&&!Object.hasOwn(bindingMath,op))fail(context+' has unknown operation '+op);
      const arity=component<0?bindingMath[op].length:1;
      const variadic=['add','mul','min','max','hypot'].includes(op);
      if(args.length<arity||(!variadic&&args.length!==arity))fail(context+' / '+op+' expects '+arity+' arguments');
      const inputs=Array.from(args,v=>lower(v,context));
      if(component>=0){
        const i=inputs[0];
        if(!types[i].startsWith('vec')||component>=ops[i].length-1)fail(context+' / '+op+' needs a matching vector');
        return ops[i][component+1];
      }
      if(inputs.length===1){
        if(types[inputs[0]]!=='scalar')fail(context+' / '+op+' expects a scalar');
        return emit([op,...inputs],'scalar');
      }
      return inputs.reduce((x,y)=>{
        const a=types[x],b=types[y];
        if(a==='scalar'&&b==='scalar')return emit([op,x,y],'scalar');
        // Lower vector arithmetic to the same scalar operations used above.
        const pair=a===b&&['add','sub'].includes(op);
        const scale=b==='scalar'&&['mul','div'].includes(op)||a==='scalar'&&op==='mul';
        const vector=a==='scalar'?b:a;
        if(!vector.startsWith('vec')||(!pair&&!scale))fail(context+' / '+op+' cannot combine '+a+' and '+b);
        const indices=ops[a==='scalar'?y:x].slice(1).map((_,k)=>emit([op,
          a==='scalar'?x:ops[x][k+1],b==='scalar'?y:ops[y][k+1]],'scalar'));
        return emit(['vec',...indices],vector);
      });
    }
    for(const name of Object.keys(derive))resolve(name,'derive');
    // Nested bindings share slots with the rest of the page. Keep each
    // index on its owner, so no parallel object-ID tables need to be synced.
    function spatialBinding(owner,label,allowed){
      if(owner?.bind===undefined)return owner;
      if(!record(owner.bind)||!Object.keys(owner.bind).length)fail(label+' needs a nonempty bind map');
      const bind={};
      for(const [key,expression] of Object.entries(owner.bind)){
        if(!allowed.includes(key))fail('unsupported field '+label+'.'+key);
        const i=lower(expression,label+'.'+key);
        if(types[i]!=='vec3')fail(label+'.'+key+' expects a 3D point');
        bind[key]=i;
      }
      return {...owner,bind};
    }
    const compiled=nodes.map(node=>{
      if(nested(node)){
        const camera=spatialBinding(node.camera,node.id+'.camera',['target']);
        if(camera?.bind&&(camera.fit!==undefined||camera.track!==undefined||camera.target!==undefined))
          fail(node.id+'.camera.bind.target conflicts with target, fit or track');
        const objects=Array.isArray(node.objects)?node.objects.flat(Infinity).map(o=>
          spatialBinding(o,node.id+'.'+o?.id,o?.rod?['from','to']:['position'])):node.objects;
        node={...node,objects,camera};
      }
      if(node?.bind===undefined)return node;
      if(!record(node.bind)||!Object.keys(node.bind).length)fail(node.id+' needs a nonempty bind map');
      const bind={};
      function assign(field,i){
        const label=node.id+'.'+field;
        const paint=field==='fill'||field==='stroke';
        if(!fields[node.type]?.includes(field)&&!['angle','strokeWidth','opacity'].includes(field))
          fail('unsupported field '+label);
        if(Object.hasOwn(bind,field))fail('duplicate binding for '+label);
        if(['x','y'].includes(field)&&(node.pin||node.follow||node.via))fail(label+' conflicts with pin, follow or via');
        if(field==='number'&&(!Object.hasOwn(node,'number')||node.readout))fail(label+' needs numberText without readout');
        if(field==='text'&&(Object.hasOwn(node,'number')||node.matchWords||node.inlineMath))
          fail(label+' needs plain text without numberText, matchWords or inlineMath');
        const expected=paint?'paint':['points','text'].includes(field)?field:'scalar';
        if(types[i]!==expected)fail(label+' expects '+expected+', got '+types[i]);
        bind[field]=i;
      }
      for(const [key,expression] of Object.entries(node.bind)){
        const label=node.id+'.'+key,i=lower(expression,label);
        if(Object.hasOwn(pairs,key)){
          if(types[i]!=='vec2')fail(label+' expects a 2D point');
          pairs[key].forEach((field,j)=>assign(field,ops[i][j+1]));
        }else assign(key,i);
      }
      return {...node,bind};
    });
    if(camera!==undefined){
      if(!record(camera)||!Object.keys(camera).length)fail('camera2d needs a nonempty bind map');
      const bind={};
      for(const [field,expression] of Object.entries(camera)){
        const label='camera2d.'+field;
        if(!['center','anchor','zoom'].includes(field))fail('unsupported field '+label);
        const i=lower(expression,label),expected=field==='zoom'?'scalar':'vec2';
        if(types[i]!==expected)fail(label+' expects '+expected+', got '+types[i]);
        bind[field]=i;
      }
      copy.camera2d.bind=bind;
    }
    const program={ops,names:Object.fromEntries(named)};
    const key=JSON.stringify(program);
    if(!pool.has(key))pool.set(key,programs.push(program)-1);
    copy.params=params;copy.program=pool.get(key);
    const values=bindingEvaluator(program,where,tables)(params);
    if(camera!==undefined)copy.camera2d=boundCamera(copy.camera2d,values,where);
    return compiled.map(node=>{
      const n=node?.bind?boundNode(node,values):node;
      if(!nested(n))return n;
      const camera=n.camera?.bind?{...n.camera,target:values[n.camera.bind.target]}:n.camera;
      const objects=Array.isArray(n.objects)?n.objects.map(o=>o?.bind?boundObject(o,values):o):n.objects;
      return {...n,camera,objects};
    });
  }
  return {programs,tables,compile};
}
