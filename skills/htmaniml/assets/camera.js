// Shape-preserving cubic interpolation through timed camera poses. Interpolate
// optical scale in log space so a large dolly doesn't lurch at the end.
function cameraPath(source,destination){
  const points=[{...source,at:0},...(destination.keyframes||[]),{...destination,at:1}];
  const times=points.map(c=>c.at), last=points.length-1;
  function channel(get,angular=false){
    const v=points.map(get);
    if(angular)for(let i=1;i<=last;i++){
      let delta=(v[i]-v[i-1])%360;
      if(delta>180)delta-=360;
      if(delta< -180)delta+=360;
      v[i]=v[i-1]+delta+(points[i].turns??0)*360;
    }
    const gaps=times.slice(1).map((t,i)=>t-times[i]);
    const slopes=gaps.map((h,i)=>(v[i+1]-v[i])/h);
    const tangents=v.map((_,i)=>{
      if(i===0||i===last)return slopes[i?last-1:0];
      const a=slopes[i-1],b=slopes[i];
      if(a*b<=0)return 0;
      const u=2*gaps[i]+gaps[i-1],w=2*gaps[i-1]+gaps[i];
      return (u+w)/(u/a+w/b);
    });
    return (i,u)=>{
      const s=1-u;
      return (1+2*u)*s*s*v[i]+u*s*s*gaps[i]*tangents[i]
        +(1+2*s)*u*u*v[i+1]-s*u*u*gaps[i]*tangents[i+1];
    };
  }
  const yaw=channel(c=>c.yaw,true),pitch=channel(c=>c.pitch),roll=channel(c=>c.roll??0);
  const distance=channel(c=>Math.log(c.distance));
  const lens=channel(c=>Math.log(Math.tan(c.fov*Math.PI/360)));
  // A handoff uses the usual camera curve between the two current anchors.
  // All intermediate poses inherit the destination's live point, if any.
  const aim=(from,to)=>[0,1,2].map(k=>channel((c,j)=>(j?to??c.target:from)[k]));
  const fixed=source.track||destination.track||source.bind||destination.bind?null:aim(source.target);
  return (t,panel,meshes,left,right,buffers)=>{
    let i=0;
    while(i<last-1&&t>times[i+1])i++;
    const u=(t-times[i])/(times[i+1]-times[i]);
    const from=source.bind?left[source.bind.target]:source.track?worldPoint(panel,source.track,meshes,buffers):source.target;
    const to=destination.bind?right[destination.bind.target]:!destination.track?null:
      destination.track===source.track?from:worldPoint(panel,destination.track,meshes,buffers);
    // During a lock the entire aim curve is constant at this sample.
    const target=to&&to.every((v,k)=>v===from[k])?from:(fixed??aim(from,to)).map(get=>get(i,u));
    return {yaw:yaw(i,u),pitch:pitch(i,u),roll:roll(i,u),target,
      distance:Math.exp(distance(i,u)),fov:Math.atan(Math.exp(lens(i,u)))*360/Math.PI};
  };
}
