import {inGroup} from './layout.mjs';
// An arriving pose owns one clock. Convert names and offsets to local
// milliseconds once, and resolve selections before packaging the deck.
export function compileTimeline(spec,a,b,duration,where){
  if(!spec)return;
  const fail=msg=>{throw Error(where+' / timeline: '+msg)};
  if(!a||!(duration>0))fail('a timeline needs a preceding pose and positive time');
  if(!Array.isArray(spec.tracks)||!spec.tracks.length)fail('provide tracks');
  const named=spec.cues??{}, resolved=new Map([['start',0],['end',duration]]),visiting=new Set();
  const eps=1e-6;
  const time=value=>{
    if(Number.isFinite(value))return value;
    if(typeof value!=='string')fail('expected milliseconds or a cue');
    const m=/^([A-Za-z_][\w.]*)([+-]\d+(?:\.\d+)?)?$/.exec(value);
    if(!m)fail('invalid time '+value);
    const [,name,offset]=m;
    if(!resolved.has(name)){
      if(!Object.hasOwn(named,name))fail('unknown cue '+name);
      if(visiting.has(name))fail('cyclic cue '+name);
      visiting.add(name);
      const v=time(named[name]);
      visiting.delete(name);
      if(v<0||v>duration+eps)fail('cue outside segment '+name);
      resolved.set(name,v);
    }
    return resolved.get(name)+Number(offset??0);
  };
  for(const name of Object.keys(named)){
    if(!/^[A-Za-z_][\w.]*$/.test(name)||name==='start'||name==='end')fail('invalid cue name '+name);
    time(name);
  }
  const cues=Object.keys(named).map(name=>({name,ms:time(name)})).sort((x,y)=>x.ms-y.ms);
  const nodes=new Map([...a.nodes,...b.nodes].map(n=>[n.id,n]));
  const selected=new Set(), tracks=[];
  const ease=value=>{
    if(['smooth','linear','in','out','cubic'].includes(value))return value;
    if(Array.isArray(value)&&value.length===4&&value.every(n=>Number.isFinite(n)&&n>=0&&n<=1))return value;
    fail('expected a named ease or four Bézier controls in [0,1]');
  };
  for(const t of spec.tracks){
    const channel=t.channel??'all', gap=t.stagger??0;
    if(!Number.isFinite(gap)||gap<0)fail('stagger must be nonnegative milliseconds');
    if(t.label!=null&&typeof t.label!=='string')fail('label must be text');
    if(channel!=='terms'&&(t.terms!=null||t.via!=null||t.swing!=null||t.pivot!=null))
      fail('terms, via, swing and pivot require the terms channel');
    if(t.swing!=null&&!Number.isFinite(t.swing))fail('term swing must be finite degrees');
    if(t.pivot!=null&&(t.swing==null||!Array.isArray(t.pivot)||t.pivot.length!==2||!t.pivot.every(Number.isFinite)))
      fail('term pivot needs swing and a point [x,y]');
    if(t.via!=null&&(!Array.isArray(t.via)||t.via.length!==2||!t.via.every(Number.isFinite)))
      fail('term via must be a point [x,y]');
    const targets=[t.target].flat().flatMap(key=>{
      if(typeof key!=='string'||!key)fail('missing target');
      if(key.startsWith('$')){
        const ids=[...nodes.values()].filter(n=>inGroup(n,key.slice(1))).map(n=>n.id);
        if(!ids.length)fail('empty group '+key);
        return ids;
      }
      if(key.startsWith('@param.')){
        const name=key.slice(7);
        if(a.bindingScene!==b.bindingScene&&!b.carryParams?.includes(name))
          fail('parameter tracks must stay within one scene unless carryParams includes '+name);
        if(!Object.hasOwn(a.params??{},name)||!Object.hasOwn(b.params??{},name))
          fail('parameter '+name+' needs values at both endpoints');
      }else if(!nodes.has(key)&&key!=='@camera')fail('unknown target '+key);
      return [key];
    });
    if(!targets.length)fail('empty target list');
    const selections=targets.flatMap(id=>{
      const type=nodes.get(id)?.type;
      if(channel==='terms'){
        const src=a.nodes.find(n=>n.id===id),dst=b.nodes.find(n=>n.id===id);
        if(dst?.type!=='math'||dst.morph===false||(!src&&!dst.termFrom))
          fail('terms channel needs an animated destination formula '+id);
        if(t.objects!=null)fail('object selection requires objects or morph channel');
        const names=[t.terms].flat();
        if(!names.length||t.terms==null)fail('select one or more terms on '+id);
        return names.map(term=>{
          if(!dst.terms?.includes(term))fail('unknown destination term '+term+' on '+id);
          if((t.via!=null||t.swing!=null)&&(dst.hiddenTerms?.includes(term)||!Object.hasOwn(dst.termFrom??{},term)&&
              (!src?.terms?.includes(term)||src.hiddenTerms?.includes(term))))
            fail('term path needs a visible source and destination for '+id+' / '+term);
          return {id,term};
        });
      }
      if(!(id==='@camera'||id.startsWith('@param.')?channel==='all':
        ['all','opacity'].includes(channel)||channel==='draw'&&['polyline','link'].includes(type)||
        ['camera','objects','morph'].includes(channel)&&type==='view3d'))fail('invalid '+channel+' channel on '+id);
      if(t.objects==null)return [{id}];
      if(!['objects','morph'].includes(channel))fail('object selection requires objects or morph channel');
      const pool=new Set([a,b].flatMap(p=>p.nodes.find(n=>n.id===id)?.objects?.map(o=>o.id)??[]));
      const ids=[t.objects].flat();
      if(!ids.length)fail('empty object selection');
      return ids.map(object=>{if(!pool.has(object))fail('unknown object '+object);return {id,object}});
    });
    if(t.duration!=null&&(!Number.isFinite(t.duration)||t.duration<=0||t.to!=null))
      fail('track duration needs positive milliseconds and cannot be combined with to');
    const first=time(t.from??0),last=t.duration==null?time(t.to??duration):first+t.duration;
    if(!Array.isArray(t.keys??[]))fail('keys must be an array');
    const keys=[[first,0],...(t.keys??[]).map(k=>{
      if(!Array.isArray(k)||k.length<2||k.length>3||!Number.isFinite(k[1])||k[1]<0||k[1]>1)fail('invalid key');
      return [time(k[0]),k[1],ease(k[2]??t.ease??b.ease)];
    }),[last,1,ease(t.ease??b.ease)]];
    if(first<0||last+(selections.length-1)*gap>duration+eps||keys.some(([ms],i)=>i&&ms<=keys[i-1][0]))
      fail('track must increase and fit within '+duration+' ms');
    for(const [i,{id,object,term}] of selections.entries()){
      const sig=JSON.stringify([id,channel,object??term]);
      if(selected.has(sig))fail('conflicting tracks for '+id+' '+channel);
      selected.add(sig);
      tracks.push({id,object,channel,...(term?termOptions(term,t):{}),
        label:t.label??(term?id+'/'+term:(object??id)+(channel==='all'?'':' · '+channel)),
        keys:keys.map(([at,...rest])=>[at+gap*i,...rest])});
    }
  }
  return {duration,cues,tracks};
}

