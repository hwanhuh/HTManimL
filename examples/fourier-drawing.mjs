// Drawing with Fourier series. The source curve, transform, animated mechanism
// and numerical checks all live here. Nothing is fetched during a presentation.
import assert from 'node:assert/strict';

// One unbroken pen stroke, from the bill to the eye, wings, tail and back.
const outline = [
  [964,174],
  [868,189,781,207,738,218],
  [711,198,687,194,655,199],
  [604,206,583,244,549,273],
  [531,287,518,293,500,300],
  // Far wing
  [474,220,458,112,460,18],
  [512,67,556,185,555,254],
  [545,180,519,126,493,91],
  [523,163,540,212,540,262],
  [527,222,519,195,488,144],
  [512,219,525,245,521,272],
  [495,285,472,289,450,276],
  // Near wing
  [340,186,245,94,89,44],
  [70,36,72,43,82,62],
  [135,148,277,234,407,297],
  [306,262,168,185,85,108],
  [65,91,72,122,90,147],
  [134,211,254,273,392,317],
  [282,296,167,239,103,186],
  [84,172,94,200,115,222],
  [173,282,266,315,378,337],
  [285,329,183,296,126,257],
  [116,249,127,275,156,295],
  [212,333,272,350,375,356],
  [298,359,224,343,172,321],
  [157,316,196,355,232,361],
  [273,374,325,379,380,375],
  [346,387,285,386,255,381],
  [264,398,346,412,385,403],
  [447,390,490,382,505,343],
  [513,307,433,278,408,273],
  [499,317,487,360,375,411],
  // Back and forked tail
  [319,441,289,475,258,513],
  [208,573,110,635,40,663],
  [95,676,224,609,275,557],
  [235,618,143,690,83,716],
  [184,708,273,643,328,552],
  [304,608,273,644,239,677],
  [302,658,350,600,369,548],
  [376,522,348,511,319,517],
  [386,517,478,456,510,408],
  [477,475,404,510,370,541],
  // Breast and throat
  [485,513,561,472,613,387],
  [629,359,646,331,678,310],
  [630,332,603,332,577,312],
  [589,352,650,305,692,288],
  [729,271,728,242,752,235],
  [705,245,696,230,678,231],
  // Eye
  [658,232,651,247,664,257],
  [680,268,699,245,682,236],
  [671,230,658,244,670,250],
  [681,256,685,239,674,241],
  [665,244,681,248,693,246],
  [767,230,850,208,964,174],
];
const sequence=(n,f)=>Array.from({length:n},(_,i)=>f(i));
const tau=2*Math.PI, N=4096, K=128;
// Subdivide each cubic first, then redistribute the samples along the
// poly-Bézier by arc length. A fraction t always denotes a fraction of a lap.
function sample(){
  const points=[outline[0]],distance=[0];
  for(const [a,b,c,d,x,y] of outline.slice(1)){
    const [u,v]=points.at(-1);
    for(let j=1;j<=160;j++){
      const t=j/160,s=1-t, cubic=(p,q,r,f)=>s**3*p+3*s*s*t*q+3*s*t*t*r+t**3*f;
      const pt=[cubic(u,a,c,x),cubic(v,b,d,y)], prev=points.at(-1);
      distance.push(distance.at(-1)+Math.hypot(pt[0]-prev[0],pt[1]-prev[1]));
      points.push(pt);
    }
  }
  let i=1;
  return sequence(N,j=>{
    const s=j/N*distance.at(-1);
    while(distance[i]<s)i++;
    const t=(s-distance[i-1])/(distance[i]-distance[i-1]);
    return points[i].map((v,d)=>points[i-1][d]*(1-t)+v*t);
  });
}
const raw=sample();
// Put the tip of the longest tail feather at t=0.
const tip=raw.reduce((best,p,i)=>p[1]>raw[best][1]?i:best,0);
const points=raw.slice(tip).concat(raw.slice(0,tip));
// Use Cartesian coordinates for the transform. Reflect y for SVG at the end.
function coefficient(k){
  let re=0,im=0;
  for(let i=0;i<N;i++){
    const [x,y]=points[i], a=tau*k*i/N, c=Math.cos(a),s=Math.sin(a);
    re+=x*c-y*s;im-=y*c+x*s;
  }
  re/=N;im/=N;
  return {k,re,im,r:Math.hypot(re,im),phi:Math.atan2(im,re)};
}
const mean=coefficient(0);
const terms=sequence(2*K,i=>coefficient((1+(i>>1))*(i%2?-1:1)));
function at(t,terms){
  let x=mean.re,y=-mean.im;
  for(const c of terms){const a=c.phi+tau*c.k*t;x+=c.r*Math.cos(a);y-=c.r*Math.sin(a)}
  return [x,y];
}
// Convert the pen's uniform Fourier time to the arc-length fraction used by
// polyline.draw. Keep only keys needed to bound the discrepancy on screen.
function clock(samples,duration,tolerance=.42){
  const length=[0];
  for(let j=1;j<samples.length;j++){
    const [x,y]=samples[j], [a,b]=samples[j-1];
    length.push(length.at(-1)+Math.hypot(x-a,y-b));
  }
  const keys=[];
  function split(i,j){
    let worst=tolerance, cut;
    for(let k=i+1;k<j;k++){
      const err=Math.abs(length[k]-length[i]-(length[j]-length[i])*(k-i)/(j-i));
      if(err>worst){worst=err;cut=k}
    }
    if(cut){
      split(i,cut);
      keys.push([duration*cut/(samples.length-1),length[cut]/length.at(-1)]);
      split(cut,j);
    }
  }
  split(0,length.length-1);
  return keys;
}
// Reordering a sum leaves its tip unchanged. Start with the two vectors we
// isolate on screen. Successive pairs can then be switched on by frequency.
const order=[terms[0],terms[3],terms[2],terms[1],...terms.slice(4)];
const pair=order.slice(0,2);
const keep=m=>order.slice(0,2*m);
const measure=subset=>{
  const d=points.map(([x,y],i)=>{
    const [u,v]=at(i/N,subset);
    return Math.hypot(x-u,y-v);
  });
  const rms=Math.sqrt(d.reduce((s,a)=>s+a*a,0)/N);
  const residual=at(0,subset).map((v,i)=>v-points[0][i]);
  return {rms,tail:d[0],residual};
};
const metric=m=>{
  const subset=keep(m),score=measure(subset);
  // Independently check the measured mean square by orthogonality.
  const energy=points.reduce((s,[x,y])=>s+((x-mean.re)**2+(y+mean.im)**2)/N,0);
  assert.ok(Math.abs(score.rms**2-energy+subset.reduce((s,c)=>s+c.r**2,0))<1e-7);
  return score;
};
const scores=new Map([24,32,K].map(m=>[m,metric(m)]));
assert.deepEqual([...scores.values()].map(({rms,tail})=>[rms,tail].map(v=>+v.toFixed(1))),
  [[20.5,15.4],[10.7,28.6],[1.5,5.4]]);
