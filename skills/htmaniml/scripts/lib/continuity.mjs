// A structural preflight, not a verdict on what two marks mean to an audience.
export function subject(n){
  if(!n||n.id.startsWith('@')||n.fixed||n.opacity<=.05||n.draw===0)return false;
  switch(n.type){
    case 'text':return n.number!=null||n.bind?.text!=null||n.matchWords===true;
    case 'circle':return n.r>=6;
    case 'line':return Math.hypot(n.x2-n.x1,n.y2-n.y1)>=45&&n.strokeWidth>=2;
    case 'rect':return n.w*n.h>=500&&n.w*n.h<1300000;
    case 'polyline':return n.points.some(([x,y])=>Math.hypot(x-n.points[0][0],y-n.points[0][1])>40);
    case 'math':return n.size>=22;
    case 'view3d':return n.objects.length>0;
    default:return true;
  }
}
export function sharedSubjects(a,b){
  const left=new Map(a.nodes.filter(subject).map(n=>[n.id,n]));
  const right=new Map(b.nodes.filter(subject).map(n=>[n.id,n]));
  const ids=[];
  for(const n of right.values()){
    const prev=left.get(n.id);
    if(prev){
      if(n.type==='view3d'){
        const objects=new Map(prev.objects.map(o=>[o.id,o]));
        for(const o of n.objects)if(objects.has(o.id)&&(objects.get(o.id).mesh===o.mesh||o.morph))
          ids.push(n.id+'/'+o.id);
      }else if(n.type!=='math'||n.morph!==false||JSON.stringify(n.value)===JSON.stringify(prev.value))ids.push(n.id);
    }else if(left.has(n.enterFrom))ids.push(n.enterFrom+' → '+n.id);
    else if(n.termFrom)for(const [dest,refs] of Object.entries(n.termFrom))
      for(const ref of [refs].flat())if(left.has(ref.math))
        ids.push(ref.math+'/'+ref.term+' → '+n.id+'/'+dest);
  }
  for(const n of left.values())if(!right.has(n.id)&&right.has(n.exitTo))ids.push(n.id+' → '+n.exitTo);
  return ids;
}
// A shared ID can hide a chord across a curve. Trace the fields that actually
// depend on a changed local input, ignoring unused parameters and constants.
function endpointInterpolation(a,b,programs){
  const left=programs?.[a.program],right=programs?.[b.program];
  if(!left||!right)return [];
  const changed=new Set(Object.keys(a.params).filter(k=>Object.hasOwn(b.params,k)&&
    a.params[k]!==b.params[k]&&!b.carryParams?.includes(k)));
  if(!changed.size)return [];
  function inputs(program,bind){
    const pending=Object.values(bind),seen=new Set(),names=new Set();
    while(pending.length){
      const slot=pending.pop();
      if(seen.has(slot))continue;
      seen.add(slot);
      const op=program.ops[slot];
      if(!Array.isArray(op))continue;
      if(op[0]==='input'){
        if(changed.has(op[1]))names.add(op[1]);
      }else for(let i=1;i<op.length;i++)if(Number.isInteger(op[i]))pending.push(op[i]);
    }
    return names;
  }
  // Keep object identity local to its view, including two panels with
  // identically named geometry. The human-readable path is display only.
  function* targets(pose){
    if(pose.camera2d?.bind)yield ['@camera','@camera',pose.camera2d.bind];
    for(const n of pose.nodes){
      if(n.bind)yield [JSON.stringify([n.id]),n.id,n.bind];
      if(n.type!=='view3d')continue;
      if(n.camera?.bind)yield [JSON.stringify([n.id,null]),n.id+'/@camera',n.camera.bind];
      for(const o of n.objects)if(o.bind)yield [JSON.stringify([n.id,o.id]),n.id+'/'+o.id,o.bind];
    }
  }
  const before=new Map([...targets(a)].map(([key,,bind])=>[key,bind]));
  const notes=[];
  for(const [key,id,bind] of targets(b)){
    const old=before.get(key);
    if(!old)continue;
    const prev=inputs(left,old);
    const params=[...inputs(right,bind)].filter(name=>prev.has(name)).sort();
    if(params.length)notes.push({id,params});
  }
  return notes;
}
export function audit(scenes,programs){
  const boundaries=[];
  let prev;
  for(const [i,scene] of scenes.entries())for(const [j,step] of scene.steps.entries()){
    if(prev){
      const poses=[prev,...(step.beats??[]),step];
      const segments=step.duration?poses.slice(1).map((p,k)=>({
        start:k?poses[k].at:0,end:p.at??1,shared:sharedSubjects(poses[k],p)
      })):[];
      const kind=step.transition??(!step.duration?'cut':segments.every(s=>s.shared.length)?'linked':'unlinked');
      const methods=poses.slice(1).flatMap(p=>p.nodes.flatMap(n=>(n.objects??[])
        .filter(o=>o.correspondence).map(o=>({view:n.id,id:o.id,method:o.correspondence.method,resolution:o.correspondence.resolution}))));
      const boundary={...(step.score?{score:step.score}:{}),...(methods.length?{methods}:{}),scene:i+1,step:j+1,sceneChange:j===0,duration:step.duration,kind,reason:step.transitionReason??step.cutReason,segments};
      if(j===0&&step.duration&&!step.transition){
        const notes=endpointInterpolation(prev,poses[1],programs);
        if(notes.length)boundary.endpointInterpolation=notes;
      }
      boundaries.push(boundary);
    }
    prev=step;
  }
  return boundaries;
}
export function printAudit(boundaries,strict){
  const changes=boundaries.filter(b=>b.sceneChange);
  const warnings=boundaries.filter(b=>!b.reason&&(b.kind==='cut'||b.sceneChange&&b.kind==='unlinked'));
  console.log(`Scene changes: ${changes.filter(b=>b.kind==='linked').length}/${changes.length} linked, ${changes.filter(b=>b.kind==='dissolve').length} dissolves, ${changes.filter(b=>b.kind==='cut'&&b.reason).length} intentional cuts`);
  for(const b of boundaries)for(const m of b.methods??[])
    console.log(`  scene ${b.scene} step ${b.step} · ${m.view}/${m.id} · ${m.method} (${m.resolution})`);
  for(const b of changes)if(b.endpointInterpolation){
    const notes=b.endpointInterpolation;
    const detail=notes.slice(0,5).map(n=>n.id+' ('+n.params.join(', ')+')').join(', ');
    const more=notes.length>5?' and '+(notes.length-5)+' more':'';
    console.warn(`  scene ${b.scene} step ${b.step} · blending endpoint results for ${detail}${more}. If the inputs have the same meaning and units, use carryParams to move them together.`);
  }
  for(const b of warnings){
    const detail=b.kind==='cut'?'0 ms cut without cutReason':'no shared drawing at '+b.segments.filter(s=>!s.shared.length).map(s=>s.start+'–'+s.end).join(', ');
    console.warn(`  scene ${b.scene} step ${b.step}: ${detail}`);
  }
  if(strict&&warnings.length)throw Error(`${warnings.length} continuity warning(s)`);
}
