// Optional author view. The playable slide has exactly the same clock.
function createInspector(player,nav,api){
  const make=(tag,cls,content)=>{
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(content!=null)el.textContent=content;
    return el;
  };
  const dock=make('aside','md-score'),header=make('div','score-head');
  const counter=make('output'),ticks=make('div','score-ticks'),body=make('div','score-lines');
  const labels=make('div','score-names'),plot=make('div','score-plot');
  const cursor=make('i','score-cursor'),title=make('b'),controls=make('div','score-tools');
  let step,language;
  const tr=(en,ko)=>/^ko\b/i.test(language)?ko:en;
  const button=(text,run)=>{
    const b=make('button','',text);
    b.onclick=()=>{run();b.blur()};
    controls.append(b);
    return b;
  };
  const back=button('−',()=>api.jump(-1));
  const forward=button('+',()=>api.jump(1));
  const speed=button('1×',()=>{
    api.rate=api.rate===1?.5:api.rate===.5?.25:1;
    speed.textContent=api.rate+'×';
  });
  const close=button('×',()=>toggle(false));
  dock.hidden=!['1','true'].includes(new URLSearchParams(location.search).get('timeline'));
  header.append(title,counter,controls);body.append(labels,plot);dock.append(header,ticks,body);
  player.insertBefore(dock,nav);
  const inspect=api.programs?inspectBindings(dock,ticks,api,tr):null;
  const recorder=installRecorder(player,dock,controls,api.refresh,tr);
  function toggle(show=dock.hidden){
    dock.hidden=!show;step=null;
    api.refresh();
  }
  const pc=(ms,d)=>100*ms/d+'%';
  function build(s,active){
    recorder?.();
    controls.hidden=false;
    back.disabled=forward.disabled=!active;
    title.textContent=tr('Timing','시간축');title.removeAttribute('title');
    back.title=tr('Previous cue [','이전 지점 [');forward.title=tr('Next cue ]','다음 지점 ]');
    speed.title=tr('Playback speed','재생 속도');close.title=tr('Hide timing (T)','시간축 숨기기 (T)');
    for(const b of [back,forward,speed,close])b.setAttribute('aria-label',b.title);
    dock.setAttribute('aria-label',title.textContent);
    labels.replaceChildren();plot.replaceChildren();ticks.replaceChildren();
    if(!active){ticks.textContent=tr('Advance to see an incoming transition.','다음 단계로 이동하면 전환 구간이 표시됩니다.');return}
    const d=s.duration,score=s.score??{rows:[],marks:[],cuts:(s.beats??[]).map(b=>b.at*d)};
    const rows=score.rows.length?score.rows:[{label:tr('Transition','전환'),keys:[[0,0],[d,1]]}];
    const lane=make('div','score-ruler');
    const ms=make('span','',tr('Cues','지점'));
    ticks.append(ms,lane);
    for(const t of [...new Set([0,...score.cuts,...score.marks.map(c=>c.ms),d])].sort((a,b)=>a-b)){
      const label=score.marks.filter(m=>m.ms===t).map(m=>m.name).join(' / ');
      const pin=make('button',label?'score-named':'score-beat');
      pin.style.left=pc(t,d);pin.title=(label?label+' · ':'')+Math.round(t)+' ms';
      pin.setAttribute('aria-label',pin.title);
      pin.onclick=()=>{api.seek(t/d);pin.blur()};
      pin.onfocus=pin.onpointerenter=()=>{ms.textContent=label||Math.round(t)+' ms'};
      pin.onblur=pin.onpointerleave=()=>{ms.textContent=tr('Cues','지점')};
      lane.append(pin);
    }
    const counts=new Map();
    for(const {label} of rows)counts.set(label,(counts.get(label)??0)+1);
    for(const [index,row] of rows.entries()){
      const target=[row.id,row.object??row.term].filter(Boolean).join('/');
      const detail=[target,row.channel!=='all'&&row.channel].filter(Boolean).join(' · ');
      // Repeated long descriptions would hide the only difference behind
      // an ellipsis. Show the concrete target first in those lanes.
      const parts=counts.get(row.label)>1?[detail,row.label]:[row.label,detail];
      const label=row.label===target||row.label===detail?detail:parts.filter(Boolean).join(' · ');
      const name=make('div','',label),line=make('div','score-bar');
      name.title=label;labels.append(name);
      if(target){
        name.dataset.target=line.dataset.target=target;
        name.onpointerenter=line.onpointerenter=()=>{ms.textContent=target};
        name.onpointerleave=line.onpointerleave=()=>{ms.textContent=tr('Cues','지점')};
      }
      for(let i=1;i<row.keys.length;i++){
        const [lo,x]=row.keys[i-1],[hi,y]=row.keys[i];
        const clip=make('i',x===y?'score-hold':'');
        clip.style.left=pc(lo,d);clip.style.width=pc(hi-lo,d);
        clip.style.setProperty('--band','var(--band'+index%4+')');
        clip.title=label+' · '+Math.round(lo)+'–'+Math.round(hi)+' ms'+(x===y?tr(' · Hold',' · 유지'):'');
        line.append(clip);
      }
      plot.append(line);
    }
    if(score.gaps?.length){
      const intervals=score.gaps.map(g=>Math.round(g.start)+'–'+Math.round(g.end)+' ms').join(', ');
      title.textContent+=tr(' · Check gaps',' · 간격 확인');
      title.title=tr('No scheduled movement. Inspect implicit motion at ','지정한 움직임이 없습니다. 기본 동작 확인 ')+intervals;
    }
    plot.append(cursor);
  }
  let drag=null;
  function dragTo(e){
    if(e.pointerId!==drag)return;
    const box=plot.getBoundingClientRect();
    api.seek(Math.min(1,Math.max(0,(e.clientX-box.x)/box.width)));
  }
  plot.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary)return;
    drag=e.pointerId;plot.setPointerCapture(drag);dragTo(e);
  };
  plot.onpointermove=dragTo;
  plot.onlostpointercapture=plot.onpointercancel=plot.onpointerup=()=>{drag=null};
  return {toggle,update(s,t,lang,active){
    if(dock.hidden)return;
    speed.textContent=api.rate+'×';
    const changed=step!==s||lang!==language;
    if(changed){step=s;language=lang;build(s,active)}
    inspect?.(s,t,changed);
    counter.textContent=active?Math.round(t*s.duration)+' / '+Math.round(s.duration)+' ms':'—';
    cursor.style.left=100*t+'%';
  }};
}
