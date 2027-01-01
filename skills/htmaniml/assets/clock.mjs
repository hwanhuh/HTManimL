// Pure evaluators keep reverse, seek, dropped frames and replay equivalent.
export function motionEase(t,ease){
  if(t<=0||t>=1)return t<=0?0:1;
  if(Array.isArray(ease)){
    const cubic=(u,a,b)=>3*(1-u)*u*((1-u)*a+u*b)+u*u*u;
    let lo=0,hi=1;
    for(let j=0;j<22;j++){
      const u=(lo+hi)/2;
      if(cubic(u,ease[0],ease[2])<t)lo=u;else hi=u;
    }
    return cubic((lo+hi)/2,ease[1],ease[3]);
  }
  if(ease==='linear')return t;
  if(ease==='in')return t*t*(2-t);
  if(ease==='out')return t*(1+t-t*t);
  if(ease==='cubic')return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
  return t*t*t*(10+t*(-15+6*t));
}
export function trackAt(keys,ms){
  // Converting a playback fraction to milliseconds can round slightly
  // past a cue. Keep a scheduled zero exactly zero in the term inspector.
  const tolerance=Number.EPSILON*Math.max(1,keys.at(-1)[0])*4;
  if(ms<=keys[0][0]+tolerance)return keys[0][1];
  for(let i=1;i<keys.length;i++){
    const [end,b,ease]=keys[i], [start,a]=keys[i-1];
    if(Math.abs(ms-end)<=tolerance)return b;
    if(ms<end)return a+(b-a)*motionEase((ms-start)/(end-start),ease);
  }
  return keys.at(-1)[1];
}
export function clocksFor(timeline,id){
  if(!timeline)return null;
  const rows=timeline.tracks.filter(r=>r.id===id);
  if(!rows.length)return null;
  const common=new Map(),parts=new Map();
  for(const {channel,object,term,keys} of rows){
    const part=object??term;
    if(part==null)common.set(channel,keys);
    else{
      if(!parts.has(part))parts.set(part,new Map());
      parts.get(part).set(channel,keys);
    }
  }
  return (channel,t,fallback,part)=>{
    const keys=parts.get(part)?.get(channel)??common.get(channel);
    return keys?trackAt(keys,t*timeline.duration):fallback;
  };
}
