// Measured once per pair for morphing. Union of knots preserves corners of both profiles.
function measurePath(points){
  const stops=[0];
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i], [a,b]=points[i-1];
    stops.push(stops[i-1]+Math.hypot(x-a,y-b));
  }
  const total=stops.at(-1)||1;
  return stops.map(t=>t/total);
}
function between([x,y],[a,b],t){return [x+(a-x)*t,y+(b-y)*t]}
function sample(points,stops,knots){
  let i=1;
  return knots.map(t=>{
    while(i<stops.length-1&&stops[i]<t)i++;
    const length=stops[i]-stops[i-1];
    return length?between(points[i-1],points[i],(t-stops[i-1])/length):points[i];
  });
}
export function alignPaths(a,b){
  if(a.length===b.length)return [a,b];
  const x=measurePath(a),y=measurePath(b);
  const knots=[...new Set([...x,...y,1])].sort((a,b)=>a-b);
  return [sample(a,x,knots),sample(b,y,knots)];
}
export function tracing(points,t){
  if(t>=1)return points;
  if(t<=0)return [points[0],points[0]];
  const stops=measurePath(points);
  const i=stops.findIndex(v=>v>=t);
  if(i<1)return points;
  return [...points.slice(0,i),between(points[i-1],points[i],(t-stops[i-1])/(stops[i]-stops[i-1]))];
}
export function stageCamera(a={},b={},t){
  const {zoom:z=1,center:c=[800,450],anchor:d=[800,450]}=a;
  const {zoom:w=1,center:e=[800,450],anchor:f=[800,450]}=b;
  const scale=z*(w/z)**t;
  const shift=i=>d[i]+(f[i]-d[i])*t-(c[i]+(e[i]-c[i])*t)*scale;
  return [scale,shift(0),shift(1)];
}

// Preserve retiring annotations above their old background until they fade.
// Keep the destination paint order and insert each outgoing run next to
// the shared layer that previously bounded it.
export function paintOrder(A,B){
  const before=new Map(),ids=[],run=[];
  let previous;
  for(const id of A.keys()){
    if(!B.has(id)){run.push(id);continue;}
    if(run.length)before.set(id,run.splice(0));
    previous=id;
  }
  if(previous==null)ids.push(...run);
  for(const id of B.keys()){
    if(before.has(id))ids.push(...before.get(id));
    ids.push(id);
    if(id===previous)ids.push(...run);
  }
  return ids;
}

// Ordered, one-to-one matches. Repeated words cannot reuse a survivor.
export function commonWords(left,right){
  const rows=Array.from({length:left.length+1},()=>new Uint16Array(right.length+1));
  for(let i=left.length-1;i>=0;i--)for(let j=right.length-1;j>=0;j--)
    rows[i][j]=left[i]===right[j]?1+rows[i+1][j+1]:Math.max(rows[i+1][j],rows[i][j+1]);
  const pairs=[];
  for(let i=0,j=0;i<left.length&&j<right.length;){
    if(left[i]===right[j])pairs.push([i++,j++]);
    else if(rows[i+1][j]>=rows[i][j+1])i++;
    else j++;
  }
  return pairs;
}
