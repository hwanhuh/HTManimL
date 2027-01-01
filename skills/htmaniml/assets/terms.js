// Read only the inert SVG output produced by MathJax. Matching uses the
// mathematical tree first, then the remaining printed symbols. No parsing of
// author TeX is required at playback. Measure each named group once per
// formula, then use the same matrices for its drawing, pins and ports.
function createTermMotion(deck,element,attrs,mathShape,formulaBox,mix,palette,layout,attr){
  const cache=new Map(), I=[1,0,0,1,0,0];
  function product([a,b,c,d,e,f],[g,h,i,j,k,l]){
    return [a*g+c*h,b*g+d*h,a*i+c*j,b*i+d*j,a*k+c*l+e,b*k+d*l+f];
  }
  const matrices=new Map();
  function matrix(transform){
    if(!transform)return I;
    if(!matrices.has(transform)){
      const g=element('g');
      g.setAttribute('transform',transform);
      const m=g.transform.baseVal.consolidate()?.matrix;
      matrices.set(transform,m?[m.a,m.b,m.c,m.d,m.e,m.f]:I);
    }
    return matrices.get(transform);
  }
  function flatten(index){
    if(cache.has(index))return cache.get(index);
    const f=deck.formulas[index],marks=[],groups=[],named=new Map();
    function visit(spec,base,style,role,zone=''){
      if(typeof spec==='string')return '';
      const [tag,{transform,...props},children]=spec;
      const m=product(base,matrix(transform)), kind=props['data-mml-node']||'';
      if(tag==='g'){
        const start=marks.length;
        const skin={...style};
        for(const k of ['fill','stroke','stroke-width','stroke-linecap','stroke-linejoin','fill-rule'])
          if(props[k]!=null)skin[k]=props[k];
        // One authored term is an indivisible typeset group. Its internals
        // cannot be claimed by a repeated symbol elsewhere in the formula.
        const term=props['data-term-id'];
        if(term){
          const key='term-'+term,spec=['g',skin,children];
          const mark={key,role,zone,idx:marks.length,m,spec,term};
          marks.push(mark);named.set(term,mark);
          return key;
        }
        const keys=children.map((child,i)=>visit(child,m,skin,kind||role,
          kind==='mfrac'&&i<2?zone+(i===0?'N':'D'):zone)).filter(Boolean);
        if(keys.length===1&&['TeXAtom','mstyle','mrow'].includes(kind))return keys[0];
        const key=kind+'('+keys.join(',')+')';
        if(marks.length-start>=2 && kind && kind!=='math' && kind!=='mstyle')
          groups.push({key,kind,zone,start,length:marks.length-start});
        return key;
      }
      if(tag==='path'&&!props.d)return '';
      const key=tag==='path'?'glyph-'+(props['data-c']||props.d):
        tag==='rect'?'bar-'+role:tag+'-'+JSON.stringify([props,children]);
      marks.push({key,role,zone,idx:marks.length,m,spec:[tag,{...style,...props},children]});
      return key;
    }
    f.parts.forEach(s=>visit(s,I,{},''));
    if(named.size){
      // getBBox handles MathJax's compound paths, rules, scripts and text.
      // Measuring the untransformed group makes the result independent of
      // viewport scaling, current camera, reading order and playhead.
      const meter=element('svg');
      meter.style.cssText='position:fixed;left:-9999px;visibility:hidden;pointer-events:none';
      const items=[...named.values()];
      meter.append(...items.map(m=>mathShape(m.spec)));
      document.body.append(meter);
      try{
        items.forEach((m,i)=>{
          const {x,y,width,height}=meter.children[i].getBBox();
          m.box=[x+width/2,y+height/2,width,height];
          m.ink=[...meter.children[i].querySelectorAll('path,rect,text')].map(el=>
            el.dataset.c??el.getAttribute('d')??el.textContent??el.localName).join('|');
        });
      }finally{meter.remove()}
    }
    const data={marks,named,groups:groups.sort((a,b)=>b.length-a.length)};
    cache.set(index,data);
    return data;
  }
  // Explicitly requested shape substitutions. Sample each closed contour
  // once per glyph. Align the winding and seam before blending the outlines.
  const samples=new Map(), count=96;
  function contours(d){
    if(samples.has(d))return samples.get(d);
    if(!d||/[a-z]/.test(d))return [];
    const rings=[];
    for(const part of d.match(/M[^M]+/g)||[]){
      // Filled subpaths can be implicitly closed at the next move.
      const path=element('path');
      path.setAttribute('d',part.trim().endsWith('Z')?part:part+'Z');
      const length=path.getTotalLength();
      if(!length)continue;
      const points=Array.from({length:count},(_,i)=>{
        const {x,y}=path.getPointAtLength(i*length/count);
        return [x,y];
      });
      const area=points.reduce((s,[x,y],i)=>{
        const [u,v]=points[(i+1)%count];return s+x*v-y*u;
      },0);
      rings.push({area,points});
    }
    rings.sort((a,b)=>Math.abs(b.area)-Math.abs(a.area));
    samples.set(d,rings);
    return rings;
  }
  function blendGlyph(left,right){
    const A=contours(left), B=contours(right);
    if(!A.length||!B.length)return null;
    const collapse=points=>{
      const p=points.reduce(([x,y],[u,v])=>[x+u/count,y+v/count],[0,0]);
      return Array(count).fill(p);
    };
    const rings=[];
    for(let j=0;j<Math.max(A.length,B.length);j++){
      const a=A[j]?.points||collapse(B[j].points);
      let b=B[j]?.points||collapse(a);
      if(A[j]?.area*B[j]?.area<0)b=b.slice().reverse();
      let best=Infinity,seam=0;
      for(let k=0;k<count;k++){
        let score=0;
        for(let i=0;i<count&&score<best;i++){
          const p=a[i],q=b[(i+k)%count];
          score+=(p[0]-q[0])**2+(p[1]-q[1])**2;
        }
        if(score<best){best=score;seam=k}
      }
      rings.push(a.map(([x,y],i)=>[x,y,...b[(i+seam)%count]]));
    }
    return t=>rings.map(ring=>'M'+ring.map(([x,y,u,v])=>
      mix(x,u,t).toFixed(2)+' '+mix(y,v,t).toFixed(2)).join('L')+'Z').join('');
  }
  // Assign a previous occurrence once, across all destination formulas.
  // A branch remaining in its own formula has priority over a travelling copy.
  function plan(A,B,timeline,endpoint){
    const plans=new Map(),claimed=new Set(),imports=[];
    const entry=id=>{
      if(!plans.has(id))plans.set(id,{rows:new Map(),imports:new Map(),moved:new Set()});
      return plans.get(id);
    };
    for(const row of timeline?.tracks??[])if(row.term)entry(row.id).rows.set(row.term,row);
    for(const b of B.values())if(b.type==='math'&&b.terms){
      for(const dest of b.terms){
        if(b.hiddenTerms?.includes(dest))continue;
        const refs=Object.hasOwn(b.termFrom??{},dest)?b.termFrom[dest]:dest;
        for(const ref of [refs].flat()){
          const {math,term}=typeof ref==='string'?{math:b.id,term:ref}:ref;
          const key=JSON.stringify([math,term]);
          if(math===b.id)claimed.add(key);
          else imports.push({id:b.id,dest,key,math,term});
        }
      }
    }
    for(const {id,dest,key,math,term} of imports){
      const copy=claimed.has(key);
      if(!copy)entry(math).moved.add(term);
      claimed.add(key);
      const items=entry(id).imports;
      if(!items.has(dest))items.set(dest,new Map());
      items.get(dest).set(key,{origin:endpoint(A,math),copy});
    }
    for(const [id,info] of plans){
      info.src=endpoint(A,id);info.dst=endpoint(B,id);
    }
    return plans;
  }
  function pair(A,B,mode,termFrom,info,lang){
    const usedA=new Set(),usedB=new Set(),pairs=[];
    function bind(i,j){
      usedA.add(i);usedB.add(j);
      pairs.push({a:A.marks[i],b:B.marks[j]});
    }
    // Match explicit IDs before the heuristic pass. A destination can
    // collect several sources and a source can fan out to many destinations.
    const named=[];
    for(const [id,b] of B.named){
      if(info.hiddenB.has(id)){usedB.add(b.idx);continue}
      const refs=Object.hasOwn(termFrom,id)?termFrom[id]:id;
      for(const ref of [refs].flat()){
        const name=typeof ref==='string'?ref:ref.term;
        const external=info.imports?.get(id)?.get(JSON.stringify([ref.math,name]));
        const a=external?flatten(external.origin.formulas[lang]).named.get(name):A.named.get(name);
        if(a&&(external||!info.hiddenA.has(name)))named.push({a,b,...external});
      }
    }
    // Prefer the continuing identity over a copy regardless of TeX order.
    const continuing=p=>Number(!p.origin&&p.a.term===p.b.term);
    named.sort((p,q)=>continuing(q)-continuing(p));
    for(const {a,b,origin,copy=usedA.has(a.idx)} of named){
      const merge=usedB.has(b.idx);
      if(!origin)usedA.add(a.idx);
      usedB.add(b.idx);
      pairs.push({a,b,origin,copy,merge,changed:a.ink!==b.ink,same:JSON.stringify(a.spec)===JSON.stringify(b.spec)});
    }
    for(const a of A.named.values())if(!usedA.has(a.idx)){
      if(!info.hiddenA.has(a.term))pairs.push({a});
      usedA.add(a.idx);
    }
    for(const b of B.named.values())if(!usedB.has(b.idx)){pairs.push({b});usedB.add(b.idx)}
    // Match an unchanged subscript, product, numerator or whole nested group
    // as one unit before assigning repeated letters to the nearest occurrence.
    for(const g of A.groups){
      if(usedA.has(g.start))continue;
      const candidates=B.groups.filter(h=>g.key===h.key&&g.length===h.length&&
        A.marks.slice(g.start,g.start+g.length).every((_,i)=>!usedA.has(g.start+i)&&!usedB.has(h.start+i)));
      const other=candidates.find(h=>h.zone===g.zone)||candidates[0];
      if(other)for(let k=0;k<g.length;k++)bind(g.start+k,other.start+k);
    }
    // When a power splits, its old exponent belongs to its old base. A
    // lone digit must not fly to a new base across an intervening term.
    const protectedA=new Set(),protectedB=new Set();
    if(mode==='groups'){
      const powers=(f,protectedMarks)=>f.groups.filter(g=>{
        if(!['msup','msub','msubsup'].includes(g.kind))return false;
        // A named exponent already has its own track. Keep the remaining
        // base eligible for ordinary matching through a partial rewrite.
        if(f.marks.slice(g.start,g.start+g.length).some(m=>m.term))return false;
        for(let i=0;i<g.length;i++)protectedMarks.add(g.start+i);
        return true;
      });
      const before=powers(A,protectedA),after=powers(B,protectedB);
      for(const g of before){
        if(usedA.has(g.start))continue;
        let best=1,match;
        for(const h of after){
          if(g.zone!==h.zone||g.kind!==h.kind||usedB.has(h.start))continue;
          let prefix=0;
          while(prefix<Math.min(g.length,h.length)){
            const i=g.start+prefix,j=h.start+prefix,src=A.marks[i],dst=B.marks[j];
            if(usedA.has(i)||usedB.has(j)||src.key!==dst.key||src.spec[1].fill!==dst.spec[1].fill)break;
            prefix++;
          }
          if(prefix>best){best=prefix;match=h}
        }
        if(match)for(let k=0;k<best;k++)bind(g.start+k,match.start+k);
      }
    }
    const options=[];
    for(const a of A.marks)if(!usedA.has(a.idx)&&!protectedA.has(a.idx))
      for(const b of B.marks)if(a.key===b.key&&!usedB.has(b.idx)&&!protectedB.has(b.idx)){
        const context=[-1,1].reduce((sum,d)=>sum+Number(A.marks[a.idx+d]?.key===B.marks[b.idx+d]?.key),0);
        const cost=Math.abs(a.idx/A.marks.length-b.idx/B.marks.length)-context*.32+
          (a.zone===b.zone?0:2)+(a.spec[1].fill===b.spec[1].fill?0:.65);
        options.push({i:a.idx,j:b.idx,cost});
      }
    options.sort((a,b)=>a.cost-b.cost);
    for(const {i,j} of options)if(!usedA.has(i)&&!usedB.has(j))bind(i,j);
    // Keep true matches first. Only change outlines for an unambiguous
    // one-for-one substitution in the same slot and MathML role.
    if(mode==='outline'&&A.marks.length===B.marks.length)for(const a of A.marks){
      const i=a.idx,b=B.marks[i];
      if(usedA.has(i)||usedB.has(i)||a.role!==b.role||!['mn','mi','mo'].includes(a.role))continue;
      const shape=blendGlyph(a.spec[1].d,b.spec[1].d);
      if(shape){bind(i,i);pairs.at(-1).shape=shape}
    }
    for(const p of pairs){
      if(!p.a||!p.b||p.origin)continue;
      const q=pairs.find(q=>q.a&&q.b&&!q.origin&&(p.a.idx-q.a.idx)*(p.b.idx-q.b.idx)<0);
      p.arc=q && p.a.idx!==p.b.idx?(p.a.idx<q.a.idx?-1:1):0;
      // For a move inside a fraction, route the crossing term outwards.
      // The other term stays on its baseline, clear of the fraction bar.
      if(q&&p.a.zone&&p.a.zone===p.b.zone&&p.a.zone===q.a.zone){
        p.arc=p.a.idx>q.a.idx?(p.a.zone.endsWith('N')?-.52:.52):0;
      }
    }
    for(const a of A.marks)if(!usedA.has(a.idx))pairs.push({a});
    for(const b of B.marks)if(!usedB.has(b.idx))pairs.push({b});
    return pairs;
  }
  function place(n,lang){
    const f=deck.formulas[n.formulas[lang]], [x,y,w,h]=formulaBox(n,lang);
    const k=2*w/f.box[2];
    return [k,0,0,k,x-w-k*f.box[0],y-h-k*f.box[1]];
  }
  function rotate(x,y,[cx,cy],angle){
    const r=angle*Math.PI/180,c=Math.cos(r),s=Math.sin(r);
    return [cx+(x-cx)*c-(y-cy)*s,cy+(x-cx)*s+(y-cy)*c];
  }
  function centre(mark,m,n,lang){
    const [x,y]=boxAt(m,mark.box);
    const p=rotate(x,y,n.pivot??formulaBox(n,lang),n.angle);
    return n._pose?layout.point(n._pose,p):p;
  }
  function prepare(a,b,lang,info={},clock){
    const entering=info.imports?.size&&!info.src;
    const A=entering?{marks:[],groups:[],named:new Map()}:flatten(a.formulas[lang]), B=flatten(b.formulas[lang]);
    const from=place(a,lang),to=place(b,lang);
    // Match in mark-local coordinates. The final mark position includes
    // the curve, live camera projection and path-follow corrections.
    from[4]-=a.x; from[5]-=a.y; to[4]-=b.x; to[5]-=b.y;
    const hiddenA=new Set([...(a.hiddenTerms??[]),...(info.moved??[])]);
    const hiddenB=new Set(info.moved?.size&&!info.dst?hiddenA:b.hiddenTerms);
    const tracks=pair(A,B,b.morph,info.moved?.size&&!info.dst?{}:b.termFrom??{},
      {...info,hiddenA,hiddenB},lang);
    if(!A.named.size&&!B.named.size&&!tracks.some(p=>p.a&&p.b))return null;
    for(const p of tracks){
      const row=info.rows?.get(p.b?.term??p.a?.term);
      p.timed=!!row;
      if(p.a?.term)p.fromMath=p.origin?.id??a.id;
      if(p.a&&p.b&&(p.origin||row)){
        // Term clocks operate between the measured poses in stage space.
        // A delayed term can stay still even while its parent is moving.
        const src=p.origin??info.src,dst=info.dst;
        p.start=product(place(src,lang),p.a.m);p.end=product(place(dst,lang),p.b.m);
        p.first=centre(p.a,p.start,src,lang);p.last=centre(p.b,p.end,dst,lang);
        p.angles=[src,dst].map(n=>n.angle+(n._pose?.angle??0));p.via=row?.via;
        p.swing=row?.swing;p.pivot=row?.pivot;
        // Timed terms and transfers own a stage-space path. Carry their
        // endpoint scale too, even when the destination frame is moving.
        for(const [n,m] of [[src,p.start],[dst,p.end]])if(n._pose)
          for(let i=0;i<4;i++)m[i]*=n._pose.scale;
      }else{
        if(p.a)p.start=product(from,p.a.m);
        if(p.b)p.end=product(to,p.b.m);
      }
    }
    // Larger operators with limits need clearance for both the limits
    // and any superscripts passing underneath them.
    const height=Math.max(formulaBox(a,lang)[3],formulaBox(b,lang)[3])*2;
    const em=Math.min(a.size,b.size);
    return {tracks,clock,lang,arc:Math.min(1.45*em,Math.max(.87*em,height*.64))};
  }
  function lift(p,t,arc){
    if(!p.arc)return 0;
    const q=4*t*(1-t);
    return q*(1.5-.5*q)*arc*p.arc;
  }
  function boxAt([a,b,c,d,e,f],[x,y,w,h]){
    return [a*x+c*y+e,b*x+d*y+f,Math.abs(a*w)+Math.abs(c*h),Math.abs(b*w)+Math.abs(d*h)];
  }
  // Interpolate the actual ink centres, not the TeX baseline. Even a
  // numerator moving into a subscript follows the same path as its pin.
  const basis=(p,t)=>p.start&&p.end?p.start.map((k,i)=>mix(k,p.end[i],t)):p.start||p.end;
  const phase=(p,n)=>p.timed?n._motion.clock('terms',n._time,n._phase,p.b?.term??p.a.term):n._phase;
  function sample(p,n,t=phase(p,n)){
    const start=p.start&&boxAt(p.start,p.a.box),end=p.end&&boxAt(p.end,p.b.box);
    const box=start&&end?start.map((v,i)=>mix(v,end[i],t)):[...(start||end)];
    // The port touches whichever ink is actually displayed when a named
    // term changes notation (for instance a shift becoming a factor).
    if(p.changed){
      const ink=boxAt(basis(p,t),(t<.5?p.a:p.b).box);
      box[2]=ink[2];box[3]=ink[3];
    }
    if(p.first){
      for(let i=0;i<2;i++){
        const left=p.first[i],right=p.last[i];
        box[i]=mix(left,right,t)+(p.via?2*t*(1-t)*(p.via[i]-(left+right)/2):0);
      }
      if(!p.via)box[1]+=lift(p,t,n._motion.arc);
      // A temporary turn peaks halfway through this term's own clock.
      // The same box steers the ink, pins, neighbouring links and outlines.
      const turn=(p.swing??0)*(4*t*(1-t))**2;
      if(turn&&p.pivot)[box[0],box[1]]=rotate(box[0],box[1],p.pivot,turn);
      box.push(mix(p.angles[0],p.angles[1],t)+turn);
    }else{
      box[0]+=n.x;box[1]+=n.y+lift(p,t,n._motion.arc);
    }
    return box;
  }
  function transfer(n,id,source,name){
    const p=n?._motion?.tracks.find(p=>p.origin?.id===source&&p.a?.term===name&&p.b?.term===id);
    return p&&sample(p,n);
  }
  function locate(n,id,lang,other,arrival){
    if(!n._motion){
      const mark=flatten(n.formulas[lang]).named.get(id);
      return mark&&boxAt(product(place(n,lang),mark.m),mark.box);
    }
    const rows=n._motion.tracks;
    // A swap has two tracks between the same names. Both poses of a pin
    // or link must follow the same directed track, even while seeking back.
    const from=arrival?other:id,to=arrival?id:other;
    const p=other&&rows.find(p=>p.a?.term===from&&p.b?.term===to)
      ||rows.find(p=>p.b?.term===id)||rows.find(p=>p.a?.term===id);
    return p&&sample(p,n);
  }
  function namedMark(p){
    const g=element('g');
    attrs(g,{'data-term-id':(p.b||p.a).term,'data-term-from':p.a?.term,'data-term-to':p.b?.term,
      'data-term-from-math':p.fromMath,'data-term-copy':p.copy});
    g.append(mathShape((p.a||p.b).spec));
    if(p.a&&p.b&&!p.same)g.append(mathShape(p.b.spec));
    return g;
  }
  function paintNamed(node,p,n,opacity,t){
    const box=sample(p,n,t);
    // The enclosing SVG already applies the formula's live rotation.
    const local=p.first&&n._pose?layout.inverse(n._pose,box):box;
    const [x,y]=p.first?rotate(local[0],local[1],n.pivot??formulaBox(n,n._motion.lang),-n.angle):box;
    const angle=p.first?box[4]-n.angle-(n._pose?.angle??0):0;
    // A second copy becomes legible as the two centres separate. Retire
    // the redundant ink before the copies would print on top of each other.
    if(p.copy)opacity*=Math.min(1,t/.46)**2;
    if(p.merge)opacity*=Math.min(1,(1-t)/.46)**2;
    // Colour changes may blend. Different notation must not be overprinted.
    if(p.changed)opacity*=.24+.76*Math.min(1,Math.abs(t-.5)/.13);
    attrs(node,{opacity,transform:'translate('+x+' '+y+')'+(angle?' rotate('+angle+')':''),
      color:p.origin?palette(p.origin.fill,n.fill,t):null});
    const v=basis(p,t).slice(0,4);
    if(p.first&&n._pose)for(let i=0;i<4;i++)v[i]/=n._pose.scale;
    const draw=(child,mark,alpha)=>{
      const [cx,cy]=mark.box;
      attrs(child,{opacity:alpha,display:alpha?null:'none',transform:'matrix('+v.join(' ')+
        ' 0 0) translate('+(-cx)+' '+(-cy)+')'});
    };
    const change=p.changed?Number(t>=.5):node.children.length>1?Math.max(0,Math.min(1,(t-.32)/.36)):0;
    draw(node.firstChild,p.a||p.b,1-change);
    if(node.children.length>1)draw(node.lastChild,p.b,change);
  }
  function paint(el,n,lang){
    const {tracks,arc}=n._motion;
    if(el._tracks!==tracks){
      el._formula=null;el._tracks=tracks;
      el.replaceChildren(...tracks.map(p=>{
        const {a,b}=p;
        const mark=(a||b).term?namedMark(p):mathShape((a||b).spec);
        mark.setAttribute('data-term',(a||b).key.slice(0,48));
        if(a&&b)mark.setAttribute('data-match',a.idx+'-'+b.idx);
        return mark;
      }));
    }
    const [x,y,w,h]=formulaBox(n,lang);
    attrs(el,{x:x-w,y:y-h,width:2*w,height:2*h,viewBox:[x-w,y-h,2*w,2*h].join(' '),
      overflow:'visible','data-formula':'transition',role:'img',color:n.fill,'aria-label':localized(n.value,lang)});
    tracks.forEach((p,i)=>{
      const node=el.children[i],t=phase(p,n);
      const matched=p.a&&p.b;
      const opacity=matched?1:Math.max(0,Math.min(1,p.a?1-t/.46:(t-.54)/.46));
      if((p.a||p.b).term)return paintNamed(node,p,n,opacity,t);
      const m=matched?p.start.map((v,k)=>mix(v,p.end[k],t)):[...(p.start||p.end)];
      m[4]+=n.x; m[5]+=n.y;
      if(matched){
        // Carry the group along a continuous arc. Its horizontal position
        // follows the same full-length track as the rest of the equation.
        m[5]+=lift(p,t,arc);
        if(p.shape)attrs(node,{d:p.shape(t),'data-outline':'true'});
        const left=p.a.spec[1],right=p.b.spec[1];
        for(const name of ['fill','stroke']){
          const l=left[name]==='currentColor'?n.fill:left[name],r=right[name]==='currentColor'?n.fill:right[name];
          if(l!==r&&/^#[\da-f]{6}$/i.test(l)&&/^#[\da-f]{6}$/i.test(r))attr(node,name,palette(l,r,t));
          else if(left[name]!==right[name])attr(node,name,t<.5?left[name]:right[name]);
        }
        if(node.localName==='rect')for(const name of ['x','y','width','height'])
          attr(node,name,mix(Number(left[name]||0),Number(right[name]||0),t));
      }
      attrs(node,{transform:'matrix('+m.join(' ')+')',opacity});
    });
  }
  return {plan,prepare,paint,locate,transfer};
}
