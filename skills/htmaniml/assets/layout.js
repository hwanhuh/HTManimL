// Shared similarity transforms for measured layout, SVG paint and live ports.
// Each level retains its local pivot and literal angle until after sampling.
function createLayout(element,anchor,drawText,drawInline,drawMath,termNode,mix,attr,defs,prefix){
  const identity={x:0,y:0,angle:0,scale:1,c:1,s:0};
  const point=(m,[x,y])=>m?[m.x+m.c*x-m.s*y,m.y+m.s*x+m.c*y]:[x,y];
  const inverse=(m,[x,y])=>m?[
    ((x-m.x)*m.c+(y-m.y)*m.s)/m.scale**2,
    ((y-m.y)*m.c-(x-m.x)*m.s)/m.scale**2
  ]:[x,y];
  function matrix({x=0,y=0,scale=1,angle=0,pivot:[cx,cy]=[0,0]}){
    const r=angle*Math.PI/180,c=scale*Math.cos(r),s=scale*Math.sin(r);
    return {x:x+cx-c*cx+s*cy,y:y+cy-s*cx-c*cy,c,s,angle,scale};
  }
  function compose(a,b){
    const [x,y]=point(a,[b.x,b.y]);
    return {x,y,c:a.c*b.c-a.s*b.s,s:a.c*b.s+a.s*b.c,angle:a.angle+b.angle,scale:a.scale*b.scale};
  }
  const product=chain=>chain.reduce((m,f)=>compose(m,matrix(f)),identity);
  function blend(a,b,u){
    const pair=k=>mix(a[k],b[k],u);
    const clip=a.clip&&b.clip?a.clip.map((v,i)=>mix(v,b.clip[i],u)):a.clip??b.clip;
    return {id:a.id,x:pair('x'),y:pair('y'),angle:pair('angle'),scale:pair('scale'),clip,
      pivot:[0,1].map(i=>mix(a.pivot?.[i]??0,b.pivot?.[i]??0,u))};
  }
  function between(a,b){
    const A=a._chain??[],B=b._chain??[];
    let k=0;
    while(k<A.length&&k<B.length&&A[k].id===B[k].id)k++;
    // A reparented mark has two different sets of local axes. Blend only
    // the unmatched suffix in the nearest shared coordinate system.
    const changed=k!==A.length||k!==B.length;
    const first=changed&&product(A.slice(k)),last=changed&&product(B.slice(k));
    return (n,u)=>{
      const chain=A.slice(0,k).map((f,i)=>blend(f,B[i],u));
      if(changed)chain.push(blend(first,last,u));
      n._chain=chain;n._pose=product(chain);
      if(!a._fit||!b._fit||a._fit.key!==b._fit.key||changed)delete n._fit;
      else n._fit={...a._fit,pad:a._fit.pad.map((v,i)=>mix(v,b._fit.pad[i],u))};
    };
  }

  // Measure what the renderer actually typesets. Use an unscaled, attached
  // SVG so nested TeX viewBoxes, fallback fonts and line breaks all count.
  const metrics=new Map(),live=new WeakMap();
  function measure(n,lang){
    if(live.has(n))return live.get(n);
    const x=n.x??0,y=n.y??0;
    const key=JSON.stringify([n.type,lang,n.d,n.formulas?.[lang],n.value,n.size,n.weight,n.font,
      n.lineHeight,n.tracking,n.maxWidth,n.align,n.runs?.[lang],n._portBox,n.hiddenTerms]);
    const animated=n._motion||n._words;
    if(animated||!metrics.has(key)){
      const meter=element('svg'),g=element('g');
      meter.setAttribute('class','layout-meter');
      meter.style.cssText='position:fixed;left:-9999px;visibility:hidden;pointer-events:none';
      const el=element(n.type==='math'?'svg':n.rich?'g':n.type);
      if(n.type==='path')el.setAttribute('d',n.d);
      else if(n.type==='math')drawMath(el,n,lang);
      else (n.rich?drawInline:drawText)(el,n,lang);
      for(const hidden of el.querySelectorAll('[opacity="0"]'))hidden.setAttribute('display','none');
      g.append(el);meter.append(g);document.body.append(meter);
      try{
        const b=g.getBBox(),box=[b.x-x,b.y-y,b.width,b.height];
        if(animated){
          const bounds=[b.x,b.y,b.width,b.height];
          live.set(n,bounds);return bounds;
        }
        if(metrics.size>=4096)metrics.clear();
        metrics.set(key,box);
      }finally{meter.remove()}
    }
    const [dx,dy,w,h]=metrics.get(key);
    return [x+dx,y+dy,w,h];
  }
  function union(boxes){
    const x=Math.min(...boxes.map(b=>b[0])),y=Math.min(...boxes.map(b=>b[1]));
    return [x,y,Math.max(...boxes.map(b=>b[0]+b[2]))-x,Math.max(...boxes.map(b=>b[1]+b[3]))-y];
  }
  function bounds(mark,lang,scope,term){
    const n=term==null?mark:termNode(mark,term,lang);
    if(!n)return;
    // Refit in the border's own space even if a child has a different clock.
    // Independently timed terms already hold positions in stage coordinates.
    let m=term!=null&&n._pose===null?identity:mark._pose??product(mark._chain);
    if(scope){
      const [x,y]=inverse(scope,[m.x,m.y]),angle=m.angle-scope.angle;
      m=matrix({x,y,angle,scale:m.scale/scope.scale});
    }
    if(n.angle)m=compose(m,matrix({angle:n.angle,pivot:n.pivot??anchor(n,lang)}));
    if(n.type==='circle'){
      const [cx,cy]=point(m,[n.x,n.y]),r=m.scale*n.r;
      return [cx-r,cy-r,2*r,2*r];
    }
    let points;
    if(n.type==='line')points=[[n.x1,n.y1],[n.x2,n.y2]];
    else if(n.type==='polyline')points=n.points;
    else{
      const [x,y,w,h]=n.type==='rect'||n.type==='image'?[n.x,n.y,n.w,n.h]:measure(n,lang);
      points=[[x,y],[x+w,y],[x,y+h],[x+w,y+h]];
    }
    return union(points.map(p=>[...point(m,p),0,0]));
  }
  const edge=(b,e)=>e==='left'?b[0]:e==='right'?b[0]+b[2]:e==='top'?b[1]:
    e==='bottom'?b[1]+b[3]:e==='centerX'?b[0]+b[2]/2:b[1]+b[3]/2;
  const shift=(item,x,y)=>{item.pose.x+=x;item.pose.y+=y};
  function pack(children,{columns=children.length,gap,rowGap,align},lang){
    const boxes=children.map(child=>box(child,lang));
    const rows=[],cols=[];
    boxes.forEach((b,i)=>{
      const row=Math.floor(i/columns),col=i%columns;
      rows[row]=Math.max(rows[row]??0,b[3]);cols[col]=Math.max(cols[col]??0,b[2]);
    });
    function offsets(sizes,gutter){
      let start=-(sizes.reduce((a,b)=>a+b)+(sizes.length-1)*gutter)/2;
      return sizes.map(v=>{const x=start;start+=v+gutter;return x});
    }
    const xs=offsets(cols,gap),ys=offsets(rows,rowGap),k=align==='center'?.5:align==='left'?0:1;
    boxes.forEach(([x,y,w,h],i)=>{
      const row=Math.floor(i/columns),col=i%columns;
      // Explicit child frame offsets are relative to the packed cell.
      const child=children[i];
      shift(child,xs[col]+(cols[col]-w)*k-x+child.pose.x,ys[row]+(rows[row]-h)/2-y+child.pose.y);
    });
  }
  const box=(item,lang,term)=>union(item.marks.map(n=>bounds(n,lang,null,term)));
  const fitted=([x,y,w,h],[a,b])=>({x:x-a,y:y-b,w:w+2*a,h:h+2*b});
  function prepare(map,plan,lang){
    const items=new Map();
    const find=ref=>items.get(typeof ref==='string'?ref:ref.math);
    for(const row of plan){
      const {id,children,arrange,fit,place}=row;
      const pose=children?{...row}:{id,x:0,y:0,angle:0,scale:1};
      let marks;
      if(children){
        const parts=children.map(find);
        if(arrange)pack(parts,arrange,lang);
        marks=parts.flatMap(p=>p.marks);
        for(const n of marks)n._chain.unshift(pose);
      }else{
        const n={...map.get(id),_chain:[pose]};
        if(fit){
          const target=find(fit.target),term=fit.target.term;
          const pad=Array.isArray(fit.pad)?fit.pad:[fit.pad,fit.pad];
          const ids=target.marks.map(m=>m.id);
          n._fit={ids,term,pad,key:JSON.stringify([ids,term])};
          Object.assign(n,fitted(box(target,lang,term),pad));
        }
        marks=[n];map.set(id,n);
      }
      const item={pose,marks};
      items.set(id,item);
      for(const {target,side,gap,align,edge:name,term} of place??[]){
        const a=box(item,lang,term),b=typeof target==='number'?[target,target,0,0]:box(find(target),lang,target.term);
        const delta=e=>edge(b,e)-edge(a,e);
        if(name){
          const horizontal=['left','right','centerX'].includes(name);
          shift(item,horizontal?delta(name):0,horizontal?0:delta(name));
        }else if(side==='right'||side==='left'){
          shift(item,side==='right'?b[0]+b[2]+gap-a[0]:b[0]-gap-a[0]-a[2],
            delta(align==='center'?'centerY':align));
        }else{
          shift(item,delta(align==='center'?'centerX':align),
            side==='bottom'?b[1]+b[3]+gap-a[1]:b[1]-gap-a[1]-a[3]);
        }
      }
    }
    for(const n of map.values())if(n._chain)n._pose=product(n._chain);
  }
  // Placement gives the two destinations. A border additionally follows
  // the sampled marks, including independent clocks and nonlinear rotations.
  function refit(raw,lang){
    const done=new Set();
    function resolve(id){
      const n=raw.get(id);
      if(!n?._fit||done.has(id))return n;
      done.add(id);
      const {ids,pad,term}=n._fit;
      const marks=ids.map(resolve);
      if(marks.some(m=>!m?._chain))return n;
      const boxes=marks.map(m=>bounds(m,lang,n._pose,term)).filter(Boolean);
      if(!boxes.length)return n;
      const result={...n,...fitted(union(boxes),pad)};
      raw.set(id,result);
      return result;
    }
    for(const [id,n] of raw)if(n._fit)resolve(id);
  }
  // Intersect inherited windows in each child's local coordinates. One
  // SVG clip per mark preserves arbitrary interleaved paint order.
  const windows=new Map();
  function trim(poly,axis,limit,sign){
    const result=[];
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length];
      const left=limit-sign*a[axis],right=limit-sign*b[axis];
      if(left>=0)result.push(a);
      if((left>=0)!==(right>=0))result.push(a.map((v,k)=>mix(v,b[k],left/(left-right))));
    }
    return result;
  }
  function clip(el,n,lang,[z,dx,dy]){
    const host=el._frame??el;
    let poly;
    for(const f of n._chain??[]){
      if(poly){
        const m=matrix(f);
        poly=poly.map(p=>inverse(m,p));
      }
      if(!f.clip)continue;
      const [w,h]=f.clip.map(v=>v/2);
      if(!poly)poly=[[-w,-h],[w,-h],[w,h],[-w,h]];
      else for(const sign of [1,-1])poly=trim(trim(poly,0,w,sign),1,h,sign);
    }
    if(!poly){
      attr(host,'clip-path',null);attr(el,'data-frame-clip',null);
      return;
    }
    let win=windows.get(n.id);
    if(!win){
      win=element('clipPath');
      win.id=prefix+'frame-clip-'+windows.size;
      win.append(element('polygon'));windows.set(n.id,win);
    }
    if(!win.parentNode)defs.append(win);
    const screen=poly.map(p=>{const [x,y]=point(n._pose,p);return [x*z+dx,y*z+dy,0,0]});
    attr(el,'data-frame-clip',(screen.length?union(screen):[0,0,0,0]).join(' '));
    if(n.angle){
      const turn=matrix({angle:n.angle,pivot:n.pivot??anchor(n,lang)});
      poly=poly.map(p=>inverse(turn,p));
    }
    attr(win.firstChild,'points',poly.join(' '));
    attr(host,'clip-path','url(#'+win.id+')');
  }
  function portBox(n,lang){
    const [x,y,w,h]=measure(n,lang);
    return [x+w/2,y+h/2,w/2,h/2];
  }
  return {prepare,between,refit,point,inverse,clip,portBox};
}
