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
  const target=[0,1,2].map(k=>channel(c=>c.target[k]));
  return t=>{
    let i=0;
    while(i<last-1&&t>times[i+1])i++;
    const u=(t-times[i])/(times[i+1]-times[i]);
    return {yaw:yaw(i,u),pitch:pitch(i,u),roll:roll(i,u),target:target.map(get=>get(i,u)),
      distance:Math.exp(distance(i,u)),fov:Math.atan(Math.exp(lens(i,u)))*360/Math.PI};
  };
}
