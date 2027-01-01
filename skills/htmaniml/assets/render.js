// A render is a pure sample of two authored steps. Reverse, replay and scrub
// use the same transition, including staggered births and merges.
function localized(value, lang) {
  return typeof value === 'string' ? value : value?.[lang] ?? '';
}

// DOM bounds ignore clipping. Review and term inspection opt into this
// calculation, so playback never needs to read the browser's layout.
function visibleBox(el,box){
  const viewport=el.closest('[data-camera-clip]')?._viewport;
  const frame=el.closest('[data-frame-clip]')?.dataset.frameClip;
  if(!viewport&&!frame)return box;
  const area=el.closest('.dissolve-layer, #stage').getBoundingClientRect();
  let {left,top,right,bottom}=box;
  for(const clip of [viewport,frame?.split(' ').map(Number)]){
    if(!clip)continue;
    const [x,y,w,h]=clip;
    left=Math.max(left,area.left+x*area.width/1600);
    top=Math.max(top,area.top+y*area.height/900);
    right=Math.min(right,area.left+(x+w)*area.width/1600);
    bottom=Math.min(bottom,area.top+(y+h)*area.height/900);
    // A path or an anchor can have zero width or height before clipping.
    if(w<=0||h<=0||right<left||bottom<top||right===left&&box.width||bottom===top&&box.height)return null;
  }
  return new DOMRect(left,top,right-left,bottom-top);
}

