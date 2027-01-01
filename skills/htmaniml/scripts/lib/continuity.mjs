// A structural preflight, not a verdict on what two marks mean to an audience.
export function subject(n){
  if(!n||n.id.startsWith('@')||n.fixed||n.opacity<=.05||n.draw===0)return false;
  switch(n.type){
    case 'text':return n.number!=null||n.matchWords===true;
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
export function audit(scenes){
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
      boundaries.push({...(step.score?{score:step.score}:{}),...(methods.length?{methods}:{}),scene:i+1,step:j+1,sceneChange:j===0,duration:step.duration,kind,reason:step.transitionReason??step.cutReason,segments});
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
  for(const b of warnings){
    const detail=b.kind==='cut'?'0 ms cut without cutReason':'no shared drawing at '+b.segments.filter(s=>!s.shared.length).map(s=>s.start+'–'+s.end).join(', ');
    console.warn(`  scene ${b.scene} step ${b.step}: ${detail}`);
  }
  if(strict&&warnings.length)throw Error(`${warnings.length} continuity warning(s)`);
}