assert.equal(pair[0].k-pair[1].k,3);
for(const j of [0,1,2,3,4]){ // Compare with a direct complex product.
  const t=j/4,[x,y]=at(t,pair);
  const turn=([a,b],k)=>[a*Math.cos(tau*t*k)-b*Math.sin(tau*t*k),a*Math.sin(tau*t*k)+b*Math.cos(tau*t*k)];
  const [a,b]=pair.map(c=>turn([c.re,c.im],c.k));
  assert.ok(Math.hypot(x-mean.re-a[0]-b[0],y+mean.im+a[1]+b[1])<1e-9);
}
const tr=(en,ko)=>({en,ko});
const cyan='#00cfbf',rose='#ff719d',gold='#ffc95c',ink='$ink',muted='$muted';
// The line follows a continuous color ramp in sample order. Use the same
// signed-vector colors on the circle rims and their matching TeX terms.
const ramp=[
  ['#7845b7','#bc93ff'],['#b83e89','#fa85c5'],['#cc404d','#ff7f77'],
  ['#ba660d','#ffc668'],['#ab6b00','#ffe39a'],['#b85418','#ffac64'],
  ['#c63367','#ff729f'],['#7e48c4','#bb90ff'],['#4059ca','#849dff'],
  ['#0476b3','#54c7ff'],['#008786','#37e0d4'],['#00845c','#47e7ad'],
  ['#34804c','#9aed94'],['#007c84','#64dacf'],['#176dcc','#64b7ff'],
  ['#5b4cc4','#9b93ff'],['#7845b7','#bc93ff']
];
const appearance={
  [cyan]:['#007c78','#44dec9'],[rose]:['#bd375e','#ff80a8'],
  [gold]:['#b55a00','#ffd071'],
  '$bg':['#fbfcfb','#0c121c'],'$ink':['#152735','#f2f4fa'],
  '$muted':['#4d6372','#b0c0d4'],'$line':['#b7c7d2','#354458']
};
function tint(t){
  const s=(t%1)*(ramp.length-1),a=ramp[Math.floor(s)],b=ramp[Math.floor(s)+1];
  const colors=[0,1].map(k=>'#'+[1,3,5].map(i=>{
    const v=c=>parseInt(c.slice(i,i+2),16);
    return Math.round(v(a[k])+(v(b[k])-v(a[k]))*(s%1)).toString(16).padStart(2,'0');
  }).join(''));
  appearance[colors[1]]=colors;
  return colors[1];
}
const place=(x,y,s)=>({x,y,s,pt:([a,b])=>[x+s*(a-mean.re),y+s*(b+mean.im)]});
const H=place(456,410,1.095), A=place(453,441,1.24), B=place(442,452,.69), C=place(363,427,.83);
const clean=p=>p.map(v=>+v.toFixed(2));
const point=(box,t,components)=>clean(box.pt(at(t,components)));
const route=(box,components,n)=>sequence(n+1,j=>point(box,j/n,components));
const title=tr('Drawing with Fourier series','푸리에 급수로 그리는 그림');

