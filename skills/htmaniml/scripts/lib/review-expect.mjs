// Expectations describe something a viewer should be able to observe.
// Only trusted author modules can supply an equals(t) sampler. Expand samples
// here so the reviewer, the player and --expect only see inert JSON.
export function compileExpectations(spec,step,{where,languages,initial,sidecar=false}){
  const fail=msg=>{throw Error(where+' / expect: '+msg)};
  if(!Array.isArray(spec)||!spec.length)fail('provide an array of checks');
  const marks=[...(step.beats??[]),step].flatMap(p=>p.nodes);
  const nodes=new Map(marks.map(n=>[n.id,n]));
  const fields=['target','anchor','term','object'];
  const point=ref=>{
    if(!ref||typeof ref!=='object'||Array.isArray(ref))fail('distanceTo needs a target ID or point reference');
    const {target,anchor='center',term,object}=ref;
    const node=nodes.get(target);
    if(!node)fail('unknown target '+target);
    const end=anchor==='start'||anchor==='end';
    if(end ? !['line','polyline','path','link'].includes(node.type) : !['center','left','right','top','bottom'].includes(anchor))
      fail('invalid anchor '+anchor+' on '+target);
    if(term!==undefined&&!(node.type==='math'&&marks.some(n=>n.id===target&&n.terms?.includes(term))))
      fail('unknown term '+term+' on '+target);
    if(object!==undefined&&!(node.type==='view3d'&&anchor==='center'&&marks.some(n=>n.id===target&&
      n.objects.some(o=>o.id===object&&o.batch==null))))fail('expected a known 3D object and center anchor on '+target);
  };
  const allowed=new Set([...fields,'distanceTo','at','equals','contains','tolerance','minHeight','visible','after','afterDraw']);
  const text=x=>typeof x==='string'&&x.trim().length>0;
  const localized=x=>text(x)||x&&typeof x==='object'&&!Array.isArray(x)&&languages.every(lang=>text(x[lang]));
  return spec.flatMap((rule,i)=>{
    if(!rule||typeof rule!=='object'||Array.isArray(rule))fail('check '+(i+1)+' must be an object');
    for(const k of Object.keys(rule))if(!allowed.has(k))fail('unknown field '+k);
    const {target,at=1,afterDraw,after=afterDraw,visible=true,contains,minHeight,tolerance,distanceTo}=rule;
    const times=Array.isArray(at)?[...at]:[at];
    if(!times.length||times.some(t=>!Number.isFinite(t)||t<0||t>1))fail('at needs fractions in [0,1]');
    if((times.some(t=>t!==1)||after!==undefined)&&(initial||!step.duration))fail('timed checks require an animated arrival');
    point(rule);
    if(distanceTo!==undefined){
      const other=typeof distanceTo==='string'?{target:distanceTo}:distanceTo;
      point(other);
      for(const k of Object.keys(other))if(!fields.includes(k))fail('unknown field distanceTo.'+k);
    }
    if(typeof visible!=='boolean')fail('visible must be boolean');
    if(!visible&&[after,rule.equals,contains,minHeight,distanceTo].some(x=>x!==undefined))fail('use a separate check for hidden content');
    if(afterDraw!==undefined){
      if(rule.after!==undefined)fail('use either after or afterDraw');
      if(!['polyline','link'].includes(nodes.get(afterDraw)?.type))fail('afterDraw needs a polyline or link');
    }
    if(after!==undefined&&(!nodes.has(after)||after===target))fail('after needs a different, known target');
    if(minHeight!==undefined&&(!Number.isFinite(minHeight)||minHeight<=0))fail('minHeight must be positive CSS pixels');
    if(rule.equals!==undefined&&contains!==undefined)fail('use either equals or contains');
    if(contains!==undefined&&!localized(contains))fail('contains needs text or translations');
    const sample=typeof rule.equals==='function';
    if(sample&&sidecar)fail('use only JSON values in --expect');
    return times.map(at=>{
      let equals=rule.equals;
      if(sample){
        try{equals=rule.equals(at)}
        catch(err){fail(target+' at '+at+': '+err.message)}
      }
      const geometry=distanceTo!==undefined||Array.isArray(equals)||fields.slice(1).some(k=>rule[k]!==undefined);
      if(distanceTo!==undefined){
        if(!Number.isFinite(equals)||equals<0)fail('distance needs a finite nonnegative equals');
      }else if(geometry){
        if(!Array.isArray(equals)||equals.length!==2||![...equals].every(Number.isFinite))fail('position needs finite [x,y] coordinates');
      }else{
        if((sample||equals!==undefined)&&!Number.isFinite(equals)&&!localized(equals))fail('equals needs a finite number, text or translations');
        if((equals!==undefined||contains!==undefined)&&!['text','math'].includes(nodes.get(target).type))
          fail('value checks require text or math');
      }
      if(tolerance!==undefined&&(!Number.isFinite(tolerance)||tolerance<0||!geometry&&!Number.isFinite(equals)))
        fail('tolerance needs a numeric measurement and a nonnegative bound');
      return {...rule,at,...(sample?{equals}:{})};
    });
  });
}

