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
export function bindingEvaluator(program,where,tables,lang){
  const values=[], run=[];
  for(const [i,op] of program.ops.entries()){
    if(typeof op==='number'){values[i]=op;continue}
    const [kind,x,y]=op;
    if(kind==='input')run.push(params=>values[i]=params[x]);
    else if(kind==='fixed')run.push(()=>values[i]=Number(values[x].toFixed(y.precision))||0);
    else if(kind==='component')run.push(()=>values[i]=values[x][y.axis]);
    else if(kind==='bucket'){
      const bounds=tables[y.table].rows;
      run.push(()=>{
        let lo=0,hi=bounds.length;
        while(lo<hi){
          const mid=Math.floor((lo+hi)/2);
          if(values[x]<bounds[mid])hi=mid;else lo=mid+1;
        }
        values[i]=lo;
      });
    }else if(kind==='lookup'||kind==='choose'||kind==='paint'){
      const rows=tables[y.table].rows;
      run.push(()=>{
        const row=rows[Math.max(0,Math.min(rows.length-1,Math.floor(values[x])))];
        values[i]=kind==='choose'&&lang&&typeof row!=='string'?row[lang]:row;
      });
    }else if(kind==='vec'||kind==='points'){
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
    n[field==='text'?'value':field]=value;
  }
  return n;
}

export function boundCamera(camera,values,where='bindings'){
  const out={...camera};
  for(const [field,index] of Object.entries(camera.bind))out[field]=values[index];
  if(!(out.zoom>0&&Number.isFinite(out.zoom)))throw Error(where+' / camera2d.bind: zoom must be finite and positive');
  return out;
}

// Within a scene both poses see the same inputs. At a scene change only
// explicit inputs travel. Changed expressions still tween their live results.
export function bindingPlan(programs,a,b,clocksFor,tables,lang){
  const shared=a.bindingScene===b.bindingScene;
  const from=shared?{...a.params,...b.params}:{...a.params};
  const to=shared?from:{...b.params};
  const names=shared?Object.keys(from):b.carryParams??[];
  const tracks=names.map(name=>{
    const start=a.params?.[name]??from[name],end=b.params?.[name]??to[name];
    const clock=clocksFor(b.timeline,'@param.'+name);
    return (t,u)=>from[name]=to[name]=start+(end-start)*(clock?.('all',t,u)??u);
  });
  const create=(pose,params)=>{
    const program=programs[pose.program];
    if(!program)return;
    const evaluate=bindingEvaluator(program,'bindings',tables,lang);
    const side={program,sample:()=>side.values=evaluate(params)};
    return side;
  };
  const left=create(a,from),right=shared&&a.program===b.program?left:create(b,to);
  return {
    shared:left===right,
    sample(t,u){
      for(const track of tracks)track(t,u);
      left?.sample();
      if(right!==left)right?.sample();
    },
    values(src){return (src?left:right)?.values},

    camera(camera,src){
      return boundCamera(camera,(src?left:right).values);
    },
    node(node,src){
      return boundNode(node,(src?left:right).values);
    },
    snapshot(){
      const {program,values}=right??left;
      const freeze=v=>Array.isArray(v)?Object.freeze(v.map(freeze)):
        typeof v==='object'?Object.freeze({...v}):v;
      return Object.freeze(Object.fromEntries(Object.entries(program.names).map(([k,i])=>[k,freeze(values[i])])));
    }
  };
}
