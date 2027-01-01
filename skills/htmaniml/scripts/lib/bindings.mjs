import {bindingMath,bindingEvaluator,boundNode} from '../../assets/bindings.mjs';

// Names are resolved by the compiler. A string is always one name, never code.
const components=['x','y','z'];
export const expr=Object.freeze(Object.fromEntries([...Object.keys(bindingMath),...components]
  .map(op=>[op,(...args)=>({op,args})])));

const fields={
  circle:['x','y','r'], rect:['x','y','w','h','rx'], text:['x','y','number'],
  math:['x','y'], image:['x','y','w','h'], view3d:['x','y','w','h'],
  line:['x1','y1','x2','y2'], polyline:['points','draw'], link:['draw'], path:[]
};
const pairs={position:['x','y'],from:['x1','y1'],to:['x2','y2']};
const record=v=>v&&typeof v==='object'&&!Array.isArray(v)&&
  [Object.prototype,null].includes(Object.getPrototypeOf(v));

export function bindingCompiler(){
  const programs=[],pool=new Map();
  function compile(scene,step,nodes,where,copy){
    if(step.params===undefined&&step.derive===undefined&&scene.derive===undefined&&
       !nodes.some(n=>n?.bind!==undefined))return nodes;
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
    const compiled=nodes.map(node=>{
      if(node?.bind===undefined)return node;
      if(!record(node.bind)||!Object.keys(node.bind).length)fail(node.id+' needs a nonempty bind map');
      const bind={};
      function assign(field,i){
        const label=node.id+'.'+field;
        if(!fields[node.type]?.includes(field)&&!['angle','strokeWidth','opacity'].includes(field))
          fail('unsupported field '+label);
        if(Object.hasOwn(bind,field))fail('duplicate binding for '+label);
        if(['x','y'].includes(field)&&(node.pin||node.follow||node.via))fail(label+' conflicts with pin, follow or via');
        if(field==='number'&&(!Object.hasOwn(node,'number')||node.readout))fail(label+' needs numberText without readout');
        const expected=field==='points'?'points':'scalar';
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
    const program={ops,names:Object.fromEntries(named)};
    const key=JSON.stringify(program);
    if(!pool.has(key))pool.set(key,programs.push(program)-1);
    copy.params=params;copy.program=pool.get(key);
    const values=bindingEvaluator(program,where)(params);
    return compiled.map(node=>node?.bind?boundNode(node,values):node);
  }
  return {programs,compile};
}