export default ({circle,text,numberText,math,tex,link,line,polyline,group,expr,bridge})=>{
  const txt=(id,x,y,v,size,fill=ink,extra={})=>text(id,x,y,v,{
    size,fill,weight:550,tracking:-size*.022,lineHeight:size*1.38,...extra
  });
  const eq=(id,x,y,v,size,extra={})=>math(id,x,y,v,{size,maxWidth:642,...extra});
  const label=(id,x,y,v,fill=cyan)=>txt(id,x,y,v,23,fill,{weight:780,tracking:1.8});
  const head=(tag,headline,body)=>[
    label('chapter',893,151,tag),
    txt('question',889,239,headline,56,ink,{weight:800,tracking:-2.5,maxWidth:650}),
    body&&txt('explain',893,359,body,30,muted,{maxWidth:631})
  ];
  const dot=(id,x,y,r,fill,o={})=>circle(id,x,y,r,{fill,...o});
  const open=(id,x,y,r,stroke,w,o={})=>circle(id,x,y,r,{fill:'none',stroke,strokeWidth:w,...o});
  const lineStyle=(stroke,strokeWidth,o={})=>({stroke,strokeWidth,...o});
  const source=(box,opacity=.28)=>polyline('original',points.filter((_,j)=>j%2===0)
    .concat([points[0]]).map(p=>clean(box.pt(p))),lineStyle(muted,2.2,{opacity}));
  // A link from center to rotated right port is a rigid vector. Its live
  // endpoint is the next pivot. No position keyframes or frame-rate assumptions.
  function rig(box,n,t,{capacity=n,study=false,quiet=false}={}){
    const {x,y,s}=box, rings=[],arms=[],pivots=[];
    for(let j=0;j<capacity;j++){
      const c=order[j], r=j<n?c.r*s:0, paint=c.k>0?cyan:rose, key='orbit'+j;
      const binding=j?{follow:'arm'+(j-1)}:{};
      const visible=j<n&&!quiet;
      const alpha=study ? .89 : j===0 ? .56 : j<4 ? .46 : j<10 ? .33 : .20;
      rings.push(open(key,x,y,r,paint,study?3:j<4?2.2:1.45,{
        ...binding,angle:-360*(t*c.k+c.phi/tau),opacity:visible&&r>2?alpha:0
      }));
      arms.push(link('arm'+j,key,key,{sourceSide:'center',targetSide:'right',gap:0,
        stroke:paint,strokeWidth:study?5:j<4?3.5:j<12?2.4:1.5,
        opacity:visible?(study||j<8?1:.65):0,arrow:study&&r>20}));
      if(j>0&&j<5)pivots.push(dot('pivot'+j,x,y,study?6:3.8,ink,{...binding,
        opacity:visible&&r>0?1:0,stroke:'$bg',strokeWidth:1.5}));
    }
    return [group('wheels',rings),arms,pivots,
      dot('origin',x,y,study?7.5:5,ink,{stroke:'$bg',strokeWidth:2})];
  }
  function nib(follow,opacity=1){
    return [[27,.08],[17,.2],[9,1],[4,1]].map(([r,a],i)=>dot('nib'+i,0,0,r,
      i===3?'$bg':gold,{follow,opacity:opacity*a}));
  }
  const inked=route(H,order,N),parts=48;
  function rainbow(drawn){
    return sequence(parts,j=>{
      const i=Math.round(j*N/parts),end=Math.round((j+1)*N/parts);
      const segment=inked.slice(i,end+1),color=tint((j+.5)/parts);
      return [polyline('haze'+j,segment,lineStyle(color,13,{draw:drawn,opacity:.115})),
        polyline('ink'+j,segment,lineStyle(color,4.9,{draw:drawn}))];
    });
  }
  const plumage=()=>polyline('plumage',inked.filter((_,i)=>i%3===0),
    {fill:cyan,opacity:.066,stroke:'none'});
  const coverTitle=tr('Can circles draw a bird?','원으로 새를 그릴 수 있을까?');
  const cover={
    title:coverTitle,
    nodes:[plumage(),rig(H,order.length,0),rainbow(1),nib('arm'+(order.length-1)),
      label('chapter',892,425,tr('FOURIER SERIES','푸리에 급수')),
      txt('coverTitle',884,579,tr('Can circles\ndraw a bird?','원으로 새를\n그릴 수 있을까?'),92,ink,
        {weight:800,tracking:-5,lineHeight:106,maxWidth:655}),
      txt('coverHint',892,750,tr('Follow the gold dot.','금빛 점을 따라가 보세요.'),31,muted,{maxWidth:620})]
  };

  const one=tr('One turn per lap','한 번 도는 화살표');
  const two=tr('Add a second arrow','두 번째 화살표를 더하면');
  const lobes=tr('Why three lobes?','왜 세 갈래가 될까?');
  const turnTag=tr('ROTATING VECTORS','회전하는 벡터');
  const first=tex`{\color{#00cfbf} c_1 e^{2\pi i t}}`;
  const second=tex`{\color{#ff719d} c_{-2} e^{-4\pi i t}}`;
  const axes=(field,r)=>[
    [0,1].map(j=>line('axis'+j,field.x-(j?0:r),field.y-(j?r:0),
      field.x+(j?0:r),field.y+(j?r:0),lineStyle('$line',1.5,{dash:'5 8'}))),
    sequence(24,j=>{
      const a=j*tau/24, p=d=>[field.x+d*Math.cos(a),field.y+d*Math.sin(a)];
      return line('tick'+j,...p(r-23),...p(r-(j%6===0?7:14)),lineStyle(muted,j%6===0?2.5:1.3,{opacity:.58}));
    })
  ];
  const arc=(id,x,y,r,a,b,col)=>polyline(id,sequence(40,j=>{
    const t=(a+(b-a)*j/39)*tau;
    return [x+r*Math.cos(t),y-r*Math.sin(t)];
  }),lineStyle(col,3.5,{arrow:true}));
  const firstRoute=route(A,[order[0]],320);
  const pairRoute=route(A,pair,1024);
  const turns=(t,n)=>[
    eq('turnLabel',893,693,tex`t =`,33),
    numberText('lap',961,693,t,{size:32,precision:2,weight:700,fill:ink,font:'mono'}),
    line('timeRule',1087,693,1497,693,lineStyle('$line',3)),
    line('elapsed',1087,693,1087+410*t,693,lineStyle(gold,4)),
    dot('timeDot',1087+410*t,693,8,gold),
    n===1?txt('legend1',892,580,tr('One counterclockwise turn','반시계 방향으로 한 바퀴'),29,cyan,{weight:710}):
    [txt('legend1',892,563,tr('One turn counterclockwise','반시계 방향으로 한 바퀴'),28,cyan,{weight:710}),
      txt('legend2',892,611,tr('Two turns clockwise','시계 방향으로 두 바퀴'),28,rose,{weight:710})]
  ];
  const oneView=(t,capacity=2)=>[
    head(turnTag,one,tr('Center the drawing at its mean. The arrow\nturns once as time goes from 0 to 1.',
      '그림의 평균 위치를 원점으로 잡습니다.\n시간이 0에서 1로 가면 한 바퀴 돕니다.')),
    eq('sum',892,477,tex`z(t) = ${first}`,49),turns(t,1),
    axes(A,order[0].r*A.s+33),rig(A,1,t,{capacity,study:true}),
    polyline('oneStroke',firstRoute,lineStyle(gold,4.4,{draw:t})),
    arc('arcPos',A.x,A.y,order[0].r*A.s+43,.025,.15,cyan),nib('arm'+(capacity-1))
  ];
  const spin={title:one,duration:4920,ease:'linear',
    beats:[{at:1450/4920,ease:'smooth',nodes:oneView(0,order.length)}],
    nodes:oneView(1),expect:[{target:'lap',equals:1},{target:'oneStroke',visible:true}]};
  // The two phases agree modulo one turn. Keep the pen moving, and mark
  // each outer tip when it is actually reached, in chronological order.
  const relativeTurns=pair[0].k-pair[1].k;
  const phaseGap=(pair[1].phi-pair[0].phi)/tau;
  const meetings=sequence(relativeTurns,j=>((phaseGap+1)%1+j)/relativeTurns);
  for(const t of meetings){
    const [x,y]=point(A,t,pair);
    assert(Math.abs(Math.hypot(x-A.x,y-A.y)-A.s*(pair[0].r+pair[1].r))<.01);
  }
  function twoView(t,finished=false){
    const [x,y]=point(A,0,[order[0]]);
    return [
      head(turnTag,finished?lobes:two,finished?
        tr('The arrows line up three times per lap.\nEach alignment gives one outer tip.',
          '두 화살표가 한 바퀴에 세 번 나란해집니다.\n그때마다 바깥쪽 꼭짓점이 생깁니다.'):
        tr('How often will both arrows point the same way?\nWatch the gold dot as they line up.',
          '두 화살표가 몇 번 같은 방향을 가리킬까요?\n그때 금빛 점이 어디에 있는지 보세요.')),
      eq('sum',892,470,tex`z(t) = ${first} + ${second}`,42),
      turns(t,2),rig(A,2,t+1,{study:true}),
      !finished&&t===0&&[arc('arcPos',A.x,A.y,order[0].r*A.s+30,.025,.15,cyan),arc('arcNeg',x,y,pair[1].r*A.s+19,.07,-.115,rose)],
      polyline('pairStroke',pairRoute,lineStyle(gold,5,{draw:t})),
      t===1&&meetings.map((u,j)=>open('meeting'+j,...point(A,u,pair),14,gold,3)),
      finished&&eq('relative',893,790,tex`{\color{#00cfbf}1}-({\color{#ff719d}-2})=3`,37),nib('arm1')
    ];
  }
  const add={title:two,duration:1520,nodes:twoView(0),
    timeline:{tracks:[{target:['lap','timeDot','elapsed'],to:350,ease:'smooth',label:'Reset the lap'},
      {target:['orbit1','pivot1','arm1'],from:350,label:'Attach the second circle'}]}};
  const sweepMs=5240, closeMs=1150;
  const sweep={title:lobes,duration:sweepMs+closeMs,beats:[{
    at:sweepMs/(sweepMs+closeMs),title:two,ease:'linear',nodes:twoView(1),
    timeline:{tracks:[{label:'Ink',target:'pairStroke',channel:'draw',ease:'linear',
      keys:clock(pairRoute,sweepMs,.48)},
      ...meetings.map((t,j)=>({target:'meeting'+j,from:t*sweepMs,duration:185,
        label:'Aligned arrows '+(j+1)}))]}
  }],nodes:twoView(1,true),expect:[
    {target:'lap',at:sweepMs/(sweepMs+closeMs)/2,equals:.5},
    ...meetings.flatMap((t,j)=>[
      {target:'meeting'+j,at:(sweepMs*t-50)/(sweepMs+closeMs),visible:false},
      {target:'nib2',at:sweepMs*t/(sweepMs+closeMs),equals:point(A,t,pair),tolerance:.03},
      {target:'meeting'+j,at:(sweepMs*t+190)/(sweepMs+closeMs),equals:point(A,t,pair)}
    ]),
    {target:'relative',at:.82,visible:false},{target:'relative',afterDraw:'pairStroke',contains:'=3'}
  ]};

  const sampleTitle=tr('Where do the arrows come from?','화살표는 어떻게 정할까?');
  const backspin=tr('Undo one turn','한 바퀴를 거꾸로 돌리면');
  const fromData=tr('THE FOURIER COEFFICIENT','푸리에 계수');
  const nMarks=256;
  const cloud=(box,amount,dim=false)=>sequence(nMarks,j=>{
    const i=j*N/nMarks,[x,y]=box.pt(points[i]);
    return dot('sample'+j,x,y,j%64===0?7.5:3.4,tint(i/N),{
      pivot:[box.x,box.y],angle:360*amount*i/N,opacity:dim ? .38 : j%64===0 ? 1 : .84
    });
  });
  // One quarter-lap sample makes the sign and the factor t_j visible.
  // The spoke, marked sample and circular trace turn about the same mean.
  const quarter=B.pt(points[N/4]),quarterPivot=[B.x,B.y];
  const quarterAt=t=>{
    const x=quarter[0]-B.x,y=quarter[1]-B.y,a=t*tau/4;
    return [B.x+x*Math.cos(a)-y*Math.sin(a),B.y+x*Math.sin(a)+y*Math.cos(a)];
  };
  const quarterGuide=amount=>[
    line('quarterSpoke',...quarterPivot,...quarter,lineStyle(gold,2.6,
      {pivot:quarterPivot,angle:90*amount,dash:'7 6'})),
    polyline('quarterArc',sequence(81,i=>quarterAt(i/80)),lineStyle(gold,3,{draw:amount})),
    open('quarterMark',...quarter,15,gold,3,{pivot:quarterPivot,angle:90*amount})
  ];
  const averages=(unwind,showMean)=>[
    head(fromData,unwind?backspin:sampleTitle,unwind?
      tr('Rotate each centered point clockwise by\nits fraction of a lap. Then take the mean.',
        '각 점을 진행한 비율만큼 시계 방향으로\n돌린 뒤, 그 위치의 평균을 구합니다.'):
      tr('Sample the stroke at 4,096 equal distances.\nSubtract the mean position from each point.',
        '선을 따라 같은 간격으로 점 4,096개를 찍고\n각 점의 위치에서 평균 위치를 뺍니다.')),
    source(B,unwind ? .12 : .49),cloud(B,unwind?1:0,showMean),
    !showMean&&quarterGuide(unwind?1:0),
    dot('origin',B.x,B.y,6,ink,{stroke:'$bg',strokeWidth:2}),
    eq('samples',893,493,unwind?
      tex`{\color{#00cfbf}c_1} = \frac{1}{N}\sum_{j=0}^{N-1} z_j\, e^{-2\pi i t_j}`:
      tex`z_j=x_j+i y_j,\qquad t_j=\frac{j}{N}`,42,{morph:false}),
    !unwind&&[eq('N',893,632,tex`N = ${N}`,37),
      txt('note',893,710,tr('Every 16th sample is marked.','16개마다 한 점씩 표시했습니다.'),27,muted)],
    !showMean&&txt('quarterNote',893,unwind?641:771,unwind?
      tr('At $t=1/4$, turn clockwise by 90°.','$t=1/4$인 점은 시계 방향으로 90° 돌립니다.'):
      tr('The gold ring marks $t=1/4$.','금빛 고리는 $t=1/4$인 점입니다.'),28,gold,{inlineMath:true}),
    unwind&&showMean&&[
      open('orbit0',B.x,B.y,order[0].r*B.s,cyan,2.8,{opacity:.8}),
      line('meanVector',B.x,B.y,...point(B,0,[order[0]]),lineStyle(cyan,5,{arrow:true})),
      dot('meanTip',...point(B,0,[order[0]]),7,cyan),
      line('meanLeader',296,442,B.x-9,B.y+80,lineStyle(cyan,1.5)),
      eq('coefficient',235,435,tex`c_1`,42,{fill:cyan}),
      txt('meaning',893,644,tr('The mean gives the first arrow at time 0.\nIts length is the radius of the first circle.',
        '이 평균이 첫 화살표의 시작 벡터입니다.\n벡터의 길이가 첫 원의 반지름입니다.'),30,ink,{maxWidth:630}),
      numberText('radius',893,757,order[0].r,{size:33,precision:1,weight:730,fill:cyan,
        suffix:tr(' drawing units',' 단위')})
    ]
  ];
  // Keep the two-vector equation while its little drawing settles onto
  // the full outline. The sampling question arrives before the rig leaves.
  const sample=bridge(sweep,{title:sampleTitle,nodes:averages(false,false)},{
    duration:1720,beats:[{at:.56,keep:['sum'],take:['chapter','question','explain','original'],
      nodes:[rig(B,2,2,{study:true}),nib('arm1'),
        polyline('pairStroke',route(B,pair,1024),lineStyle(gold,3.1,{opacity:.56}))]}],
    timeline:{tracks:[
      {target:sequence(nMarks,j=>'sample'+j),to:430,label:'Mark the stroke'},
      {target:'samples',from:290,to:625,label:'Index each sample'},
      {target:['quarterSpoke','quarterMark','quarterNote'],from:410,label:'Select the quarter turn'}]},
    expect:[{target:'sum',at:.5},{target:'question',at:.78},{target:'sample0',at:.78}]
  });
  const unwind={title:backspin,duration:4100,
    beats:[{at:.67,nodes:averages(true,false),timeline:{tracks:[
      {target:['quarterNote','question','explain','samples','note','N'],to:675,label:'Read the rotation'},
      {target:['quarterSpoke','quarterArc','quarterMark',...sequence(nMarks,j=>'sample'+j)],
        from:510,label:'Undo the phase of each sample'}
    ]}}],nodes:averages(true,true),
    timeline:{tracks:[
      {target:['quarterMark','quarterArc','quarterSpoke','quarterNote'],to:345,label:'Release the sample'},
      {target:['meanTip','meanLeader','meanVector','coefficient'],from:285,to:805,label:'Take the mean'},
      {target:['orbit0','meaning'],from:695,to:1160,label:'Recover the first circle'},
      {target:'radius',from:955,label:'Read its radius'}
    ]},
    expect:[{target:'meanVector',at:.67,visible:false},{target:'radius',equals:201.0,after:'meanTip'},
      {target:'orbit0',after:'meanTip'},
      {target:'quarterMark',at:[.22,.39,.54,.67],distanceTo:'sample64',equals:0},
      {target:'quarterArc',anchor:'end',at:[.28,.47,.67],distanceTo:'sample64',equals:0,tolerance:.04},
      {target:'sample64',at:.67,equals:quarterAt(1)}]};

  const coefficients=tr('Choose the turn count','회전수를 정하면');
  const synthesis=tr('BUILDING THE CURVE','곡선의 복원');
  const reconstruct=tr('Does every point improve?','모든 점이 더 가까워질까?');
  const trade=tr('The tail moves away','꼬리 끝은 더 멀어진다');
  const precision=tr('The feathers return','깃털이 다시 보인다');
  const finalTitle=tr('One lap, 256 circles','원 256개로 한 바퀴');
  const formula=tex`c_k=\frac{1}{N}\sum_{j=0}^{N-1} z_j\, e^{-2\pi i {\color{#00cfbf}k} t_j}`;
  const buildFormula=tex`z_M(t) = \sum_{\substack{-M\le k\le M\\k\neq 0}} c_k\, e^{2\pi i {\color{#00cfbf}k}t}`;
  const undo={title:coefficients,duration:2750,timeline:{tracks:[
    {target:['meanLeader','meanVector','meanTip','coefficient','meaning','radius'],to:460,label:'Keep the circle'},
    {target:sequence(nMarks,j=>'sample'+j),from:410,to:1920,label:'Restore the original samples'},
    {target:'orbit0',from:590,to:1250,label:'Release the first circle'},
    {target:['samples','question','explain'],from:560,to:1750,label:'Generalize the turn count'},
    {target:['reassemble','build'],from:1840,label:'Add the recovered arrows'}
  ]},expect:[{target:'build',at:.62,visible:false},{target:'sample64',equals:quarter}],nodes:[
    head(fromData,coefficients,tr('The sign sets the direction of rotation.\nThe magnitude counts turns per lap.',
      '부호는 회전 방향을, 절댓값은 한 주기 동안\n화살표가 도는 횟수를 정합니다.')),
    source(B,.49),cloud(B,0),dot('origin',B.x,B.y,6,ink),
    eq('samples',893,496,formula,43),
    eq('build',893,703,buildFormula,41),
    txt('reassemble',893,607,tr('Add the arrows with up to $M$ turns each way.',
      '양방향으로 $M$바퀴까지 도는 화살표를 더합니다.'),26,muted,{maxWidth:640,inlineMath:true})]};
  // Magnify the same 49 points of the tail in every approximation. The
  // distance comes from a pair of corresponding samples, not a nearest point.
  function magnifier(m,p0,p1,opening=false){
    // Start both 49-point curves exactly on their originals. Move the two
    // tips with the same change of scale as the strands between them.
    const project=p=>opening?clean(p):clean([503+(p[0]-p0[0])*5,666+(p[1]-p0[1])*5]);
    const target=project(p0), fit=project(p1), indices=sequence(49,j=>(N+j-24)%N);
    return [
      open('lens',...p0,36,muted,1.7,{opacity:.7}),
      polyline('targetLeader',[[p0[0]+32,p0[1]+17],[374,p0[1]+17],[466,687]],
        lineStyle(muted,1.65,{opacity:.7,draw:opening?0:1})),
      polyline('detailSource',indices.map(i=>project(C.pt(points[i]))),lineStyle(muted,3.3)),
      polyline('detailFit',indices.map(i=>project(C.pt(at(i/N,keep(m))))),lineStyle(cyan,5)),
      line('detailGap',...target,...fit,lineStyle(gold,4)),
      dot('detailTarget',...target,8,'$bg',{stroke:ink,strokeWidth:3}),
      dot('detailHalo',...fit,19,gold,{opacity:.16}),
      dot('detailPen',...fit,9,gold,{stroke:'$bg',strokeWidth:2.5}),
      !opening&&txt('targetLabel',503,758,tr('Tail tip   ×5','꼬리 끝   ×5'),25,ink,{weight:730})
    ];
  }
  function compare(m,cap,previousM,bandEnd){
    const {rms,tail}=scores.get(m),done=m===K,which=m===24?reconstruct:done?precision:trade;
    const detail=m===24?
      tr('Add 16 circles. Will the gold dot move\ncloser to the tail tip, too?',
        '원을 16개 더하면 금빛 점도 꼬리 끝에\n더 가까워질까요?'):
      done?tr('Higher frequencies fit the tight turns\naround the eye and the wing tips.',
        '더 빠른 회전이 눈과 날개 끝의 좁은 곡선을\n따라갑니다.'):
      tr('Overall error nearly halves, yet the pen\nmisses the tail tip by a larger distance.',
        '전체 오차는 거의 절반으로 줄었지만\n꼬리 끝에서는 오히려 더 멀어집니다.');
    const count=bandEnd?(2*previousM)+' → '+(2*bandEnd):String(2*m);
    const row=(key,y,value,previous,name,col)=>[
      txt(key+'Name',893,y,name,26,muted,{maxWidth:460}),
      numberText(key,1499,y,value,{align:'end',size:38,precision:1,weight:770,fill:col,
        bind:bandEnd?{number:key}:undefined}),
      line(key+'Rail',893,y+41,1496,y+41,lineStyle('$line',7)),
      line(key+'Fill',893,y+41,893+value*18,y+41,lineStyle(col,7,{
        bind:bandEnd?{x2:expr.add(893,expr.mul(18,key))}:undefined})),
      previous&&line(key+'Prev',893+previous*18,y+30,893+previous*18,y+52,lineStyle(muted,2.5))
    ];
    const p0=C.pt(points[0]), p1=C.pt(at(0,keep(m)));
    const prev=scores.get(previousM);
    return [
      bandEnd?head(synthesis,reconstruct,tr('Scale the new coefficients together,\nfrom zero to their full values.',
        '새 계수를 0에서 원래 값까지\n같은 비율로 키웁니다.')):head(synthesis,which,detail),
      source(C,.50),
      rig(C,2*m,0,{capacity:cap,quiet:true}),
      polyline('fit',route(C,keep(m),2048),lineStyle(cyan,4.1)),
      open('target',...p0,6,ink,2.5),line('miss',...p0,...p1,lineStyle(gold,3)),
      dot('tailPen',...p1,6,gold,{stroke:'$bg',strokeWidth:1.5}),
      magnifier(m,p0,p1),
      previousM&&open('previousPen',...C.pt(at(0,keep(previousM))).map((v,j)=>
        [503,666][j]+5*(v-p0[j])),9,muted,2.5,{dash:'4 4'}),
      eq('cutoff',893,467,bandEnd?tex`M=${previousM}\longrightarrow ${bandEnd}`:tex`M=${m}`,38),
      txt('terms',1498,468,tr(count+' circles',count+'개의 원'),29,ink,{align:'end',weight:750}),
      row('rms',563,rms,prev?.rms,tr('RMS error across all samples','전체 표본의 RMS 오차'),cyan),
      row('tail',681,tail,prev?.tail,tr('Distance to the tail tip','꼬리 끝까지의 거리'),gold),
      txt('units',893,792,prev?tr('Drawing units     /     Markers show the previous fit',
        '그림 좌표 단위     /     눈금은 이전 값'):tr('Both distances use the drawing’s coordinates.',
        '두 거리 모두 그림의 좌표 단위로 잽니다.'),23,muted,{maxWidth:640})];
  }
  // Check each morph by rebuilding all 4,096 samples, independently of
  // the live energy formula. The middle beat uses smooth quintic easing.
  const checkBand=(from,to)=>[.25,.5,.75].flatMap(t=>{
    const at=.21+.46*t,gain=10*t**3-15*t**4+6*t**5;
    const active=keep(to).map(c=>Math.abs(c.k)>from?{...c,r:gain*c.r}:c);
    const {rms,tail}=measure(active);
    return [
      {target:'rms',at,equals:rms,tolerance:.05},
      {target:'tail',at,equals:tail,tolerance:.05},
      {target:'rmsFill',anchor:'end',at,equals:[893+18*rms,604]},
      {target:'tailFill',anchor:'end',at,equals:[893+18*tail,722]},
      {target:'tailPen',distanceTo:'target',at,equals:C.s*tail,tolerance:.02},
      {target:'detailPen',distanceTo:'detailTarget',at,equals:5*C.s*tail,tolerance:.02}
    ];
  });
  const fit=(m,cap)=>{
    const previousM=m===24?null:m===32?24:32;
    const step={title:m===24?reconstruct:m===32?trade:precision,
      duration:previousM?2390:2810,nodes:compare(m,cap,previousM),
      expect:[{target:'rms',equals:m===24?20.5:m===32?10.7:1.5},
        {target:'tail',equals:m===24?15.4:m===32?28.6:5.4}]};
    // Move the sample cloud with the outline and keep the synthesis rule
    // until the cutoff is in place. Replace the samples with the fitted
    // stroke before bringing in the two error measurements.
    if(!previousM){
      const anchors=['chapter','question','explain','original','origin','cutoff','terms'];
      const p=C.pt(points[0]), q=C.pt(at(0,keep(m))), samples=cloud(C,0);
      return bridge(undo,step,{
        duration:step.duration,
        beats:[{at:.34,keep:['reassemble','build'],take:anchors,nodes:samples},
          {at:.55,keep:['reassemble','build'],take:[...anchors,'fit','target','miss','tailPen'],
            nodes:[samples[0],magnifier(m,p,q,true)]}],
        timeline:{cues:{focus:790},tracks:[
          {target:['detailSource','detailFit','detailGap','detailTarget','detailHalo','detailPen','targetLeader'],
            to:'focus',label:'Enlarge the same samples'},
          {target:['reassemble','build'],to:260,label:'Clear the sum'},
          {target:['rmsName','rmsRail','tailName','tailRail','units'],from:300,to:'focus',label:'Label the distances'},
          {target:['targetLabel','rms','rmsFill','tail','tailFill'],from:'focus',label:'Measure both errors'}]},
        expect:[...step.expect,{target:'build',at:.5},{target:'sample0',at:.5},
          {target:'terms',at:.52},{target:'fit',at:.72},
          {target:'detailTarget',at:.55,distanceTo:'sample0',equals:0},
          {target:'detailPen',at:.55,distanceTo:'tailPen',equals:0},
          {target:'tail',at:.74,visible:false},{target:'targetLabel',after:'detailPen'}]
      });
    }
    // The fit and the band gain share the middle beat's clock. Parseval
    // adds the missing band energy to the final error. At the tail tip,
    // interpolate the signed displacement before measuring its length.
    const before=scores.get(previousM),after=scores.get(m);
    const remaining=expr.sub(1,'gain');
    const derive={
      rms:expr.sqrt(expr.add(after.rms**2,expr.mul(before.rms**2-after.rms**2,remaining,remaining))),
      residual:expr.add(expr.mul(remaining,before.residual),expr.mul('gain',after.residual)),
      tail:expr.hypot(expr.x('residual'),expr.y('residual'))
    };
    step.beats=[
      {at:.21,params:{gain:0},derive,nodes:compare(previousM,cap,previousM,m)},
      {at:.67,params:{gain:1},derive,nodes:compare(m,cap,previousM,m)}
    ];
    step.expect.push(...checkBand(previousM,m));
    step.expect.push({target:'previousPen',at:[.21,.47,.67,1],distanceTo:'detailTarget',
      equals:5*C.s*before.tail,tolerance:.02});
    return step;
  };
  const finale=(t)=>[
    source(H,.13),rig(H,order.length,t),rainbow(t),nib('arm'+(order.length-1)),
    label('lastChapter',892,433,tr('FOURIER SERIES','푸리에 급수')),
    txt('last',886,527,tr('256 circles.','256개의 원.'),80,ink,{weight:800,tracking:-4,maxWidth:645}),
    txt('last2',886,622,tr('One hummingbird.','한 마리의 벌새.'),69,ink,{weight:800,tracking:-3.5,maxWidth:651}),
    numberText('lap',892,736,t*100,{size:34,weight:720,precision:0,fill:gold,suffix:'%'}),
    line('timeRule',1018,736,1496,736,lineStyle('$line',3)),
    line('elapsed',1018,736,1018+t*478,736,lineStyle(gold,4)),
    dot('timeDot',1018+t*478,736,7,gold)
  ];
  // Synchronize every section of the multicolor line to the same one-lap
  // clock as the articulated chain. Each section uses its own arc-length clock.
  const duration=18240;
  const timeline={tracks:sequence(parts,j=>{
    const i=Math.round(j*N/parts),end=Math.round((j+1)*N/parts);
    const from=duration*i/N,to=duration*end/N;
    return {target:['ink'+j,'haze'+j],channel:'draw',from,to,label:'Trace '+(j+1),
      ease:'linear',keys:clock(inked.slice(i,end+1),to-from,.75).map(([ms,v])=>[ms+from,v])};
  })};
  // At the final cutoff the approximation at t=0 is the end of arm 255.
  // Attach the pen there while everything is still in the comparison frame.
  const lastFit=fit(K,256);
  const ready=bridge(lastFit,{title:finalTitle,nodes:[finale(0),
    polyline('fit',route(H,order,2048),lineStyle(cyan,4.1,{opacity:0}))]},{
    duration:2000,beats:[{at:.25,keep:['original','fit','tailPen','question','chapter'],
      nodes:[rig(C,order.length,0,{quiet:true}),nib('arm'+(order.length-1))]}],
    expect:[{target:'nib2',at:.25,distanceTo:'tailPen',equals:0},
      {target:'nib2',at:[.5,.75,1],equals:t=>{
        // Compare the tip of the articulated rig to the direct complex sum
        // during the smooth reframe, even before the last arm is visible.
        const u=(t-.25)/.75,s=10*u**3-15*u**4+6*u**5;
        const p=at(0,order),end=H.pt(p);
        return C.pt(p).map((v,j)=>v+s*(end[j]-v));
      }},
      {target:'nib2',at:[.75,1],distanceTo:{target:'arm255',anchor:'end'},equals:0}],
    timeline:{tracks:[{target:['question','chapter'],to:420,label:'Clear the comparison'},
      {target:'tailPen',to:120,label:'Keep the attached pen'},
      {target:['fit','original'],label:'Frame the full stroke'},
      {target:'original',channel:'opacity',from:1080,label:'Dim the guide'}]}});
  const draw={title:finalTitle,duration,ease:'linear',timeline,nodes:finale(1),
    expect:[{target:'lap',at:.25,equals:25},{target:'lap',at:.75,equals:75},
      {target:'ink47',at:.75,visible:false},{target:'ink47',visible:true}]};
  return {title,lang:'en',languages:['en','ko'],appearance,scenes:[
    {id:'hummingbird',title:coverTitle,bare:true,steps:[cover]},
    {id:'turns',title:turnTag,bare:true,steps:[spin,add,sweep]},
    {id:'coefficients',title:fromData,bare:true,steps:[sample,unwind,undo]},
    {id:'accuracy',title:synthesis,bare:true,steps:[fit(24,64),fit(32,64),lastFit]},
    {id:'flight',title:finalTitle,bare:true,steps:[ready,draw]}
  ]};
};
