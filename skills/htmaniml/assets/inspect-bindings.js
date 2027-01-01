// Loaded only for decks with binding programs. Walk dependencies once per
// selection or beat. While scrubbing, only the live readings change.
function inspectBindings(dock,ticks,api,tr){
  const row=document.createElement('div'),select=document.createElement('select');
  const reading=document.createElement('span');
  row.className='score-inputs';
  row.hidden=true;
  row.append(select,reading);
  dock.insertBefore(row,ticks);
  let pose,show;
  const format=v=>Array.isArray(v)?(Array.isArray(v[0])?v.length+tr(' points','개 점'):'['+v.map(format).join(', ')+']'):
    typeof v==='string'?v:Number.isFinite(v)?String(+v.toPrecision(6)):'—';
  return (step,t,changed)=>{
    const current=step.beats?.find(p=>p.at>=t)??step;
    if(changed||pose!==current){
      pose=current;
      const program=api.programs[pose.program];
      const nodes=new Map(pose.nodes.map(n=>[n.id,n]));
      const options=pose.nodes.filter(n=>n.bind||n.follow||n.pin||n.readout||n.type==='link'||
        (n.type==='view3d'&&(n.camera?.bind||n.objects.some(o=>o.bind))));
      if(pose.camera2d?.bind){
        const camera={id:'@camera',bind:pose.camera2d.bind};
        nodes.set(camera.id,camera);
        options.push(camera);
      }
      row.hidden=!program||!options.length;
      show=null;
      if(row.hidden){
        for(const el of dock.querySelectorAll('.score-related'))el.classList.remove('score-related');
        return;
      }
      const chosen=select.value;
      select.setAttribute('aria-label',tr('Inspect inputs for','입력값을 확인할 대상'));
      select.replaceChildren(...options.map(n=>new Option(n.id,n.id)));
      if(options.some(n=>n.id===chosen))select.value=chosen;
      select.onchange=()=>{
        const slots=new Set(),targets=new Set();
        function visit(slot){
          if(slots.has(slot))return;
          slots.add(slot);
          const op=program.ops[slot];
          if(Array.isArray(op)&&op[0]!=='input')op.slice(1).filter(Number.isInteger).forEach(visit);
        }
        function trace(id){
          const n=nodes.get(id);
          if(!n||targets.has(id))return;
          targets.add(id);
          Object.values(n.bind??{}).forEach(visit);
          if(n.type==='view3d'){
            Object.values(n.camera?.bind??{}).forEach(visit);
            for(const o of n.objects)if(o.bind)Object.values(o.bind).forEach(visit);
          }
          [n.source,n.target,n.follow,n.pin?.view,n.pin?.math,n.readout?.view].forEach(trace);
        }
        trace(select.value);
        if(!nodes.get(select.value)?.fixed){
          if(nodes.has('@camera'))trace('@camera');
          else targets.add('@camera');
        }
        const names=Object.keys(program.names).filter(k=>slots.has(program.names[k]));
        for(const k of names)if(Object.hasOwn(pose.params,k))targets.add('@param.'+k);
        const tracks=(pose.timeline?.tracks??[]).filter(r=>targets.has(r.id));
        const offset=step.duration*(pose.at??1)-(pose.timeline?.duration??0);
        const times=tracks.map(r=>r.id+' '+Math.round(offset+r.keys[0][0])+'–'+Math.round(offset+r.keys.at(-1)[0])+' ms');
        for(const el of dock.querySelectorAll('[data-target]'))el.classList.toggle('score-related',targets.has(el.dataset.target));
        show=()=>{
          const values=api.values();
          const parts=names.map(k=>k+' = '+format(values[k]));
          reading.textContent=parts.concat(times.length?times:[pose.ease]).join(' · ');
        };
        show();
      };
      select.onchange();
    }else show?.();
  };
}