function termOptions(term,{via,swing,pivot}){
  return {term,...(via?{via}:{}),...(swing!=null?{swing}:{}),...(pivot?{pivot}:{})};
}

// Used by both the browser and offline review. A score can contain several
// independently directed beats. Labels and marks are absolute within the click.
export function scoreFor(step){
  const rows=[],marks=[],cuts=[],implicit=[];
  let offset=0;
  for(const p of [...(step.beats??[]),step]){
    const t=p.timeline;
    if(t){
      for(const c of t.cues)marks.push({name:c.name,ms:offset+c.ms});
      for(const row of t.tracks)rows.push({label:row.label,id:row.id,channel:row.channel,...(row.object?{object:row.object}:{}),
        ...(row.term?termOptions(row.term,row):{}),keys:row.keys.map(([ms,v])=>[ms+offset,v])});
    }
    // A beat without an explicit timeline usually moves under its own easing.
    // Treat the whole interval as occupied instead of calling it an idle gap.
    const next=(p.at??1)*step.duration;
    if(!t)implicit.push([offset,next]);
    offset=next;
    if(p.at)cuts.push(offset);
  }
  if(step.captionAt!=null){
    const ms=step.duration*step.captionAt;
    marks.push({name:'caption',ms});
    rows.push({label:'@caption',id:'@caption',channel:'opacity',keys:[[ms,0],[step.duration,1]]});
  }
  marks.sort((a,b)=>a.ms-b.ms);
  const gaps=trackGaps(rows,step.duration,implicit);
  return {duration:step.duration,rows,marks,cuts,...(gaps.length?{gaps}:{})};
}

// Only the scheduled rows are knowable from the score. An implicit tween can
// be moving in the same window, so a gap is a prompt to look, never an error.
export function trackGaps(rows,duration,implicit=[]){
  if(!rows.some(row=>row.id!=='@caption'))return [];
  const ranges=rows.flatMap(({keys})=>keys.slice(1).flatMap(([end,v],i)=>
    v===keys[i][1]?[]:[[keys[i][0],end]])).concat(implicit).sort((a,b)=>a[0]-b[0]);
  let last=0;
  const gaps=[];
  for(const [start,end] of [...ranges,[duration,duration]]){
    if(start-last>=Math.max(850,duration*.15))gaps.push({start:last,end:start});
    last=Math.max(last,end);
  }
  return gaps;
}