// A sidecar adds checks to an existing export. Scene/step numbers match the URL.
export function addExpectations(deck,manifest){
  if(!Array.isArray(manifest)||!manifest.length)throw Error('--expect needs a nonempty JSON array');
  for(const item of manifest){
    const {scene,step,...rule}=item??{};
    const where='--expect scene '+scene+' step '+step;
    if(!Number.isInteger(scene)||!Number.isInteger(step)||!deck.scenes[scene-1]?.steps[step-1])
      throw Error(where+': use one-based scene and step numbers');
    const click=deck.scenes[scene-1].steps[step-1];
    const extra=compileExpectations([rule],click,{where,sidecar:true,languages:deck.languages,initial:scene===1&&step===1});
    click.expect=[...(click.expect??[]),...extra];
  }
}

// Runs inside Playwright. Read the rendered element, including a live numberText
// value. The TeX accessibility label is a useful value only on a settled formula.
export function observeExpectations({i,j,expect,times}){
  const api=window.motionDeck,root=document.getElementById('stage');
  api.go(i,j);
  const area=root.getBoundingClientRect();
  const clip=root._visibleBox??((el,box)=>box);
  const alpha=n=>+(n.style.opacity||n.getAttribute('opacity')||'1')*
    +(n.closest('.dissolve-layer')?.dataset.weight??1);
  const find=id=>[...root.querySelectorAll('[data-id]')].filter(e=>e.dataset.id===id).sort((a,b)=>alpha(b)-alpha(a))[0];
  const read=(id,el=find(id))=>{
    if(!el||alpha(el)<.5)return {visible:false};
    const r=clip(el,el.getBoundingClientRect()), math=el.hasAttribute('data-formula');
    if(!r)return {visible:false};
    const changing=math&&el.getAttribute('data-formula')==='transition';
    const painted=(!changing&&!el._words)||[...el.children].some(n=>alpha(n)>=.45&&clip(n,n.getBoundingClientRect()));
    const visible=painted&&r.right>area.left&&r.left<area.right&&r.top<area.bottom&&r.bottom>area.top&&
      (r.width>0||r.height>0)&&(!math||!!el.querySelector('path,rect,text,line,polygon,polyline,circle,ellipse'));
    const value=math?el.getAttribute('aria-label'):el.localName==='text'&&!el._words?
      [...el.children].map(e=>e.textContent).join('\n'):el.textContent;
    return {visible,height:r.height,value,changing};
  };
  // Use the rendered path, after draw/follow, transforms and camera motion.
  // Convert CSS pixels back to stage units even on narrow portrait screens.
  const stage=(x,y)=>[(x-area.x)*1600/area.width,(y-area.y)*900/area.height];
  const point=ref=>{
    const {target,anchor='center',term,object}=typeof ref==='string'?{target:ref}:ref;
    let el=find(target);
    if(!read(target,el).visible)return null;
    // Clipping changes visibility, never the geometric center or path tip.
    const measured=(x,y)=>clip(el,new DOMRect(x,y,0,0))?stage(x,y):null;
    if(object!==undefined){
      const p=el._project?.(object);
      return p?measured(area.x+p[0]*area.width/1600,area.y+p[1]*area.height/900):null;
    }
    if(term!==undefined){
      const matches=[...el.querySelectorAll('[data-term-id]')].filter(n=>
        n.dataset.termId===term&&alpha(el)*Number(n.getAttribute('opacity')??1)>=.5);
      if(matches.length!==1)return null;
      el=matches[0];
    }
    if(anchor==='start'||anchor==='end'){
      const p=el.getPointAtLength(anchor==='start'?0:el.getTotalLength()).matrixTransform(el.getScreenCTM());
      return measured(p.x,p.y);
    }
    const box=el.getBoundingClientRect();
    if((!box.width&&!box.height)||box.right<=area.left||box.left>=area.right||box.bottom<=area.top||box.top>=area.bottom)return null;
    return measured(anchor==='left'?box.left:anchor==='right'?box.right:box.x+box.width/2,
      anchor==='top'?box.top:anchor==='bottom'?box.bottom:box.y+box.height/2);
  };
  const localized=x=>typeof x==='object'&&x?x[api.lang]:x;
  const paths=new Set(expect.flatMap(r=>r.afterDraw?[r.afterDraw]:[])),drawn=new Map();
  const ordered=new Set(expect.flatMap(r=>r.after?[r.after,r.target]:r.afterDraw?[r.target]:[]));
  const final=new Map([...ordered].map(id=>[id,read(id)])),onset=new Map();
  if(ordered.size){
    // Include authored boundaries even when they fall between uniform probes.
    for(const t of times){
      api.seek(t);
      for(const id of ordered){
        if(onset.has(id))continue;
        const obs=read(id);
        if(obs.visible&&!obs.changing&&obs.value===final.get(id).value)onset.set(id,t);
      }
      for(const id of paths){
        if(drawn.has(id))continue;
        const path=find(id);
        if(+path?.dataset.draw>=1&&read(id,path).visible&&path.getTotalLength()>0)drawn.set(id,t);
      }
      if(onset.size===ordered.size&&drawn.size===paths.size)break;
    }
  }
  return expect.map(rule=>{
    const geometry=Array.isArray(rule.equals)||rule.distanceTo!==undefined;
    const {at=1,target,after=rule.afterDraw,minHeight,visible=true,tolerance=geometry ? .5 : 0}=rule;
    if(api.progress!==at)api.seek(at);
    let measurement;
    const actual=read(target),reasons=[];
    const eq=geometry?rule.equals:localized(rule.equals),has=localized(rule.contains);
    if(geometry){
      const a=point(rule),b=rule.distanceTo!==undefined?point(rule.distanceTo):eq;
      const distance=a&&b?Math.hypot(a[0]-b[0],a[1]-b[1]):null;
      const value=Array.isArray(eq)?a:distance;
      const error=distance==null?null:Array.isArray(eq)?distance:Math.abs(distance-eq);
      measurement={actual:value,expected:eq,unit:'stage units',error,tolerance,
        ...(!Array.isArray(eq)?{points:[a,b]}:{})};
      if(!Number.isFinite(error))reasons.push('cannot measure '+JSON.stringify(a?rule.distanceTo:target)+' (hidden, missing or ambiguous)');
      else if(error>tolerance+1e-7)
        reasons.push('expected '+JSON.stringify(eq)+' ± '+tolerance+', got '+JSON.stringify(value)+' (error '+error.toFixed(4)+' stage units)');
    }
    if(actual.visible!==visible)reasons.push(visible?'not visible':'visible too soon');
    if(actual.visible&&minHeight!=null&&actual.height+.001<minHeight)
      reasons.push('height '+actual.height.toFixed(2)+' px < '+minHeight+' px');
    if(actual.visible&&visible&&!geometry){
      if((eq!==undefined||has!==undefined)&&actual.changing)reasons.push('formula is still changing');
      else if(typeof eq==='number'){
        // A number surrounded by a unit is fine. Refuse to select an arbitrary
        // number out of a derivation with multiple terms.
        const values=actual.value.replaceAll('−','-').match(/[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g)??[];
        const value=values.length===1?Number(values[0]):null;
        const error=Number.isFinite(value)?Math.abs(value-eq):null;
        measurement={actual:value,expected:eq,error,tolerance,unit:'displayed value'};
        if(error==null||error>tolerance+Number.EPSILON*Math.abs(eq))
          reasons.push('expected '+eq+' ± '+tolerance+', got '+JSON.stringify(actual.value));
      }else if(eq!==undefined&&actual.value!==eq)reasons.push('expected '+JSON.stringify(eq)+', got '+JSON.stringify(actual.value));
      else if(has!==undefined&&!actual.value.includes(has))reasons.push('missing '+JSON.stringify(has)+' in '+JSON.stringify(actual.value));
    }
    let order;
    if(after){
      order={after,evidenceAt:(rule.afterDraw?drawn:onset).get(after)??null,targetAt:onset.get(target)??null};
      order.passed=order.evidenceAt!=null&&order.targetAt!=null&&order.evidenceAt<order.targetAt;
      if(!order.passed)
        reasons.push('expected '+after+' before '+target+' (observed '+order.evidenceAt+' → '+order.targetAt+')');
    }
    return {rule,actual,...(measurement?{measurement}:{}),...(order?{order}:{}),reasons};
  });
}
