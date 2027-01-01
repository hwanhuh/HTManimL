import {circle, line, polyline} from './shapes.mjs';
import {expr} from './bindings.mjs';

const {add,sub,mul,div,max,min,hypot,x,y}=expr;
const positive=n=>Number.isFinite(n)&&n>0;
function check(ok,id,message){
  if(!ok)throw new RangeError(id+': '+message);
}
function interval(id,fn,domain){
  check(typeof fn==='function',id,'expected a point function');
  check(Array.isArray(domain)&&domain.length===2&&domain.every(Number.isFinite)
    &&positive(domain[1]-domain[0]),id,'expected an increasing finite domain [lo, hi]');
  return domain;
}

/** The callback constructs expressions at build time. The marker, tangent,
 * trace tip and a custom annotation can all reuse the same live point. */
export function parametric(id,fn,{
  domain=[0,1], at, segments=64, style={}, trace=false, marker=false, tangent=false
}={}){
  const [lo,hi]=interval(id,fn,domain);
  check(Number.isSafeInteger(segments)&&segments>=1&&segments<=16384,id,'segments must be an integer in [1, 16384]');
  const clamp=u=>min(hi,max(lo,u));
  const u=clamp(at??hi),point=fn(u),nodes=[];
  function stroke(key,points,options,color){
    nodes.push(polyline(key,[],{stroke:color,strokeWidth:4,...options,bind:{...options.bind,points}}));
  }
  const interior=sample=>Array.from({length:segments-1},(_,i)=>fn(sample((i+1)/segments)));
  if(style!==false)stroke(id,[fn(lo),...interior(t=>lo+(hi-lo)*t),fn(hi)],style,trace?'$line':'$accent');
  if(trace){
    // Sample the selected parameter interval afresh. Reuse the exact final
    // point even when its parameter falls between two full-curve vertices.
    const {from=lo,...options}=trace;
    check(options.draw===undefined&&options.bind?.draw===undefined,id,
      'a parameter trace uses at and from. Use draw on the full curve for length-based progress.');
    const start=clamp(from),span=sub(u,start);
    stroke(id+'-trace',[fn(start),...interior(t=>add(start,mul(span,t))),point],options,'$accent');
  }
  if(tangent){
    const {length=140,direction,...options}=tangent;
    check(positive(length),id,'tangent length must be positive');
    check(direction===undefined||typeof direction==='function',id,'expected a tangent direction function');
    const h=(hi-lo)*1e-5;
    const vector=direction?direction(u):sub(fn(min(hi,add(u,h))),fn(max(lo,sub(u,h))));
    // A vanishing direction shortens the segment to a point. Never divide
    // by zero at an isolated stationary point or on a constant curve.
    const half=mul(vector,div(length/2,max(1e-10,hypot(x(vector),y(vector)))));
    nodes.push(line(id+'-tangent',0,0,0,0,{stroke:'$accent2',strokeWidth:4,...options,
      bind:{...options.bind,from:sub(point,half),to:add(point,half)}}));
  }
  if(marker)nodes.push(circle(id+'-marker',0,0,10,{fill:'$accent',stroke:'$bg',strokeWidth:3,
    ...marker,bind:{...marker.bind,position:point}}));
  return {nodes,point};
}

/** Approximate a numeric callback in stage coordinates. Probe each candidate
 * chord at 1/4, 1/2 and 3/4. Reuse those samples when subdividing it. */
export function sampleCurve(id,fn,{
  domain=[0,1], breaks=[], gap, tolerance=.5, maxSamples=4096, style={}
}={}){
  const [lo,hi]=interval(id,fn,domain);
  gap??=(hi-lo)/1000;
  check(positive(tolerance),id,'tolerance must be positive');
  check(Number.isSafeInteger(maxSamples)&&maxSamples>0,id,'maxSamples must be a positive integer');
  check(Array.isArray(breaks)&&(!breaks.length||positive(gap)),id,'breaks need a positive gap');
  let start=lo;
  const ranges=[];
  for(const b of breaks){
    check(Number.isFinite(b)&&start<b-gap&&b-gap<b&&b<b+gap&&b+gap<hi,id,
      'breaks must be ordered inside the domain with nonoverlapping gaps');
    ranges.push([start,b-gap]);
    start=b+gap;
  }
  ranges.push([start,hi]);
  let samples=0,maxError=0;
  function sample(u){
    check(++samples<=maxSamples,id,'maxSamples='+maxSamples+' exceeded near '+u+
      ' at tolerance '+tolerance+'. Split the domain or raise the budget.');
    const point=fn(u);
    check(Array.isArray(point)&&point.length===2&&Number.isFinite(point[0])&&Number.isFinite(point[1]),id,
      'expected a finite [x,y] at '+u+'. Exclude singularities with breaks and gap.');
    return {u,point};
  }
  function mid(a,b){return sample(a.u+(b.u-a.u)/2)}
  const nodes=ranges.map(([a,b],index)=>{
    let left=sample(a);
    const points=[left.point];
    function refine(l,m,r){
      const p=mid(l,m),q=mid(m,r);
      const error=({point},s)=>Math.hypot(...point.map((v,j)=>v-(l.point[j]*(1-s)+r.point[j]*s)));
      const observed=Math.max(error(p,.25),error(m,.5),error(q,.75));
      if(observed<=tolerance){
        maxError=Math.max(maxError,observed);
        points.push(r.point);
      }else{
        check(l.u<m.u&&m.u<r.u,id,'cannot resolve tolerance '+tolerance+' near '+m.u);
        refine(l,p,m);
        refine(m,q,r);
      }
    }
    // A single midpoint test can miss both lobes of a full oscillation.
    for(let i=1;i<=8;i++){
      const right=sample(i===8?b:a+(b-a)*(i/8));
      refine(left,mid(left,right),right);
      left=right;
    }
    return polyline(breaks.length?id+'-'+index:id,points,{stroke:'$accent',strokeWidth:4,...style});
  });
  return {nodes,samples,maxError};
}
