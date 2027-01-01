// The build and the player run the same small, closed set of operations.
// Only the compiler accepts author expressions. The player reads slot indices.
export const bindingMath={
  add:(a,b)=>a+b, sub:(a,b)=>a-b, mul:(a,b)=>a*b, div:(a,b)=>a/b, neg:a=>-a,
  pow:Math.pow, sqrt:Math.sqrt, abs:Math.abs, exp:Math.exp, log:Math.log,
  sin:Math.sin, cos:Math.cos, tan:Math.tan, asin:Math.asin, acos:Math.acos,
  atan:Math.atan, atan2:Math.atan2, hypot:(x,y)=>Math.hypot(x,y),
  min:Math.min, max:Math.max, floor:Math.floor, ceil:Math.ceil, round:Math.round
};

// Prepare once per segment. No expression parsing or name lookup in the math loop.
export function bindingEvaluator(program,where){
  const values=[], run=[];
  for(const [i,op] of program.ops.entries()){
    if(typeof op==='number'){values[i]=op;continue}
    const [kind,x,y]=op;
    if(kind==='input')run.push(params=>values[i]=params[x]);
    else if(kind==='vec'||kind==='points'){
      const slots=op.slice(1);
      run.push(()=>values[i]=slots.map(k=>values[k]));
    }else{
      const fn=bindingMath[kind];
      run.push(()=>{
        const v=fn(values[x],values[y]);
        if(!Number.isFinite(v)){
          const name=Object.keys(program.names).find(k=>program.names[k]===i);
          throw Error(where+' / '+(name??'slot '+i)+': '+kind+' produced a non-finite result');
        }
        values[i]=v;
      });
    }
  }
  return params=>{for(const calculate of run)calculate(params);return values};
}

export function boundNode(node,values){
  const n={...node};
  for(const [field,index] of Object.entries(node.bind)){
    const value=values[index];
    if(['r','w','h','rx','strokeWidth'].includes(field)&&value<0)
      throw Error(n.id+' / bind: negative '+field);
    if(['draw','opacity'].includes(field)&&(value<0||value>1))
      throw Error(n.id+' / bind: '+field+' must be in [0,1]');
    n[field]=value;
  }
  return n;
}

// Both poses see the same inputs. A shared program runs once. A changed
// expression gets the usual node tween between its two live results.
export function bindingPlan(programs,a,b,clocksFor){
  const shared=a.bindingScene===b.bindingScene;
  const params=shared?{...a.params,...b.params}:{};
  const tracks=Object.keys(params).map(name=>{
    const start=a.params?.[name]??params[name],end=b.params?.[name]??params[name];
    const clock=clocksFor(b.timeline,'@param.'+name);
    return (t,u)=>params[name]=start+(end-start)*(clock?.('all',t,u)??u);
  });
  const create=pose=>{
    const program=programs[pose.program];
    if(!program)return;
    const evaluate=bindingEvaluator(program,'bindings');
    const side={program,sample:()=>side.values=evaluate(shared?params:pose.params)};
    return side;
  };
  const left=create(a),right=shared&&a.program===b.program?left:create(b);
  return {
    sample(t,u){
      for(const track of tracks)track(t,u);
      left?.sample();
      if(right!==left)right?.sample();
    },
    node(node,src){
      return boundNode(node,(src?left:right).values);
    },
    snapshot(){
      const {program,values}=right??left;
      const freeze=v=>Array.isArray(v)?Object.freeze(v.map(freeze)):v;
      return Object.freeze(Object.fromEntries(Object.entries(program.names).map(([k,i])=>[k,freeze(values[i])])));
    }
  };
}
