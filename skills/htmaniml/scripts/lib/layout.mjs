// Keep the public node list flat so existing ID selections, bindings and
// paint order work as before. The compiler interns shared ancestor records.
import {rect} from './shapes.mjs';

export function inGroup(n,id){
  return n.group===id||n.groups?.includes(id)||n.frames2d?.some(f=>f.id===id);
}

export function frame2d(id,children,options={}){
  if(typeof id!=='string'||!id.trim()||id.startsWith('@'))throw Error('frame2d needs a non-reserved name');
  const frame={...options,id};
  const nodes=[children].flat(Infinity).filter(Boolean);
  if(!nodes.length)throw Error('empty frame2d '+id);
  return nodes.map(n=>({...n,frames2d:[frame,...(n.frames2d??[])]}));
}

export function arrange(id,children,{columns,gap=20,rowGap=gap,align='center',...options}={}){
  return frame2d(id,children,{...options,arrange:{columns,gap,rowGap,align}});
}

function place(item,rule){
  const add=n=>({...n,place2d:[...(n.place2d??[]),rule]});
  if(!Array.isArray(item))return add(item);
  const nodes=item.flat(Infinity).filter(Boolean),id=nodes[0]?.frames2d?.[0]?.id;
  if(!id||!nodes.every(n=>n.frames2d?.[0].id===id))
    throw Error('place one mark or a frame2d');
  return nodes.map(n=>({...n,frames2d:[add(n.frames2d[0]),...n.frames2d.slice(1)]}));
}

export function nextTo(item,target,{side='right',gap=20,align='center'}={}){
  return place(item,{target,side,gap,align});
}

export function alignTo(item,target,edge,{term}={}){
  return place(item,{target,edge,term});
}

// Stack by actual ink, then put each named relation on the local y-axis.
// Adding a line never recenters the existing derivation.
export function alignTerms(id,lines,{term='eq',gap=32,...options}={}){
  if(!Array.isArray(lines)||!lines.length||lines.some(n=>n?.type!=='math'||n.frames2d||n.place2d))
    throw Error('alignTerms needs unplaced math rows');
  const names=Array.isArray(term)?term:lines.map(()=>term);
  if(names.length!==lines.length||names.some(name=>typeof name!=='string'||!name))
    throw Error('alignTerms needs one term name per row');
  if(!Number.isFinite(gap)||gap<0)throw Error('alignTerms needs a nonnegative gap');
  return frame2d(id,lines.map((line,i)=>{
    const mark={...line,x:0,y:0};
    const row=i?nextTo(mark,lines[i-1].id,{side:'bottom',gap}):mark;
    return alignTo(row,0,'centerX',{term:names[i]});
  }),options);
}

export function surround(id,target,{pad=12,...style}={}){
  return rect(id,0,0,0,0,{fill:'none',stroke:'$accent',...style,fit2d:{target,pad}});
}

// Validate and topologically sort placement dependencies once. A frame
// depends on its children. Relative placement can only name a sibling.
export function compileLayout(nodes,where){
  if(!nodes.some(n=>n.frames2d||n.place2d||n.fit2d))return;
  const fail=msg=>{throw Error(where+' / layout: '+msg)};
  const items=new Map(),finite=Number.isFinite;
  const point=p=>Array.isArray(p)&&p.length===2&&p.every(finite);
  const nonnegative=x=>finite(x)&&x>=0;
  for(const n of nodes){
    let parent;
    for(const spec of n.frames2d??[]){
      const {id,x=0,y=0,scale=1,angle=0,pivot=[0,0],arrange,place2d,clip}=spec;
      const old=items.get(id);
      if(old){
        if(old.parent!==parent||old.key!==JSON.stringify(spec))fail('conflicting frame '+id);
        if(old.fixed!==!!n.fixed)fail('mixed camera spaces in '+id);
      }else{
        for(const key of Object.keys(spec))if(!['id','x','y','scale','angle','pivot','arrange','place2d','clip'].includes(key))
          fail('unknown option '+key+' on frame '+id);
        if(![x,y,scale,angle].every(finite)||scale<=0||!point(pivot))fail('invalid transform on '+id);
        if(clip!=null&&(!point(clip)||clip.some(v=>v<=0)))fail('invalid clip dimensions on '+id);
        if(arrange){
          const {columns,gap,rowGap,align}=arrange;
          if(columns!==undefined&&(!Number.isSafeInteger(columns)||columns<1)||
             !nonnegative(gap)||!nonnegative(rowGap)||!['left','center','right'].includes(align))
            fail('invalid arrangement on '+id);
        }
        const data={id,x,y,scale,angle,pivot,clip,arrange,place:place2d,children:[]};
        items.set(id,{parent,key:JSON.stringify(spec),fixed:!!n.fixed,data});
        parent?.data.children.push(id);
      }
      parent=items.get(id);
    }
    if(items.has(n.id))fail('duplicate frame or mark '+n.id);
    items.set(n.id,{parent,fixed:!!n.fixed,mark:n,data:{id:n.id,place:n.place2d,fit:n.fit2d}});
    parent?.data.children.push(n.id);
    if(parent)n.groups=[...new Set([...(n.groups??[]),...n.frames2d.map(f=>f.id)])];
    delete n.frames2d;delete n.place2d;delete n.fit2d;
  }
  const ordered=[],done=new Set(),pending=new Set();
  function visit(item){
    if(done.has(item))return;
    const {data,mark,parent}=item,{id,children,place,fit}=data;
    if(pending.has(item))fail('cyclic placement at '+id);
    pending.add(item);
    if(mark&&(['view3d','link'].includes(mark.type)||mark.follow||mark.pin||mark.readout))
      fail('keep live overlays and 3D views outside layout: '+id);
    if(parent?.data.arrange&&(place||fit))fail('wrap relative placements in a frame2d before arranging '+id);
    function term(n,name){
      if(n?.type!=='math'||!n.terms?.includes(name)||n.hiddenTerms?.includes(name))
        fail('unknown or hidden term '+name+' for '+id);
    }
    function resolve(ref){
      const target=items.get(typeof ref==='string'?ref:ref?.math);
      if(!target||target.parent!==parent)fail('expected sibling target on '+id);
      if(item.fixed!==target.fixed)fail('mixed camera spaces for '+id);
      if(typeof ref!=='string')term(target.mark,ref.term);
      visit(target);
    }
    if(fit){
      if(mark.type!=='rect'||!(nonnegative(fit.pad)||point(fit.pad)&&fit.pad.every(nonnegative))||
         mark.angle||mark.via||place||['x','y','w','h','angle'].some(k=>mark.bind?.[k]!=null))
        fail('surround needs nonnegative padding and owns the rectangle geometry on '+id);
      resolve(fit.target);
    }
    for(const rule of place??[]){
      const {edge,side,gap,align}=rule;
      if('edge' in rule){
        if(!['left','right','top','bottom','centerX','centerY'].includes(edge))fail('invalid alignment on '+id);
        if(rule.term!=null)term(mark,rule.term);
      }else{
        const sides=['left','right','top','bottom'];
        const across=['left','right'].includes(side)?['top','bottom']:['left','right'];
        if(!sides.includes(side)||!finite(gap)||align!=='center'&&!across.includes(align))
          fail('invalid nextTo on '+id);
      }
      if(!('edge' in rule&&finite(rule.target)))resolve(rule.target);
    }
    for(const child of children??[])visit(items.get(child));
    pending.delete(item);done.add(item);ordered.push(data);
  }
  for(const item of items.values())if(item.data.children||item.data.place||item.data.fit)visit(item);
  return ordered;
}