function createRenderer(stage, deck, shared, prefix='') {
  stage._visibleBox=visibleBox;
  const ns='http://www.w3.org/2000/svg';
  const element=tag=>document.createElementNS(ns,tag);
  // The renderer owns these attributes. Keep their sampled values beside
  // the nodes so stable styles need neither a DOM read nor string conversion.
  const attr=(el,k,v)=>{
    const values=el._attrs??=Object.create(null);
    if(values[k]===v)return;
    if(v==null){
      if(values[k]!=null)el.removeAttribute(k);
    }else el.setAttribute(k,v);
    values[k]=v;
  };
  const attrs=(el,obj)=>{for(const k in obj)attr(el,k,obj[k])};
  // Compare normalized records only when constructing a segment. Identical
  // rows in the embedded JSON need not share their JS object identity.
  function same(a,b){
    if(a===b)return true;
    if(!a||!b||typeof a!=='object'||typeof b!=='object')return false;
    if(Array.isArray(a)){
      if(!Array.isArray(b)||a.length!==b.length)return false;
      for(let i=0;i<a.length;i++)if(!same(a[i],b[i]))return false;
      return true;
    }
    const keys=Object.keys(a);
    return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]));
  }
  const clamp=t=>Math.min(1,Math.max(0,t));
  const mix=(a,b,t)=>a+(b-a)*t;
  const smooth=t=>t*t*t*(10+t*(-15+6*t));
  const curve=motionEase;
  const palette=(a,b,t)=>{
    if(a===b||t<=0)return a;
    if(t>=1)return b;
    if(a==='none'||b==='none')return t<.5?a:b;
    return '#'+[1,3,5].map(i=>Math.round(mix(parseInt(a.slice(i,i+2),16),
      parseInt(b.slice(i,i+2),16),t)).toString(16).padStart(2,'0')).join('');
  };
  // SVG 'none' has no RGB components. Fade the other endpoint's paint
  // in place so an outline need not disappear when its interior changes.
  function mixPaint(a,b,t){
    if(a===b||t<=0||t>=1||a!=='none'&&b!=='none')return palette(a,b,t);
    const color=a==='none'?b:a;
    const alpha=a==='none'?t:1-t;
    return color+Math.round(255*alpha).toString(16).padStart(2,'0');
  }
  // Keep the canvas in normal HTML layout. Composited canvases in an SVG
  // foreignObject can ignore viewBox scaling in WebKit. Separate SVG runs
  // preserve the original layer order on both sides of each 3D viewport.
  const defs=element('defs');
  function sheet(){
    const svg=element('svg');
    attrs(svg,{viewBox:'0 0 1600 900','aria-hidden':true});
    return svg;
  }
  const base=sheet();base.append(defs);
  stage.replaceChildren(base);
  stage.style.backgroundColor=deck.theme.bg;
  const drawSpace=shared??(typeof createSpace==='function'?createSpace(deck.meshes,deck.fields,deck.batches,deck.textures):null);
  const measure=document.createElement('canvas').getContext('2d');
  const widths=new Map();
  const fontFamily=n=>n.font==='mono'?deck.theme.mono:n.font==='sans'?deck.theme.font:n.font;
  function textWidth(n,line) {
    const font=n.weight+' 100px '+fontFamily(n), key=font+'\n'+line;
    if(!widths.has(key)) {
      if(widths.size>=8192)widths.clear();
      measure.font=font;
      widths.set(key,measure.measureText(line).width/100);
    }
    return widths.get(key)*n.size + Math.max(0,Array.from(line).length-1)*n.tracking;
  }
  function formulaBox(n,lang){
    if(n._portBox)return [n.x+n._portBox[0],n.y,...n._portBox.slice(1)];
    const {box}=deck.formulas[n.formulas[lang]];
    const k=Math.min(n.size/1000,(n.maxWidth??Infinity)/box[2]);
    const w=box[2]*k, h=box[3]*k;
    const x=n.x+(n.align==='middle'?0:n.align==='start'?w/2:-w/2);
    return [x,n.y,w/2,h/2];
  }
  function mathShape(spec){
    if(typeof spec==='string')return document.createTextNode(spec);
    const [tag,values,children]=spec, el=element(tag);
    attrs(el,values);
    el.append(...children.map(mathShape));
    return el;
  }
  let terms;
  function drawMath(el,n,lang){
    if(n._motion)return terms.paint(el,n,lang);
    el._tracks=null;
    const index=n.formulas[lang], f=deck.formulas[index];
    const [x,y,w,h]=formulaBox(n,lang);
    if(el._formula!==index){
      el.replaceChildren(...f.parts.map(mathShape));
      el._formula=index;el._hidden=null;
      attrs(el,{viewBox:f.box.join(' '),overflow:'visible',role:'img','data-formula':index});
    }
    if(el._hidden!==n.hiddenTerms){
      for(const mark of el.querySelectorAll('[data-term-id]'))
        attr(mark,'opacity',n.hiddenTerms?.includes(mark.dataset.termId)?0:null);
      el._hidden=n.hiddenTerms;
    }
    attrs(el,{x:x-w,y:y-h,width:w*2,height:h*2,color:n.fill,'aria-label':localized(n.value,lang)});
  }
  const anchor=(n,lang)=>{
    if(n.type==='math')return formulaBox(n,lang);
    if(n.type==='circle') return [n.x,n.y,n.r,n.r];
    if(n.type==='rect'||n.type==='image'||n.type==='view3d')return [n.x+n.w/2,n.y+n.h/2,n.w/2,n.h/2];
    if(n.type==='text'){
      if(n.runs?.[lang]){
        const {width,height,start}=inlineLayout(n,lang);
        return [start+width/2,n.y,width/2,height/2];
      }
      const parts=localized(n.value,lang).split('\n');
      const width=Math.max(...parts.map(l=>textWidth(n,l)));
      const k=width?Math.min(1,(n.maxWidth??Infinity)/width):1;
      const w=width*k/2;
      return [n.x+(n.align==='start'?w:n.align==='end'?-w:0),n.y,w,n.lineHeight*k*parts.length/2];
    }
    if(n.type==='line')return [(n.x1+n.x2)/2,(n.y1+n.y2)/2,0,0];
    if(n.type==='polyline'||(n.type==='link'&&n.points))return [...n.points[0],0,0];
    return [n.x??0,n.y??0,0,0];
  };
  const layout=typeof createLayout==='function'
    ?createLayout(element,anchor,drawText,drawInline,drawMath,termNode,mix,attr,defs,prefix):null;
  const termMotion=()=>createTermMotion(deck,element,attrs,mathShape,formulaBox,mix,palette,layout,attr);
  if(typeof createTermMotion==='function')terms=termMotion();
  function ghost(n,target,lang) {
    const g={...n,opacity:0};
    if(g.bind){
      // Fade from zero opacity. A split or merge also owns its ghost geometry.
      if(target)delete g.bind;
      else{g.bind={...g.bind};delete g.bind.opacity}
    }
    if(!target)return g;
    delete g.pin;delete g.follow;
    const center=port(target,'center',0,lang);
    const [x,y]=n._pose?layout.inverse(n._pose,center):center;
    if(g.pivot)g.angle=0;
    if(n.type==='rect'||n.type==='image')Object.assign(g,{x,y,w:0,h:0,rx:0});
    else if(n.type==='circle')Object.assign(g,{x,y,r:0});
    else if(n.type==='text'||n.type==='math')Object.assign(g,{x,y,size:n.size*.45});
    else if(n.type==='line')Object.assign(g,{x1:x,y1:y,x2:x,y2:y});
    else if(n.type==='polyline')g.points=n.points.map(()=>[x,y]);
    return g;
  }
  const fields=['x','y','w','h','r','rx','x1','x2','y1','y2','size','weight','lineHeight','tracking','opacity','angle','strokeWidth','gap','maxWidth'];
  function spatialTween(a,b,clock,hasSource,hasDestination){
    // An entering or retiring panel keeps its own camera. Its live aim
    // still moves, but an old orbit or keyframe must not play a second time.
    const single=a.camera===b.camera;
    // Equal stops may still make a complete turn or visit camera keys.
    const held=single||!b.camera.turns&&!b.camera.keyframes?.length&&same(a.camera,b.camera);
    const sampleCamera=held&&!a.camera.bind&&!a.camera.track?()=>a.camera:
      cameraPath(a.camera,single?{...b.camera,keyframes:[],turns:0}:b.camera);
    const first=new Map(a.objects.map(o=>[o.id,o])),second=new Map(b.objects.map(o=>[o.id,o]));
    const pairs=[...new Set([...first.keys(),...second.keys()])].map(id=>{
      const p=first.get(id),q=second.get(id);
      return [p,q,!p?.bind&&same(p,q)];
    });
    const stationary=pairs.every(([,,fixed])=>fixed);
    const lerp=(x,y,t)=>x.map((v,i)=>mix(v,y[i],t));
    return (n,overall,time)=>{
      const left=bindings?.values(hasSource),right=bindings?.values(!hasDestination);
      n.objects=stationary?a.objects:pairs.map(([src,dst,fixed])=>{
        if(fixed)return src;
        if(src?.bind)src=boundObject(src,left);
        if(dst?.bind)dst=boundObject(dst,right);
        const p=src??dst,q=dst??src;
        const t=clock?.('objects',time,overall,p.id)??overall;
        if(p.glyph)return {...p,batchTo:q.batch,phase:t,
          size:mix(src?p.size:0,dst?q.size:0,t),color:palette(p.color,q.color,t)};
        const phase=clock?.('morph',time,overall,p.id)??overall;
        const x=src?p.scale:[0,0,0],y=dst?q.scale:[0,0,0];
        const morph=src&&dst&&q.morph&&p.mesh!==q.mesh;
        const pair=q.correspondence;
        let shape={mesh:phase<.5?p.mesh:q.mesh};
        if(morph&&phase>0&&phase<1){
          if(pair?.method==='field')shape={mesh:p.mesh,field:pair.field,phase};
          else shape={mesh:pair?.a??p.mesh,meshTo:pair?.b??q.mesh,phase};
        }
        if(p.texture!=null||q.texture!=null){
          // The mapping travels with the vertices. A replacement image
          // switches once, while the material window travels continuously.
          shape.texture=t<.5?p.texture:q.texture;
          shape.uvClip=lerp(p.uvClip??[0,0,1,1],q.uvClip??[0,0,1,1],t);
        }
        const scale=lerp(x,y,t);
        const pose=src&&dst&&p.rod&&q.rod&&p.batch==null
          ?rodPose(lerp(p.rod[0],q.rod[0],t),lerp(p.rod[1],q.rod[1],t),
            mix(p.rodRadius??p.scale[0],q.rodRadius??q.scale[0],t))
          :{scale,position:lerp(p.position,q.position,t),rotation:p.quaternion&&q.quaternion
            ?snapshotRotation(p.quaternion,q.quaternion,t):lerp(p.rotation,q.rotation,t)};
        return {id:p.id,...shape,batch:p.batch,count:p.count,grid:mix(p.grid,q.grid,t),color:palette(p.color,q.color,t),
          ...(p.wire||q.wire?{wire:palette(p.wire||q.wire,q.wire||p.wire,t),wireWidth:mix(p.wireWidth??0,q.wireWidth??0,t)}:{}),
          ...pose};
      });
      // The lens and orbit own their clock. Aim through the current transforms
      // and morph phase even when the camera clock is holding an endpoint.
      n.camera=sampleCamera(clock?.('camera',time,overall)??overall,n,deck.meshes,left,right,drawSpace.buffers);
    };
  }
  function phrase(a,b,lang){
    const layout=n=>{
      const line=localized(n.value,lang),words=[...line.matchAll(/\S+/gu)];
      if(line.includes('\n')||!words.length||words.length>80)return null;
      const width=textWidth(n,line),k=Math.min(1,(n.maxWidth??Infinity)/width);
      const start=n.align==='start'?0:n.align==='middle'?-width/2:-width;
      return {k,words:words.map(m=>{
        const word=m[0];
        // Match a word across sentence endings. Keep case, internal marks
        // and operators intact (e.g. X vs x, C++, n!, 0.25).
        const key=word.replace(/(\p{L})[.,:;?…。！？、，]+$/u,'$1');
        return {word,key,dx:(start+(m.index?textWidth(n,line.slice(0,m.index))+n.tracking:0))*k};
      })};
    };
    const left=layout(a),right=layout(b);
    if(!left||!right)return;
    const A=left.words,B=right.words;
    const matchesByOrder=commonWords(A.map(w=>w.key),B.map(w=>w.key));
    // An isolated article travelling across the title looks like a subject.
    // Keep it with its phrase, or respect an explicit matchWords request.
    const pairs=matchesByOrder.filter(([i,j],k,list)=>{
      if(b.id!=='@title'||b.matchWords===true||!/^(?:a|an|the|of|to|and|The|An)$/.test(A[i].key))return true;
      const adjacent=d=>list[k+d]?.[0]===i+d&&list[k+d][1]===j+d;
      return adjacent(-1)||adjacent(1)||Math.abs(A[i].dx-B[j].dx)<a.size;
    });
    if(!pairs.length)return;
    const used=new Set(pairs.map(p=>p[1])),matches=new Map(pairs);
    const spans=A.flatMap((first,i)=>{
      const last=B[matches.get(i)];
      if(!last||first.word===last.word)return [{first,last}];
      const word=first.key,parts=[{first,last,word}];
      // Only the punctuation fades. It follows the same path as its word.
      const dx=first.dx+(textWidth(a,word)+a.tracking)*left.k;
      const end=last.dx+(textWidth(b,word)+b.tracking)*right.k;
      for(const [entry,fade] of [[first,'out'],[last,'in']]){
        const suffix=entry.word.slice(word.length);
        if(suffix)parts.push({first:{dx},last:{dx:end},word:suffix,fade});
      }
      return parts;
    });
    B.forEach((last,i)=>{if(!used.has(i))spans.push({last})});
    return {spans,from:left.k,to:right.k};
  }
  function tip(trace){
    const point=trace?.points?.at(-1);
    if(!point)return;
    if(!trace.angle)return trace._pose?layout.point(trace._pose,point):point;
    const [cx,cy]=trace.pivot??trace.points[0],r=trace.angle*Math.PI/180;
    const x=point[0]-cx,y=point[1]-cy;
    const end=[cx+x*Math.cos(r)-y*Math.sin(r),cy+x*Math.sin(r)+y*Math.cos(r)];
    return trace._pose?layout.point(trace._pose,end):end;
  }
  // Resolve a split or merge once, at the corresponding endpoint. The live
  // source may travel elsewhere while the copy follows an independent path.
  function endpoint(map,id,lang){
    const n=map.get(id);
    if(n?.pin?.math){
      const point=termPoint(endpoint(map,n.pin.math,lang),n.pin.term,lang);
      if(point)return {...n,x:point[0]+(n.offset?.[0]??0),y:point[1]+(n.offset?.[1]??0)};
    }
    if(!n?.follow)return n;
    const path=map.get(n.follow);
    const points=path.type==='link'?routePoints(path,key=>endpoint(map,key,lang),lang)
      :tracing(path.points,path.draw??1);
    const [x,y]=tip({...path,points}),[dx,dy]=n.offset??[0,0];
    return {...n,x:x+dx,y:y+dy};
  }
  function digits(n){
    const v=n.number.toFixed(n.precision);
    return Number(v)===0?(0).toFixed(n.precision):v;
  }
  function setNumber(n,v,lang){
    n.number=n.increment?Math.round(v/n.increment)*n.increment:v;
    n.value=localized(n.prefix,lang)+digits(n)+localized(n.suffix,lang);
    return n;
  }
  function tween(src,dst,A,B,lang,ease,clock,termPlan) {
    const a=src||ghost(dst,endpoint(A,dst.enterFrom,lang),lang);
    const b=dst||ghost(src,endpoint(B,src.exitTo,lang),lang);
    // A retiring illustration clears the stage before unrelated labels enter.
    // Explicit timing and tracked split/merge motions still use the full clock.
    // An entrance delay must not also delay an unrelated exit.
    const timing=dst||(src.exitTo?src:{});
    const autonomous=timing.delay==null&&timing.span==null;
    // A new formula receiving existing ink needs a visible layer from
    // the start. Its unpaired operators still enter on the formula clock.
    if(!src&&termPlan?.imports.size)a.opacity=b.opacity;
    const incoming=!src&&!dst.enterFrom&&autonomous&&!termPlan?.imports.size;
    const outgoing=!dst&&!src.exitTo&&autonomous;
    const delay=timing.delay??(incoming ? .52 : 0);
    const span=timing.span??(outgoing ? .42 : 1-delay);
    const props=fields.filter(k=>a[k]!=null&&b[k]!=null&&
      (a[k]!==b[k]||a.bind?.[k]!=null||b.bind?.[k]!=null));
    const spatial=a.type==='view3d'?spatialTween(a,b,clock,!!src,!!dst):null;
    const liveSpace=spatial&&[a,b].some(v=>v.camera.bind||v.objects.some(o=>o.bind));
    const dynamicPath=a.bind?.points!=null||b.bind?.points!=null;
    const fixedPaths=a.type==='polyline'&&!dynamicPath?
      (same(a.points,b.points)?[a.points,a.points]:alignPaths(a.points,b.points)):null;
    const fixedRoute=a.type==='link'&&!a.sourceTerm&&!b.sourceTerm&&!a.targetTerm&&!b.targetTerm&&
      ['source','target','sourceSide','targetSide','sourceAt','targetAt','gap','bend','bendAt'].every(k=>a[k]===b[k]);
    const path=a.type==='path'?pathBlend(a.d,b.d):null;
    // A selected label already has its own clock. Endpoint word matching or
    // a crossfade would hide it just when a category can change.
    const liveText=a.bind?.text!=null||b.bind?.text!=null;
    const movedText=!liveText&&(a.type==='text'||a.type==='math')&&localized(a.value,lang)!==localized(b.value,lang);
    const numeric=a.number!=null&&b.number!=null;
    const words=movedText&&!numeric&&!a.runs?.[lang]&&!b.runs?.[lang]&&a.type==='text'&&(b.matchWords??(b.id==='@title'))?phrase(a,b,lang):null;
    const motion=a.type==='math'&&(b.morph!==false||termPlan?.moved.size)&&
      (termPlan||a.formulas[lang]!==b.formulas[lang]||src&&dst&&a!==b&&(b.termFrom||a.hiddenTerms||b.hiddenTerms))
      ?terms.prepare(a,b,lang,termPlan,clock):null;
    const relativeBox=n=>{
      const [x,,w,h]=formulaBox(n,lang);
      return [x-n.x,w,h];
    };
    // An unchanged equation can still move between alignments or width
    // constraints. Share its measured box with the glyphs and the ports.
    const bounds=a.type==='math'&&(movedText||a.align!==b.align||a.maxWidth!==b.maxWidth)
      ?[relativeBox(a),relativeBox(b)]:null;
    const textWidths=a.type==='text'&&(!movedText||numeric)&&(a.maxWidth==null)!==(b.maxWidth==null)
      ?[2*anchor(a,lang)[2],2*anchor(b,lang)[2]]:null;
    // A regular fade inherits the visible mark's stream. A changed binding
    // interpolates between live values using the usual per-node clock.
    const sample=(mark,left)=>{
      const n=bindings.node(mark,left);
      return n.bind.number!=null?setNumber(n,n.number,lang):n;
    };
    // Even while a connector's own clock is held, it needs both names
    // to find the correct branch of a travelling term.
    const handoff=a.pin?.math&&b.pin?.math||a.type==='link'&&
      (a.sourceTerm&&b.sourceTerm||a.targetTerm&&b.targetTerm);
    const transform=a._chain||b._chain?layout.between(a,b):null;
    // Keep dependencies live. A stationary link still follows its two
    // endpoints, and a bound mark still samples its shared program once.
    if(!timing.via&&!motion&&!termPlan&&!handoff&&!spatial&&same(a,b)){
      if(!a.bind)return ()=>a;
      if(bindings.shared)return ()=>sample(a,true);
    }
    const first=a,last=b;
    return (time,phase)=>{
      const a=first.bind?sample(first,!!src):first,b=last.bind?sample(last,!dst):last;
      const fallback=delay===0&&span===1?phase:curve(clamp((time-delay)/span),ease);
      const u=clock?.('all',time,fallback)??fallback;
      if(!clock&&!termPlan&&!handoff&&!liveSpace&&u<=0)return a;
      if(!clock&&!termPlan&&!handoff&&!liveSpace&&u>=1)return b;
      const n={...(u<.5?a:b)};
      transform?.(n,u);
      for(const k of props)n[k]=mix(a[k],b[k],u);
      if(a.pivot&&b.pivot)n.pivot=a.pivot.map((v,i)=>mix(v,b.pivot[i],u));
      if(timing.via && n.x!=null){
        const [x,y]=timing.via;
        n.x+=2*u*(1-u)*(x-(a.x+b.x)/2-(n.type==='rect'?(a.w+b.w)/4:0));
        n.y+=2*u*(1-u)*(y-(a.y+b.y)/2-(n.type==='rect'?(a.h+b.h)/4:0));
      }
      if(clock)n.opacity=mix(a.opacity,b.opacity,clock('opacity',time,u));
      if(textWidths)n.maxWidth=mix(textWidths[0],textWidths[1],u);
      if(bounds){
        n._portBox=bounds[0].map((v,i)=>mix(v,bounds[1][i],u));
      }
      if(numeric){
        setNumber(n,mix(a.number,b.number,u),lang);
      }else if(words&&u>0&&u<1){n._words=words;n._phase=u}
      else if(motion&&(termPlan||u>0&&u<1)){n._motion=motion;n._phase=u;n._time=time}
      else if(movedText&&a.type==='text')n.opacity*=Math.abs(2*u-1);
      else if(movedText||a.type==='image'&&a.image!==b.image)n.opacity*=smooth(clamp(Math.abs(2*u-1)*1.75));
      // Pin and follow corrections below add to this local offset.
      if(n.type==='text'&&a.align!==b.align&&!words){
        const cx=pose=>anchor(pose,lang)[0]-pose.x;
        n.x+=mix(cx(a),cx(b),u)-cx(n);
      }
      if(spatial)spatial(n,u,time);
      if(path)n.d=path(u);
      if(a.type==='link'){
        n.draw=mix(a.draw??1,b.draw??1,clock?.('draw',time,u)??u);
        if(!fixedRoute)n._routes=[[a,1-u],[b,u]];
      }
      const paths=dynamicPath?alignPaths(a.points,b.points):fixedPaths;
      if(paths){
        n.points=paths[0]===paths[1]?paths[0]:paths[0].map((p,i)=>between(p,paths[1][i],u));
        n.draw=mix(a.draw??1,b.draw??1,clock?.('draw',time,u)??u);
      }
      if(a.pin||b.pin||a.follow||b.follow)n._bindings=[[a,1-u],[b,u]];
      n.fill=mixPaint(a.fill,b.fill,u); n.stroke=mixPaint(a.stroke,b.stroke,u);
      return n;
    };
  }
  const direction={left:[-1,0],right:[1,0],top:[0,-1],bottom:[0,1],center:[0,0]};
  function port(node,side,gap,lang,at=.5) {
    const pivot=anchor(node,lang),[dx,dy]=direction[side];
    const [x,y,w,h]=node._pose&&(node.type==='text'||node.type==='math')?layout.portBox(node,lang):pivot;
    if(node._pose)gap/=node._pose.scale;
    const rad=(node.angle||0)*Math.PI/180, ux=dx*(w+gap)+Math.abs(dy)*(2*at-1)*w,uy=dy*(h+gap)+Math.abs(dx)*(2*at-1)*h;
    const [cx,cy]=node.pivot??pivot, px=x+ux-cx, py=y+uy-cy;
    const p=[cx+px*Math.cos(rad)-py*Math.sin(rad),cy+px*Math.sin(rad)+py*Math.cos(rad)];
    return node._pose?layout.point(node._pose,p):p;
  }
  function termNode(n,name,lang,other,peer,arrival){
    if(!n||name==null)return n;
    // Both poses of a retargeted wire or pin must use the travelling
    // occurrence, even when the source stays on screen as a separate copy.
    const handoff=peer&&peer.id!==n.id&&
      (terms.transfer(n,name,peer.id,other)||terms.transfer(peer,other,n.id,name));
    const box=handoff||terms.locate(n,name,lang,peer&&peer.id!==n.id?null:other,arrival);
    if(!box)return null;
    const [x,y,w,h,angle]=box;
    return {type:'rect',_pose:angle==null?n._pose:null,x:x-w/2,y:y-h/2,w,h,angle:angle??n.angle,pivot:angle==null?n.pivot??anchor(n,lang):[x,y]};
  }
  function termPoint(n,name,lang,other,peer,arrival){
    const mark=termNode(n,name,lang,other,peer,arrival);
    return mark&&port(mark,'center',0,lang);
  }
  function route(n,get,lang,other,arrival){
    const endpointMark=key=>termNode(get(n[key]),n[key+'Term'],lang,other?.[key+'Term'],
      other?.[key+'Term']&&other[key]!==n[key]?get(other[key]):null,arrival);
    const a=endpointMark('source'),b=endpointMark('target');
    if(!a||!b)return null;
    const start=port(a,n.sourceSide,n.gap,lang,n.sourceAt),end=port(b,n.targetSide,n.gap,lang,n.targetAt);
    const [x,y]=start,[u,v]=end;
    if(n.bend==='x'){const k=mix(x,u,n.bendAt);return [start,[k,y],[k,v],end]}
    if(n.bend==='y'){const k=mix(y,v,n.bendAt);return [start,[x,k],[u,k],end]}
    return [start,end];
  }
  function routePoints(n,get,lang){
    if(!n._routes){
      const points=route(n,get,lang);
      return points&&tracing(points,n.draw??1);
    }
    const poses=n._routes;
    const routes=poses.flatMap(([p,w],i)=>w>0?[[route(p,get,lang,poses[1-i]?.[0],i===1),w]]:[]);
    let points=routes[0][0];
    if(routes.length===2&&points&&routes[1][0]){
      const [a,b]=alignPaths(points,routes[1][0]);
      points=a.map((p,i)=>between(p,b[i],routes[1][1]));
    }
    return points&&tracing(points,n.draw??1);
  }
  const arrowIds=new Map();
  function marker(color){
    if(!arrowIds.has(color)){
      const m=element('marker'),head=element('path'),id=prefix+'arrow-'+arrowIds.size;
      attrs(m,{id,viewBox:'0 0 14 14',markerUnits:'userSpaceOnUse',markerWidth:15,markerHeight:15,refX:12,refY:7,orient:'auto'});
      attrs(head,{d:'M1 1 L13 7 L1 13 L4 7 Z',fill:color});
      m.append(head);defs.append(m);arrowIds.set(color,id);
    }
    return 'url(#'+arrowIds.get(color)+')';
  }
  function inlineLayout(n,lang){
    const parts=n.runs[lang].map(value=>{
      if(value===null)value=digits(n);
      if(typeof value==='string')return {value,w:textWidth(n,value),h:n.lineHeight};
      const [,,w,h]=deck.formulas[value].box;
      return {value,w:w*n.size/1000,h:h*n.size/1000};
    });
    const raw=parts.reduce((sum,p)=>sum+p.w,0),k=Math.min(1,(n.maxWidth??Infinity)/(raw||1));
    const width=raw*k,height=Math.max(...parts.map(p=>p.h))*k;
    const start=n.x-(n.align==='middle'?width/2:n.align==='end'?width:0);
    return {parts,width,height,start,k};
  }
  function drawInline(el,n,lang){
    const runs=n.runs?.[lang];
    if(!runs){
      if(!el._plain){el._runs=null;el._plain=element('text');el.replaceChildren(el._plain)}
      return drawText(el._plain,n,lang);
    }
    const {parts,start,k}=inlineLayout(n,lang);
    if(el._runs!==runs){
      el._plain=null;el._runs=runs;
      el.replaceChildren(...parts.map(({value})=>{
        if(typeof value==='string'){
          const label=element('text');label.style.whiteSpace='pre';label.textContent=value;return label;
        }
        const node=element('svg'),f=deck.formulas[value];
        attrs(node,{viewBox:f.box.join(' '),overflow:'visible'});
        node.append(...f.parts.map(mathShape));return node;
      }));
    }
    let x=start;
    parts.forEach(({value,w,h},i)=>{
      const child=el.children[i];
      if(runs[i]===null&&child.textContent!==value)child.textContent=value;
      if(typeof value==='string')attrs(child,{x,y:n.y,'font-family':fontFamily(n),'font-size':n.size*k,
        'font-weight':Math.round(n.weight),'letter-spacing':n.tracking*k,'dominant-baseline':'central'});
      else attrs(child,{x,y:n.y-h*k/2,width:w*k,height:h*k,color:n.fill});
      x+=w*k;
    });
  }
  function drawText(el,n,lang) {
    if(n._words){
      const {spans,from,to}=n._words,t=n._phase,k=mix(from,to,t);
      if(el._words!==spans){
        el._value=null;el._words=spans;
        el.replaceChildren(...spans.map(({first,last,word})=>{
          const s=element('tspan');s.textContent=word??(first??last).word;return s;
        }));
      }
      attrs(el,{'font-family':fontFamily(n),'font-size':n.size*k,'font-weight':Math.round(n.weight),
        'letter-spacing':n.tracking*k,'dominant-baseline':'central','text-anchor':'start'});
      spans.forEach(({first,last,fade},i)=>{
        // The track has already eased t. Let the position and the type
        // scale travel together while outgoing and incoming words fade.
        const dx=first&&last?mix(first.dx,last.dx,t):(first??last).dx;
        // Dim only the changing words before they obscure a passing phrase.
        const opacity=first&&last&&!fade?1:Math.max(0,!last||fade==='out'?1-2*t:2*t-1)**2.5;
        attrs(el.children[i],{x:n.x+dx,y:n.y,opacity});
      });
      return;
    }
    el._words=null;
    const value=localized(n.value,lang),lines=value.split('\n');
    if(el._value!==value) {
      if(el._value!=null&&el.children.length===lines.length){
        for(let i=0;i<lines.length;i++)if(el.children[i].textContent!==lines[i])el.children[i].textContent=lines[i];
      }else{
        const spans=lines.map(line=>{const s=element('tspan');s.textContent=line;return s});
        el.replaceChildren(...spans);
      }
      el._value=value;
    }
    const widest=n.maxWidth?Math.max(...lines.map(line=>textWidth(n,line))):0;
    const k=widest>n.maxWidth?n.maxWidth/widest:1;
    attrs(el,{'font-family':fontFamily(n),'font-size':n.size*k,'font-weight':Math.round(n.weight),
      'letter-spacing':n.tracking*k,'dominant-baseline':'central','text-anchor':n.align});
    for(let i=0;i<lines.length;i++)attrs(el.children[i],{x:n.x,y:n.y+(i-(lines.length-1)/2)*n.lineHeight*k});
  }
  function paint(el,n,state,lang,camera,notify) {
    const [z,dx,dy]=n.fixed||n.id.startsWith('@')?[1,0,0]:camera;
    attr(el,'opacity',n.opacity);
    if(n.type==='view3d'){
      const [x,y]=n.pivot??[n.x+n.w/2,n.y+n.h/2];
      Object.assign(el.style,{left:(n.x*z+dx)/16+'%',top:(n.y*z+dy)/9+'%',width:n.w*z/16+'%',height:n.h*z/9+'%',
        opacity:n.opacity,visibility:n.opacity<=0?'hidden':'visible',
        transformOrigin:(x-n.x)*100/n.w+'% '+(y-n.y)*100/n.h+'%',
        transform:n.angle?'rotate('+n.angle+'deg)':'none'});
      if(n.opacity>0)drawSpace(el,n,notify);
      return;
    }
    if(n.opacity<=0)return;
    attrs(el,{fill:n.fill,stroke:n.stroke,'stroke-width':n.strokeWidth,'stroke-dasharray':n.dash,
      'stroke-linecap':n.cap||'round','stroke-linejoin':'round','marker-end':n.arrow?marker(n.stroke):null});
    let transform=!worldGroups&&(z!==1||dx||dy)?`translate(${dx} ${dy}) scale(${z})`:'';
    if(n._pose||el._attrs['data-frame-clip']!=null)layout.clip(el,n,lang,[z,dx,dy]);
    if(n._pose){
      const {x,y,c,s}=n._pose;
      transform+=' matrix('+[c,s,-s,c,x,y].join(' ')+')';
    }
    if(n.angle){
      const [cx,cy]=n.pivot??anchor(n,lang);
      transform+=(transform?' ':'')+`rotate(${n.angle} ${cx} ${cy})`;
    }
    attr(el._frame??el,'transform',transform||null);
    switch(n.type){
      case 'rect': {
        // Review can distinguish a selected label resizing its own outline
        // from a discontinuity in the position of either mark.
        const label=n._fit?.ids.length===1&&state.get(n._fit.ids[0]);
        el._fitLabel=label?.bind?.text!=null?live.get(label.id):null;
        attrs(el,{x:n.x,y:n.y,width:n.w,height:n.h,rx:n.rx});break;
      }
      case 'circle':attrs(el,{cx:n.x,cy:n.y,r:n.r});break;
      case 'line': attrs(el,{x1:n.x1,y1:n.y1,x2:n.x2,y2:n.y2});break;
      case 'polyline':attr(el,'data-draw',n.draw??1);attr(el,'points',n.points.join(' '));break;
      case 'link':attr(el,'data-draw',n.draw??1);attr(el,'d',n.points?'M '+n.points.map(p=>p.join(' ')).join(' L '):'');break;
      case 'path':attr(el,'d',n.d);break;
      case 'math':drawMath(el,n,lang);break;
      case 'image':attrs(el,{x:n.x,y:n.y,width:n.w,height:n.h,href:deck.images[n.image],role:'img','aria-label':localized(n.alt,lang)});break;
      case 'text':
        if(n.rich){attr(el,'data-inline','');drawInline(el,n,lang)}
        else drawText(el,n,lang);
        break;
    }
  }
  const mapOf=step=>new Map(step.nodes.map(n=>[n.id,n]));
  const live=new Map();
  let last,plan,dissolve,stageClock,bindings,worldGroups,clipLayers,panels,marks;
  // Two flattened drawing layers keep an outgoing camera, clip, internal
  // occlusion and incoming text independent. Sample both endpoints once.
  // Both use the same WebGL device. The animation itself only composites.
  function blendScenes(a,b,A,B,lang,arrival,delayed){
    // Stationary headings survive the transition in stage coordinates.
    // Two moving copies of the same text would shimmer at the midpoint.
    const held=sheet();
    const layer=(pose,marks,side)=>{
      const el=document.createElement('div');
      el.className='dissolve-layer';
      el.dataset.layer=side;
      const show=createRenderer(el,deck,drawSpace,side+'-');
      const still={...pose,nodes:[...marks.values()]};
      show(still,still,1,lang);
      const labels=[];
      for(const mark of el.querySelectorAll('[data-id]')){
        const n=marks.get(mark.dataset.id);
        if(n.type!=='text'&&n.type!=='math')continue;
        const m=(side==='old'?B:A).get(n.id);
        if(m&&n.id.startsWith('@')&&localized(m.value,lang)===localized(n.value,lang)&&
            ['x','y','size','align','opacity','fill','angle','font','weight','tracking','maxWidth','lineHeight'].every(k=>n[k]===m[k])){
          if(side==='new')held.append(mark);
          else mark.remove();
          continue;
        }
        labels.push([mark,n.opacity,n.id==='@caption']);
      }
      return {el,labels};
    };
    const left=layer(a,A,'old'),right=layer(b,B,'new');
    const wordsOnly=[a,b].some(frame=>!frame.nodes.some(n=>
      n.opacity>.1&&!['text','math'].includes(n.type)&&n.draw!==0));
    stage.replaceChildren(left.el,right.el,held);
    return (t,click)=>{
      const u=t*t*(3-2*t);
      // An opaque incoming background attenuates the entire outgoing
      // diagram once. Do not animate two half-transparent backgrounds.
      left.el.dataset.weight=1-u;
      right.el.dataset.weight=right.el.style.opacity=u;
      left.el.style.transform='translateY('+(-.85*u)+'%)';
      right.el.style.transform='translateY('+(1.35*(1-u))+'%)';
      const old=wordsOnly?1:smooth(clamp(1-t/.48)),next=wordsOnly?1:smooth(clamp((t-.46)/.54));
      for(const [el,alpha,caption] of left.labels)
        el.style.opacity=alpha*(caption&&delayed?smooth(clamp(1-click/.2)):old);
      for(const [el,alpha,caption] of right.labels)
        el.style.opacity=alpha*(caption&&delayed?smooth(clamp((click-arrival.captionAt)/(1-arrival.captionAt))):next);
      const visible=t<.5?left.el:right.el;
      const label=[...held.querySelectorAll('[data-id^="@"]'),...visible.querySelectorAll('[data-id^="@"]')].filter(node=>
        +(node.style.opacity||node.getAttribute('opacity'))>.45).map(node=>node.textContent);
      attr(stage,'aria-label',label.join('. ')||localized((t<.5?a:b).title,lang));
    };
  }
  // A new palette changes cached TeX fragments and interpolators. Keep live
  // 3D viewports so an orbit, pointer grab or GPU allocation survives.
  function refreshPalette(){
    stage.style.backgroundColor=deck.theme.bg;
    last=null;
    if(terms)terms=termMotion();
    for(const [id,el] of live){
      // Appearance changes mutate material colors in place.
      if(el.classList.contains('scene3d'))el._raster=null;
      else{(el._frame??el).remove();live.delete(id)}
    }
    arrowIds.clear();defs.replaceChildren();
  }
  function render(from,to,t,lang) {
    t=clamp(t);
    const click=t,origin=from,arrival=to;
    const delayed=from!==to&&t>0&&t<1&&to.captionAt!=null;
    if(from!==to&&to.beats?.length&&t>0&&t<1){
      let start=0;
      for(const beat of to.beats){
        if(t<=beat.at){to=beat;break;}
        from=beat;
        start=beat.at;
      }
      t=clamp((t-start)/((to.at??1)-start));
    }
    // At a boundary the authored frame determines paint order and the exact
    // node set. This keeps a direct jump identical to sequential presentation.
    const a=t===1?to:from,b=t===0?from:to;
    if(!last||last.a!==a||last.b!==b||last.lang!==lang||last.delayed!==delayed||last.arrival!==arrival){
      const A=mapOf(a), B=mapOf(b);
      // A conclusion belongs to the entire click, including all intermediate
      // poses. Fade the prior line immediately and keep the evidence clear.
      if(delayed)for(const [map,step] of [[A,origin],[B,arrival]]){
        const caption=step.nodes.find(n=>n.id==='@caption');
        if(caption)map.set('@caption',caption);else map.delete('@caption');
      }
      // Only fall back to a dissolve when no authored motion can carry
      // the transition. A zero-duration cut never enters this branch.
      stageClock=clocksFor(b.timeline,'@camera');
      let cut=a!==b && !b.timeline && !b.carryParams && !b.nodes.some(n=>n.termFrom||n.enterFrom||n.delay!=null||n.span!=null||
          (A.has(n.id)&&!n.id.startsWith('@')&&n.opacity>0&&A.get(n.id).opacity>0&&
           (n.type!=='text'||n.number!=null||n.bind?.text!=null||A.get(n.id).bind?.text!=null||n.matchWords||localized(A.get(n.id).value,lang)===localized(n.value,lang)))) &&
          !a.nodes.some(n=>n.exitTo);
      if(cut&&a.nodes.every(n=>n.id.startsWith('@'))&&b.nodes.every(n=>n.id.startsWith('@'))){
        const start=A.get('@title'),end=B.get('@title');
        if(start&&end&&!start.runs?.[lang]&&!end.runs?.[lang]&&phrase(start,end,lang))cut=false;
      }
      dissolve=null;bindings=null;
      if(a!==b&&(cut||b.transition==='dissolve')){
        live.clear();base.replaceChildren(defs);plan=null;
        dissolve=blendScenes(a,b,A,B,lang,arrival,delayed);
        last={a,b,lang,delayed,arrival};
        return dissolve(t,click);
      }
      if(a.program!=null||b.program!=null)bindings=bindingPlan(deck.programs,a,b,clocksFor,deck.bindingTables,lang);
      if(a.layout)layout.prepare(A,a.layout,lang);
      if(b.layout)layout.prepare(B,b.layout,lang);
      const ids=paintOrder(A,B);
      const termPlans=a!==b?terms?.plan(A,B,b.timeline,(map,id)=>endpoint(map,id,lang)):null;
      for(const [id,el] of live)if(!A.has(id)&&!B.has(id)){(el._frame??el).remove();live.delete(id)}
      // Preserve paint order across fixed marks and 3D panels. A bound
      // camera moves each consecutive SVG run with one parent transform.
      base.replaceChildren(defs);
      stage.replaceChildren(base);
      worldGroups=a.camera2d?.bind||b.camera2d?.bind?[]:null;
      clipLayers=a.camera2d?.viewport||b.camera2d?.viewport?[]:null;
      let parent=stage,layer=base,group=null;
      plan=ids.map(id=>{
        const src=A.get(id),dst=B.get(id),type=(src||dst).type;
        if(!live.has(id)){
          const el=type==='view3d'?document.createElement('div'):element((src||dst).rich?'g':type==='link'?'path':type==='math'?'svg':type);
          if(type==='view3d')el.className='scene3d';
          // WebKit ignores transforms on a nested SVG viewport. Apply
          // camera and rotation to a group enclosing the typeset ink.
          if(type==='math'){el._frame=element('g');el._frame.append(el)}
          el.dataset.id=id;
          live.set(id,el);
        }
        const el=live.get(id),world=!(dst??src).fixed&&!id.startsWith('@');
        if(clipLayers&&world!==(parent!==stage)){
          parent=stage;layer=group=null;
          if(world){
            parent=document.createElement('div');
            parent.dataset.cameraClip='';
            clipLayers.push(parent);stage.append(parent);
          }
        }
        if(type==='view3d'){
          parent.append(el);layer=group=null;
        }else{
          if(!layer){layer=sheet();parent.append(layer)}
          if(worldGroups&&world){
            if(!group){group=element('g');worldGroups.push(group);layer.append(group)}
          }else group=null;
          (group??layer).append(el._frame??el);
        }
        if(delayed&&id==='@caption'){
          const start=arrival.captionAt;
          return {id,el,global:true,at:t=>{
            if(src&&localized(src.value,lang)===localized(dst.value,lang))return dst;
            if(t<start&&src)return {...src,opacity:1-smooth(clamp(t/Math.min(.2,start)))};
            return {...dst,opacity:smooth(clamp((t-start)/(1-start)))};
          }};
        }
        return {id,el,at:tween(src,dst,A,B,lang,to.ease,clocksFor(b.timeline,id),termPlans?.get(id))};
      });
      panels=plan.filter(item=>item.el.classList.contains('scene3d'));
      marks=panels.length?plan.filter(item=>!item.el.classList.contains('scene3d')):plan;
      last={a,b,lang,delayed,arrival};
    }
    if(dissolve)return dissolve(t,click);
    const phase=curve(t,to.ease);
    bindings?.sample(t,phase);
    const cameraTime=stageClock?.('all',t,phase)??phase;
    const left=a.camera2d?.bind?bindings.camera(a.camera2d,true):a.camera2d;
    const right=b.camera2d?.bind?bindings.camera(b.camera2d,false):b.camera2d;
    const camera=stageCamera(left,right,cameraTime);
    if(worldGroups){
      const [z,x,y]=camera,transform=`translate(${x} ${y}) scale(${z})`;
      for(const group of worldGroups)attr(group,'transform',transform);
    }
    if(clipLayers){
      const full=[0,0,1600,900],end=right?.viewport??full;
      const viewport=(left?.viewport??full).map((v,i)=>mix(v,end[i],cameraTime));
      const [x,y,w,h]=viewport;
      const inset=`inset(${y/9}% ${(1600-x-w)/16}% ${(900-y-h)/9}% ${x/16}%)`;
      for(const layer of clipLayers){layer._viewport=viewport;layer.style.clipPath=inset}
    }
    const moved=!last.camera||camera.some((v,i)=>v!==last.camera[i]);
    last.camera=camera;
    const raw=new Map();
    for(const item of plan){
      const n=item.at(item.global?click:t,phase);
      raw.set(item.id,n.type==='polyline'&&n.draw<1?
        {...n,opacity:n.draw>0?n.opacity:0,points:tracing(n.points,n.draw)}:n);
    }
    if(a.layout||b.layout)layout.refit(raw,lang);
    // Reproject from the live 3D camera on drag, including link endpoints.
    // Blend the correction, so binding and release are continuous and reversible.
    function overlays(){
      const state=new Map();
      // Resolve live endpoints before their paths and followers, regardless
      // of layer order. Opposite dependency orders may meet during a handoff.
      function resolve(id){
        if(state.has(id))return state.get(id);
        let n=raw.get(id);
        if(!n||!(n.readout||n.type==='link'||n._bindings||n.pin||n.follow))return n;
        // Store the uncorrected mark as the recursion guard for handoffs.
        state.set(id,n);
        if(n.readout){
          const {view,property,points}=n.readout,panel=raw.get(view);
          let value=panel?.camera[property];
          if(panel&&property==='heightPercent'){
            const [a,b]=points.map(p=>projectPoint(panel,p,live.get(view)?._orbit));
            if(a&&b)value=100*Math.abs(a[1]-b[1])/panel.h;
          }
          n=Number.isFinite(value)?setNumber({...n},value,lang):{...n,opacity:0};
        }
        if(n.type==='link'){
          const points=routePoints(n,resolve,lang);
          const q={...n,points,opacity:!points||n.draw===0?0:n.opacity};
          state.set(id,q);return q;
        }
        if(!(n._bindings||n.pin||n.follow)){state.set(id,n);return n}
        const q={...n};
        let unavailable=0;
        const bindings=n._bindings??[[n,1]];
        for(const [pose,w] of bindings){
          const {pin,follow,offset=[0,0]}=pose;
          if(w<=0||(!pin&&!follow))continue;
          let point;
          if(pin?.math){
            const parent=resolve(pin.math);
            const other=bindings.find(([mark])=>mark!==pose&&mark.pin?.math)?.[0].pin;
            const peer=other&&other.math!==pin.math?resolve(other.math):null;
            if(parent?.opacity>0||peer?.opacity>0)point=termPoint(parent,pin.term,lang,other?.term,peer,pose===bindings[1]?.[0]);
          }else if(pin){
            const panel=raw.get(pin.view);
            const subject=pointObject(pin.point);
            const present=!subject||panel?.objects.some(o=>o.id===subject&&(o.glyph?o.size>0:o.scale.some(s=>s>0)));
            if(panel?.opacity>0&&present)point=projectPoint(panel,pin.point,live.get(pin.view)?._orbit,deck.meshes,drawSpace.buffers);
          }else {
            const trace=resolve(follow);
            point=tip(trace);
          }
          if(!point){unavailable+=w;continue;}
          q.x+=w*(point[0]+offset[0]-pose.x);
          q.y+=w*(point[1]+offset[1]-pose.y);
        }
        q.opacity*=Math.max(0,1-unavailable);
        state.set(id,q);return q;
      }
      for(const item of marks){
        const n=resolve(item.id);
        if(item.previous===n&&(!moved||n.fixed||n.id.startsWith('@')))continue;
        paint(item.el,n,raw,lang,camera);
        item.previous=n;
      }
    }
    for(const {id,el} of panels){
      // A redraw at the same playhead (theme, language, resize) is not a camera move.
      if(el._arrival!==arrival||el._click!==click)el._orbit=[0,0];
      el._arrival=arrival;el._click=click;
      paint(el,raw.get(id),raw,lang,camera,overlays);
    }
    overlays();
    const spoken=['@title','@subtitle','@caption'].map(key=>raw.get(key)).filter(n=>n?.opacity>.45).map(n=>n.value);
    const description=to.bare?[to.title,to.subtitle,delayed&&click<arrival.captionAt?'':to.caption]:spoken;
    attr(stage,'aria-label',description.map(v=>localized(v,lang)).filter(Boolean).join('. '));
  }
  // Opt-in inspection uses rendered ink bounds in stage units. No layout
  // reads are made by this API until a caller asks for the visible terms.
  render.inspectTerms=()=>{
    const bounds=stage.getBoundingClientRect();
    if(!bounds.width||!bounds.height)return [];
    const zx=1600/bounds.width,zy=900/bounds.height;
    const result=[];
    for(const mark of stage.querySelectorAll('[data-term-id]')){
      const formula=mark.closest('svg[data-id]');
      if(!formula)continue;
      const opacity=Number(formula.getAttribute('opacity')??1)*Number(mark.getAttribute('opacity')??1)*
        Number(mark.closest('.dissolve-layer')?.dataset.weight??1);
      if(!opacity)continue;
      const r=visibleBox(mark,mark.getBoundingClientRect());
      if(!r)continue;
      result.push({math:formula.dataset.id,id:mark.dataset.termId,
        from:mark.dataset.termFrom??null,to:mark.dataset.termTo??null,opacity,
        fromMath:mark.dataset.termFromMath??null,copy:mark.dataset.termCopy==='true',
        x:(r.x+r.width/2-bounds.x)*zx,y:(r.y+r.height/2-bounds.y)*zy,
        width:r.width*zx,height:r.height*zy});
    }
    return result;
  };
  render.inspectValues=()=>bindings?.snapshot()??Object.freeze({});
  render.refreshPalette=refreshPalette;
  return render;
}
