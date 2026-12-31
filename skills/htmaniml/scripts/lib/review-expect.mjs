// Expectations describe something a viewer should be able to observe.
// Keep this JSON-only. The reviewer must never evaluate code from a manifest.
export function compileExpectations(spec,step,{where,languages,initial}){
  const fail=msg=>{throw Error(where+' / expect: '+msg)};
  if(!Array.isArray(spec)||!spec.length)fail('provide an array of checks');
  const nodes=new Map([...(step.beats??[]),step].flatMap(p=>p.nodes.map(n=>[n.id,n])));
  const allowed=new Set(['target','at','equals','contains','tolerance','minHeight','visible','after']);
  const text=x=>typeof x==='string'&&x.trim().length>0;
  const localized=x=>text(x)||x&&typeof x==='object'&&!Array.isArray(x)&&languages.every(lang=>text(x[lang]));
  return spec.map((rule,i)=>{
    if(!rule||typeof rule!=='object'||Array.isArray(rule))fail('check '+(i+1)+' must be an object');
    for(const k of Object.keys(rule))if(!allowed.has(k))fail('unknown field '+k);
    const {target,at=1,after,visible=true,equals,contains,minHeight,tolerance}=rule;
    if(!nodes.has(target))fail('unknown target '+target);
    if(!Number.isFinite(at)||at<0||at>1)fail('at must be a fraction in [0,1]');
    if((at!==1||after!==undefined)&&(initial||!step.duration))fail('timed checks require an animated arrival');
    if(typeof visible!=='boolean')fail('visible must be boolean');
    if(!visible&&[after,equals,contains,minHeight].some(x=>x!==undefined))fail('use a separate check for hidden content');
    if(after!==undefined&&(!nodes.has(after)||after===target))fail('after needs a different, known target');
    if(minHeight!==undefined&&(!Number.isFinite(minHeight)||minHeight<=0))fail('minHeight must be positive CSS pixels');
    if(equals!==undefined&&contains!==undefined)fail('use either equals or contains');
    if(equals!==undefined&&!Number.isFinite(equals)&&!localized(equals))fail('equals needs a finite number, text or translations');
    if(contains!==undefined&&!localized(contains))fail('contains needs text or translations');
    if(tolerance!==undefined&&(!Number.isFinite(tolerance)||tolerance<0||!Number.isFinite(equals)))fail('tolerance needs numeric equals and a nonnegative bound');
    if((equals!==undefined||contains!==undefined)&&!['text','math'].includes(nodes.get(target).type))
      fail('value checks require text or math');
    return {...rule,at};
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
    const extra=compileExpectations([rule],click,{where,languages:deck.languages,initial:scene===1&&step===1});
    click.expect=[...(click.expect??[]),...extra];
  }
}

// Runs inside Playwright. Read the rendered element, including a live numberText
// value. The TeX accessibility label is a useful value only on a settled formula.
export function observeExpectations({i,j,expect,times}){
  const api=window.motionDeck,root=document.getElementById('stage');
  api.go(i,j);
  const area=root.getBoundingClientRect();
  const alpha=n=>+(n.style.opacity||n.getAttribute('opacity')||'1')*
    +(n.closest('.dissolve-layer')?.dataset.weight??1);
  const read=id=>{
    const el=[...root.querySelectorAll('[data-id]')].filter(e=>e.dataset.id===id).sort((a,b)=>alpha(b)-alpha(a))[0];
    if(!el||alpha(el)<.5)return {visible:false};
    const r=el.getBoundingClientRect(), math=el.hasAttribute('data-formula');
    const changing=math&&el.getAttribute('data-formula')==='transition';
    const painted=(!changing&&!el._words)||[...el.children].some(n=>alpha(n)>=.45);
    const visible=painted&&r.right>area.left&&r.left<area.right&&r.top<area.bottom&&r.bottom>area.top&&
      (r.width>0||r.height>0)&&(!math||!!el.querySelector('path,rect,text,line,polygon,polyline,circle,ellipse'));
    const value=math?el.getAttribute('aria-label'):el.localName==='text'&&!el._words?
      [...el.children].map(e=>e.textContent).join('\n'):el.textContent;
    return {visible,height:r.height,value,changing};
  };
  const localized=x=>typeof x==='object'&&x?x[api.lang]:x;
  const ordered=new Set(expect.flatMap(r=>r.after?[r.after,r.target]:[]));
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
      if(onset.size===ordered.size)break;
    }
  }
  return expect.map(rule=>{
    const {at=1,target,after,minHeight,visible=true,tolerance=0}=rule;
    api.seek(at);
    const actual=read(target),reasons=[];
    const eq=localized(rule.equals),has=localized(rule.contains);
    if(actual.visible!==visible)reasons.push(visible?'not visible':'visible too soon');
    if(actual.visible&&visible){
      if(minHeight!=null&&actual.height+.001<minHeight)reasons.push('height '+actual.height.toFixed(2)+' px < '+minHeight+' px');
      if((eq!==undefined||has!==undefined)&&actual.changing)reasons.push('formula is still changing');
      else if(typeof eq==='number'){
        // A number surrounded by a unit is fine. Refuse to select an arbitrary
        // number out of a derivation with multiple terms.
        const values=actual.value.replaceAll('−','-').match(/[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g)??[];
        if(values.length!==1||Math.abs(Number(values[0])-eq)>tolerance+Number.EPSILON*Math.abs(eq))
          reasons.push('expected '+eq+' ± '+tolerance+', got '+JSON.stringify(actual.value));
      }else if(eq!==undefined&&actual.value!==eq)reasons.push('expected '+JSON.stringify(eq)+', got '+JSON.stringify(actual.value));
      else if(has!==undefined&&!actual.value.includes(has))reasons.push('missing '+JSON.stringify(has)+' in '+JSON.stringify(actual.value));
    }
    let order;
    if(after){
      order={after,evidenceAt:onset.get(after)??null,targetAt:onset.get(target)??null};
      order.passed=order.evidenceAt!=null&&order.targetAt!=null&&order.evidenceAt<order.targetAt;
      if(!order.passed)
        reasons.push('expected '+after+' before '+target+' (observed '+order.evidenceAt+' → '+order.targetAt+')');
    }
    return {rule,actual,...(order?{order}:{}),reasons};
  });
}
