// Based on Hwan Heo, “From Flow Matching to Optimal Transport:
// A Physics-based View of Generative Models” (10 August 2025), sections 3–5, 7.
// The Gaussian shift, trajectories, action comparison and artwork below
// are a worked example created for this talk. No trained model or measured data.
// Build with htmaniml 1.2.1 or newer.
import {readFileSync} from 'node:fs';
const asset = name => new URL('./flow-matching/'+name,import.meta.url);
const tr = (en,ko) => ({en,ko});
const range = n => Array.from({length:n},(_,i)=>i);
const {PI,exp,sqrt,abs}=Math;
const along=(n,f)=>range(n+1).map(i=>f(i/n));
const lerp=(a,b,t)=>a+(b-a)*t;
const check=(yes,why)=>{if(!yes)throw Error(why)};

// Training: X0 = Z, X1 = 1 + W with Z,W independent standard normals.
// V and Xt are jointly normal. E[V]=1, Cov(V,Xt)=2t-1, Var(Xt)=s².
// The marginal ODE Y' = u(t,Y) gives Y(t)=t+s(t)Z. Its endpoint coupling
// (Z,1+Z) also gives a displacement interpolation B(t)=t+Z.
const s2=t=>(1-t)**2+t*t, s=t=>sqrt(s2(t));
const u=(t,x)=>1+(2*t-1)*(x-t)/s2(t);
const flow=(t,z)=>t+s(t)*z, ot=(t,z)=>t+z;
const chord=(t,z,w)=>lerp(z,1+w,t);
const action=1.5-PI/4;
const nCheck=4096;
const cost=range(nCheck).reduce((sum,i)=>{
  const t=(i+.5)/nCheck,d=(2*t-1)/s(t);
  return sum+(1+d*d)/(2*nCheck);
},0);
check(abs(cost-action)<1e-7,'Incorrect action');
for(const t of along(64,t=>t))for(const z of [-2,0,1,2]){
  const slope=(flow(t+1e-5,z)-flow(t-1e-5,z))/2e-5;
  check(abs(slope-u(t,flow(t,z)))<1e-7,'Incorrect velocity');
}
check(chord(.5,2,0)===chord(.5,0,2)&&u(.5,1.5)===1,'Incorrect crossing');

// Equally weighted normal quantiles give repeatable strands, with tails
// outside the drawing window omitted. The analytic law uses the full normal.
function quantile(p) {
  let a=-5,b=5;
  for(let j=0;j<28;j++){
    const x=(a+b)/2, k=1/(1+.2316419*abs(x));
    const tail=exp(-x*x/2)/sqrt(2*PI)*k*(.319381530+k*(-.356563782+k*(1.781477937+k*(-1.821255978+k*1.330274429))));
    if((x>0?1-tail:tail)<p)a=x; else b=x;
  }
  return (a+b)/2;
}
const qs=range(91).map(i=>quantile((i+1.5)/93));
const pairOrder=range(qs.length);
let seed=971;
for(let i=qs.length-1;i>0;i--){
  seed=seed*16807%2147483647;
  const j=Math.floor(seed/2147483647*(i+1));
  [pairOrder[i],pairOrder[j]]=[pairOrder[j],pairOrder[i]];
}

export default function({text,numberText,math,tex,line,polyline,circle,group,expr}) {
  const ink='$ink',muted='$muted',bg='$bg',light='$line',blue='$accent',hot='$accent2';
  const sea='#007c72',iris='#5947b8',medium='#7894ae',glow='#fbc1a2';
  const appearance={
    '$bg':['#fbfaf6','#0c1725'],'$ink':['#142644','#eef3fa'],
    '$muted':['#4d5f77','#b1c3da'],'$line':['#c7d4dd','#364761'],
    '$surface':['#edf3f7','#1c2d42'],'$accent':['#2859bc','#87b6ff'],
    '$accent2':['#ce4117','#ff9468'],[sea]:['#007c72','#54dfc5'],
    [iris]:['#6444ac','#bfacff'],[medium]:['#7a94ad','#6b89a8'],
    [glow]:['#f79256','#ffbd85']
  };
  const mid={align:'middle'},end={align:'end'};
  const T=(id,x,y,v,size=28,fill=ink,o={})=>text(id,x,y,v,{size,fill,weight:560,...o});
  const M=(id,x,y,v,size=39,fill=ink,o={})=>math(id,x,y,v,{size,fill,...o});
  const L=(id,a,b,c=light,w=2,o={})=>line(id,...a,...b,{stroke:c,strokeWidth:w,...o});
  const P=(id,p,c=blue,w=3,o={})=>polyline(id,p,{stroke:c,strokeWidth:w,...o});
  const dot=(id,p,r,c,o={})=>circle(id,...p,r,{fill:c,...o});
  const focus=(id,p,r=10,c=hot,o={})=>dot(id,p,r,c,{stroke:bg,strokeWidth:3,...o});
  const ring=(id,p,r,c=hot,o={})=>dot(id,p,r,'none',{stroke:c,strokeWidth:2.5,...o});
  const side=1048,sw=478;
  const head=(v,y=258,o={})=>T('hint',side,y,v,26,blue,{weight:750,maxWidth:sw,...o});
  const body=(v,y=612,o={})=>T('explain',side,y,v,28,muted,{lineHeight:41,maxWidth:sw,...o});
  const eq=(id,y,v,size=40,c=ink,o={})=>M(id,side,y,v,size,c,{maxWidth:sw,...o});
  const rule=(y=470)=>L('separator',[side,y],[1515,y]);
  const stop=(nodes,caption,duration=1350,opts={})=>({nodes,caption,duration,captionAt:.68,...opts});
  const scene=(id,k,name,title,steps)=>({id,title,eyebrow:tr('0'+k+'   /   '+name.en,'0'+k+'   /   '+name.ko),steps});
  // Horizontal position is always time. Spatial data have ONE dimension.
  const plot=[178,900,513,93],hero=[738,1468,507,130];
  const at=(t,x,a=plot)=>[lerp(a[0],a[1],t),a[2]-a[3]*x];
  const x=p=>at(p,0)[0];
  const trace=(z,trajectory=flow,a=plot)=>along(40,t=>at(t,trajectory(t,z),a));
  const target=(t,z)=>chord(t,z,0);
  const axes=(a=plot)=>[
    range(6).map(i=>{
      const v=i-2,y=at(0,v,a)[1];
      return [L('guide'+i,[a[0],y],[a[1],y],light,v===0?2:1,{dash:v===0?'8 6':'3 7',opacity:.75}),
        T('tick'+i,80,y,String(v).replace('-','−'),22,muted,mid)];
    }),
    M('axisX',80,182,'x',29,muted,mid),
    L('centerTime',[x(.5),206],[x(.5),728],light,1.5,{dash:'3 8'}),
    [0,.5,1].map((t,i)=>M('axisT'+i,x(t),765,['t=0',tex`t=\tfrac12`,'t=1'][i],27,muted,mid))
  ];
  function bell(t,zScale=1,a=plot,sign=1,name='pdf',c=blue,opacity=1){
    const p=along(68,q=>{
      const z=lerp(-2.42,2.42,q),[ax,ay]=at(t,t+z*zScale,a);
      return [ax+sign*(a===hero?87:71)*exp(-z*z/2)/zScale,ay];
    });
    const l=at(t,t-2.42*zScale,a),r=at(t,t+2.42*zScale,a);
    return [
      P(name+'Shade',[l,...p,r,l],'none',0,{fill:c,opacity:.105*opacity}),
      P(name,p,c,2.7,{opacity:.83*opacity}),
      L(name+'Spine',l,r,c,1.75,{opacity:.6*opacity}),
    ];
  }
  const ends=(a=plot,opacity=1)=>[bell(0,1,a,-1,'source',blue,opacity),bell(1,1,a,1,'goal',sea,opacity)];
  const base=(opacity=.8)=>[axes(),ends(plot,opacity)];
  const clock=(t,c=hot)=>[
    L('timeStem',[x(t),214],[x(t),727],c,1.8,{dash:'4 7',opacity:.46}),
    dot('timePoint',[x(t),727],5,c)
  ];
  const valueTime=t=>[M('timeL',side,342,'t=',36,muted),
    numberText('timeR',side+72,342,t,{precision:2,weight:660,size:35,fill:ink})];
  const trailColor=z=>z<-.7?iris:z<.36?blue:sea;
  // Cover and ending use time-staggered marks to expose whole trajectories,
  // not a simultaneous sample from one time slice.
  const art=(training=false,ending=false,a=hero)=>[
    ends(a),
    qs.map((z,i)=>{
      const path=training?((t,v)=>chord(t,v,qs[pairOrder[i]])):flow;
      const t=((i*37+11)%97)/96;
      return [P('stream'+i,trace(z,path,a),trailColor(z),1.85,{opacity:training?.30:.40}),
        dot('phase'+i,at(t,path(t,z),a),i%5?3.9:5.7,trailColor(z),{opacity:.91,...(ending?{delay:.72}:{})})];
    }),
    ending&&P('sampleRoute',trace(2,ot,a),sea,3.5,{dash:'10 9'}),
    P(ending?'oldArc':'sampleRoute',trace(2,training?target:flow,a),hot,6.5),
    range(9).map(i=>focus(ending?(i===0?'origin':i===8?'bead0':'bead'+i):'bead'+i,
      at(i/8,(training?target:flow)(i/8,2),a),i===0||i===8?12:7,hot,{strokeWidth:2})),
  ];
  const credit=T('credit',85,798,tr('Based on Hwan Heo’s article  ·  August 2025','Hwan Heo의 글을 바탕으로 구성  ·  2025년 8월'),22,muted,{maxWidth:570});
  function cover(training=false,close=false){
    return [
      art(training,close),
      T('overline',86,98,close?tr('FROM FLOW MATCHING TO OPTIMAL TRANSPORT','플로우 매칭에서 최적 수송까지'):tr('GENERATIVE MODELS','생성 모델'),21,blue,{tracking:close?1.5:3,weight:770,maxWidth:558}),
      T('feature',80,313,close?tr('Why it\nbends','경로가\n휘는 이유'):tr('Flow\nmatching','플로우\n매칭'),102,ink,
        {weight:800,tracking:-4,lineHeight:109,maxWidth:566}),
      L('shortRule',[88,481],[173,481],hot,6),
      T('question',86,586,close?
        tr('Each step follows a local mean.\nThat direction can change.','매 순간 그 위치에서의 평균 속도를\n따라가므로 방향이 바뀔 수 있습니다.'):
        training?tr('Every training pair gives us\na straight line.','학습에 쓰는 각 쌍은\n직선으로 이어집니다.'):
        tr('If every training path is straight,\nwhy does the sample turn?','직선 경로로 학습했는데\n왜 샘플의 궤적은 휠까요?'),
        34,muted,{lineHeight:51,maxWidth:530}),
      close&&[L('optLine',[88,693],[142,693],sea,3.5,{dash:'10 9'}),
        T('optKey',164,693,tr('Optimal pairing for this shift','이 분포 이동의 최적 결합'),24,sea,{maxWidth:437})],
      credit
    ];
  }
  const intro={id:'puzzle',title:tr('Flow matching','플로우 매칭'),bare:true,steps:[
    {nodes:cover()},{duration:2100,nodes:cover(true)}
  ]};

  // Keep the support, retract the training example to t=0, then reveal
  // both labels at an identical (time, position) in the next chapter.
  const pairA=(draw=1,opacity=1)=>[
    P('sampleRoute',trace(2,target),hot,5.5,{opacity,draw}),
    focus('bead0',at(0,2),11,hot,{opacity}),
    focus('bead8',at(1,1),11,hot,{opacity})
  ];
  const pairB=(draw=1,opacity=1)=>[
    P('partner',[at(0,0),at(1,3)],iris,5.5,{draw,opacity}),
    focus('other0',at(0,0),11,iris,{opacity}),
    focus('other1',at(1,3),11,iris,{opacity})
  ];
  const meet=at(.5,1.5);
  const point=()=>[ring('meeting',meet,22,ink),focus('meetDot',meet,9,ink)];
  const trained=[head(tr('One training pair','하나의 학습 쌍')),
    eq('parameters',342,tex`X_0=2,\quad X_1=1`,40,hot)];
  const law=[head(tr('A one-dimensional example','1차원 예제')),
    eq('sourceEq',342,tex`X_0=Z\sim\mathcal N(0,1)`,37,blue),
    eq('destEq',418,tex`X_1=1+W\sim\mathcal N(1,1)`,37,sea),
    rule(492),body(tr('Draw the endpoints independently.\nThe target bell sits one unit higher.','두 끝점을 독립적으로 뽑습니다.\n목표 분포는 한 칸 위에 있습니다.'),598)];
  const training=scene('pairs',1,tr('RECTIFIED FLOW','정류 흐름'),tr('Which velocity does a pair teach?','학습 쌍이 알려 주는 속도는?'),[
    stop([base(1),pairA(0),law],tr('Our goal is to move the blue distribution to the green one. Time runs right and height gives the sample value.','파란 분포를 초록 분포로 옮기는 것이 목표입니다. 가로축은 시간, 세로축은 샘플 값입니다.'),2050,
      {beats:[{at:.63,nodes:[base(1),pairA(1)]}]}),
    stop([base(),pairA(),trained,eq('lineEq',426,tex`X_t=(1-t)X_0+tX_1`,38),rule(501),
      eq('slopeEq',578,tex`V=X_1-X_0=-1`,39,hot),
      body(tr('The slope stays constant.','기울기는 일정합니다.'),676),
      focus('tracer',at(1,1),13,hot,{follow:'sampleRoute'})],
      tr('For this pair, every training time gives the same velocity label.','이 쌍에서는 어느 시각을 골라도 정답 속도가 같습니다.'),1820,
      {timeline:{cues:{land:1190},tracks:[{target:'sampleRoute',channel:'draw',to:'land'},{target:'slopeEq',from:'land',to:1760}]}}),
    stop([base(),pairA(),pairB(),clock(.5,ink),point(),head(tr('Two possible pairs','가능한 두 쌍')),
      eq('parameters',342,tex`2\longrightarrow 1\quad (V=-1)`,38,hot,{morph:false}),
      eq('parametersB',427,tex`0\longrightarrow 3\quad (V=+3)`,38,iris),rule(500),
      eq('meetingEq',585,tex`t=\tfrac12,\qquad X_t=1.5`,38),
      body(tr('Which label should we predict?','어느 속도를 예측해야 할까요?'),681)],
      tr('At the crossing, the network sees the same time and value for both pairs.','교점에서는 두 쌍이 신경망에 똑같은 시간과 위치를 입력합니다.'),1950,
      {beats:[{at:.23,nodes:[base(),pairA(),pairB(0),trained]},{at:.72,nodes:[base(),pairA(),pairB(),trained]}]})
  ]);

  // A slope in this space-time diagram is a velocity. Conditional on the
  // midpoint x=1.5, V has law N(1,2), independent of the midpoint. Thus
  // +3 and −1 are one symmetric example, not the entire population.
  const vector=(id,t,y,v,dt,c,w=4,o={})=>L(id,at(t,y),at(t+dt,y+dt*v),c,w,{arrow:true,...o});
  const twins=(dim=false)=>[pairA(1,.32),pairB(1,.32),
    vector('down',.5,1.5,-1,.345,hot,5.5,{opacity:dim?.46:1}),
    vector('up',.5,1.5,3,.345,iris,5.5,{opacity:dim?.46:1})];
  const fan=()=>range(19).map(i=>{
    const v=1+sqrt(2)*quantile((i+.5)/19);
    return vector('candidate'+i,.5,1.5,v,.345,medium,2.2,{opacity:.52});
  });
  const average=(dt=.345)=>vector('meanArrow',.5,1.5,1,dt,blue,6.5);
  const vEq=tex`u_t(x)=\mathbb E[V\mid X_t=x]`;
  const avgFrame=(population=false)=>[base(),clock(.5,ink),population&&fan(),twins(true),average(),point()];
  // Enlarge the displacement triangle without changing either slope.
  // Each arrow spans the same time interval. In this magnified view the
  // magnification is the same on both axes, preserving apparent slopes.
  const tip=v=>[808,525-(808-176)*plot[3]*v/(plot[1]-plot[0])];
  const closeUp=(showMean=false)=>[
    L('zeroRay',[176,525],tip(0),medium,2,{dash:'6 9'}),
    L('drop',tip(3),tip(-1),medium,2.5,{dash:'4 7'}),
    L('down',[176,525],tip(-1),hot,5.5,{arrow:true}),
    L('up',[176,525],tip(3),iris,5.5,{arrow:true}),
    M('low',855,tip(-1)[1],'-1',37,hot),
    M('high',855,tip(3)[1],'+3',37,iris),
    T('equalTime',492,701,tr('Same time interval','같은 시간 간격'),25,muted,mid),
    L('timespan',[176,662],[808,662],medium,2),
    [176,808].map((a,j)=>L('dt'+j,[a,652],[a,672],medium,2)),
    showMean&&[
      L('meanArrow',[176,525],tip(1),blue,6.5,{arrow:true}),
      M('midLabel',855,tip(1)[1],'+1',37,blue),
      [2,0].map((v,j)=>L('midMark'+j,[797,tip(v)[1]],[819,tip(v)[1]],ink,2.5))
    ],
    ring('meeting',[176,525],23,ink),focus('meetDot',[176,525],10,ink)
  ];
  const crossing=[head(tr('Two equally likely labels','확률이 같은 두 속도')),
    eq('meetingEq',334,tex`t=\tfrac12,\qquad X_t=1.5`,38)];
  const fit=[crossing,eq('risk',438,tex`L(w)=\frac{(w+1)^2+(w-3)^2}{2}`,34),rule(537)];
  const twoPredictions=(low,high)=>[
    L('meanArrow',[176,525],tip(low),blue,6.5,{arrow:true}),
    L('meanCopy',[176,525],tip(high),blue,6.5,{arrow:true})
  ];
  // Keep both predicted slopes symmetric about their optimum as they move.
  // With equal time intervals their tips must meet at the gap's midpoint.
  const avg=scene('regression',2,tr('CONDITIONAL FLOW MATCHING','조건부 플로우 매칭'),tr('One input, two velocity labels','입력 하나에 속도가 두 개라면?'),[
    stop([closeUp(),fit,
      body(tr('Use one prediction for both.\nHow can we minimize the error?','두 속도에 같은 예측값을 씁니다.\n오차를 어떻게 줄일 수 있을까요?'),638)],
      tr('Zoom in on two arrows at the crossing. For now, give each velocity equal weight.','교점의 두 화살표를 확대해 봅시다. 우선 두 속도에 같은 가중치를 줍니다.'),2180,
      {beats:[{at:.32,nodes:[base(),clock(.5,ink),twins(),point(),crossing]}],
       timeline:{tracks:[
         {target:['down','up','meeting','meetDot'],to:965,label:'Magnify the two slopes together'},
         {target:['low','high','timespan','dt0','dt1','drop','zeroRay','equalTime'],from:755,to:1110,label:'Compare equal time spans'},
         {target:['risk','separator','explain'],from:1020,label:'Predict one slope for both'}
       ]},expect:[
         {target:'risk',at:.6,visible:false},{target:'risk',after:'equalTime'},
         {target:'meetDot',at:.32,equals:meet},
         ...['up','down'].map(target=>({target,anchor:'start',at:[.34,.56,.81],distanceTo:'meetDot',equals:0}))
       ]}),
    stop([closeUp(true),head(tr('Two equally likely labels','확률이 같은 두 속도')),
      eq('meetingEq',334,tex`t=\tfrac12,\qquad X_t=1.5`,38),
      eq('risk',438,tex`L(w)=(w-1)^2+4`,38,ink,{morph:'groups'}),
      rule(537),eq('optimum',630,tex`w^*=\frac{-1+3}{2}=1`,40,blue)],
      tr('The blue arrow bisects the gap. Its slope minimizes the mean squared error.','파란 화살표는 두 끝점의 한가운데를 가리킵니다. 이 기울기에서 평균 제곱 오차가 최소가 됩니다.'),2020,
      {captionAt:.84,beats:[
         {at:.17,nodes:[closeUp(),fit,twoPredictions(-1,3)]},
         {at:.61,nodes:[closeUp(),fit,twoPredictions(1,1)]}
       ],timeline:{tracks:[
         {target:['midMark0','midMark1','midLabel'],to:295,label:'Mark the midpoint'},
         {target:'risk',from:85,to:525,label:'Complete the square'},
         {target:'optimum',from:325,to:608,label:'Read the minimizing slope'}
       ]},expect:[
         {target:'meanArrow',anchor:'end',at:.39,equals:tip(0)},
         {target:'meanCopy',anchor:'end',at:.39,equals:tip(2)},
         {target:'meanArrow',anchor:'end',at:.61,distanceTo:{target:'meanCopy',anchor:'end'},equals:0},
         {target:'midLabel',at:.61,visible:false},{target:'optimum',after:'midLabel'},
         {target:'@caption',after:'optimum'}
       ]}),
    stop([avgFrame(true),head(tr('All pairs through this point','이 점을 지나는 모든 쌍')),
      eq('distribution',348,tex`V\mid X_{1/2}=1.5\ \sim\ \mathcal N(1,2)`,35),
      eq('mean',447,tex`u_{1/2}(1.5)=1`,42,blue),
      rule(533),body(tr('At halfway, swapping the two\nnoise draws reflects the velocity\nabout 1. The mean stays at 1.','중간 시각에 두 잡음을 맞바꾸면\n속도가 1을 중심으로 대칭이 됩니다.\n평균은 여전히 1입니다.'),640)],
      tr('The full Gaussian example gives a continuum of slopes. The highlighted pair is symmetric around the mean.','가우스 예제에는 무수히 많은 기울기가 있습니다. 강조한 두 기울기는 평균을 중심으로 대칭입니다.'),2480,
      {captionAt:.82,beats:[{at:.52,nodes:[avgFrame(),crossing,
        eq('optimum',630,tex`w^*=\frac{-1+3}{2}=1`,40,blue)]}],
       timeline:{tracks:[
         // Reveal equal quantiles on opposite sides of the same blue arrow.
         ...range(10).map(j=>({target:j?['candidate'+(9-j),'candidate'+(9+j)]:'candidate9',
           from:48*j,duration:300,label:'Symmetric conditional slopes'})),
         {target:['distribution','separator'],from:330,to:805,label:'Conditional law'},
         {target:['mean','explain'],from:730,label:'Recover the same mean'}
       ]},expect:[
         {target:'meetDot',at:[.52,1],equals:meet},
         {target:'meanArrow',anchor:'start',at:[.18,.32,.45,.52],distanceTo:'meetDot',equals:0},
         {target:'candidate0',at:.52,visible:false},{target:'mean',after:'distribution'}
       ]}),
    stop([avgFrame(true),head(tr('Population regression','모집단에서의 회귀')),
      eq('objective',345,tex`\min_\theta\ \mathbb E\!\left[(v_\theta(X_t,t)-V)^2\right]`,35),
      eq('mean',465,vEq,38,blue,{morph:false}),rule(551),
      body(tr('An ideal predictor returns the\nconditional mean at each input.','이상적인 예측기는 각 입력에서\n조건부 평균을 출력합니다.'),649)],
      tr('Training supplies individual slopes. Squared loss selects their conditional mean at a given time and value.','학습에서는 개별 기울기를 줍니다. 제곱 오차를 최소화하면 주어진 시간과 위치에서의 조건부 평균을 얻습니다.'),1440,
      {title:tr('What does the network learn?','신경망은 무엇을 배울까요?')})
  ]);

  const field=(mode='all',opacity=.68)=>{
    const ts=range(11).map(i=>i/10);
    return ts.map((t,i)=>(mode==='all'||i===5)&&group('column'+i,range(11).map(j=>{
      const y=-2+j*.5, v=u(t,y), dt=.063;
      return vector('field'+i+'_'+j,t-dt/2,y-dt*v/2,v,dt,i===5?blue:medium,2.35,{opacity});
    })));
  };
  const sigma=tex`s_t^2=(1-t)^2+t^2`;
  const meanslope=tex`u_t(x)=1+\frac{2t-1}{s_t^2}(x-t)`;
  const analytic=[head(tr('Independent Gaussian endpoints','독립인 가우스 분포의 두 끝점')),
    eq('sigma',332,sigma,36),
    eq('cov',420,tex`\operatorname{Cov}(V,X_t)=2t-1`,33),
    rule(505),eq('mean',600,meanslope,35,blue,{morph:false})];
  // The forecast starts at the tip of the very first velocity arrow.
  // Its ring follows that tip out to t=1, then stays for the ODE comparison.
  const initial=(draw=1)=>[
    P('initialLine',[at(0,2),at(1,1)],hot,3.5,{dash:'10 10',opacity:.55,draw}),
    ring('badEnd',at(1,1),11,hot,{follow:'initialLine',opacity:draw===1?1:0})];
  const fieldScene=scene('velocity',3,tr('THE VELOCITY FIELD','속도장'),tr('What happens away from the crossing?','교점 밖에서는 어떻게 될까요?'),[
    stop([base(),field('half',.95),average(),point(),head(tr('Halfway through training paths','각 학습 경로의 중간 시각')),
      eq('mean',348,vEq,38,blue),eq('halfEq',451,tex`u_{1/2}(x)=1`,41,blue),rule(533),
      body(tr('At this time, the mean slope\nis the same at every height.','이 시각에는 어느 높이에서나\n평균 기울기가 같습니다.'),634)],
      tr('The midpoint depends on the sum of two independent Gaussian draws. Their difference is independent of that sum.','중간 위치는 두 독립 가우스 표본의 합으로 정해집니다. 두 표본의 차는 그 합과 독립입니다.'),1550),
    stop([base(),field('half',.5),bell(.5,s(.5),plot,1,'slice',blue),point(),
      head(tr('The intermediate distribution','중간 시각의 분포')),
      eq('mixed',335,tex`X_t=(1-t)X_0+tX_1`,36),eq('law',424,tex`X_t\sim\mathcal N(t,s_t^2)`,37,blue),
      eq('sigma',508,sigma,36),rule(568),eq('midVar',652,tex`s_{1/2}^2=\tfrac14+\tfrac14=\tfrac12`,36,blue)],
      tr('The weighted independent noises add in variance. The middle bell is narrower than either endpoint.','두 독립 잡음에 가중치를 곱한 뒤 분산을 더하면 중간 분포의 폭이 양 끝보다 좁아집니다.'),1580,
      {title:tr('The cloud narrows halfway','중간에서 분포가 좁아집니다')}),
    stop([base(),field('all',.8),point(),analytic,
      body(tr('Gaussian regression gives this field.','가우스 회귀로 구한 속도장입니다.'),717,{size:24})],
      tr('The correction to slope 1 is the covariance divided by the variance, times the distance from the mean.','공분산을 분산으로 나눈 뒤 평균에서 벗어난 값에 곱합니다. 이만큼 기울기 1을 보정합니다.'),2100,
      {title:tr('The mean slope changes with time and position','시간과 위치에 따라 평균 기울기가 달라집니다'),
       timeline:{tracks:[...[4,6,3,7,2,8,1,9,0,10].map((k,i)=>({target:'$column'+k,from:100+93*i,to:865+93*i})),
         {target:'mean',from:990,to:2000}]}}),
    stop([base(),field('all',.55),clock(0),initial(.2),vector('slope',0,2,-1,.20,hot,6),
      focus('bead0',at(0,2),12),head(tr('Start from the orange sample','주황색 샘플에서 출발')),
      eq('mean',366,meanslope,35,blue),rule(460),
      eq('u0',548,tex`u_0(2)=1-2=-1`,41,hot),
      body(tr('How far can we trust\nthis first direction?','처음 방향을 어디까지\n따라가도 될까요?'),673)],
      tr('The first arrow happens to agree with our original training pair.','첫 화살표는 우연히 처음 본 학습 쌍과 방향이 같습니다.'),1380,
      {title:tr('Back to the sample at 2','값이 2인 샘플로 돌아가 봅시다')})
  ]);

  // For each sweep the tracer and its tangent share exactly the last
  // point of the growing polyline, including between authored poses.
  const odeEq=tex`\dot Y_t=u_t(Y_t)`;
  const answerEq=tex`Y_t=t+2s_t`;
  // A single clock drives the whole sweep. The 41 vertices describe space,
  // so changing the speed never requires another drawing of the scene.
  const {add,sub,mul,div}=expr;
  const project=(t,y)=>[add(plot[0],mul(plot[1]-plot[0],t)),sub(plot[2],mul(plot[3],y))];
  const widthAt=t=>expr.sqrt(add(expr.pow(sub(1,t),2),mul(t,t)));
  const sampleAt=(t,width=widthAt(t))=>project(t,add(t,mul(2,width)));
  const derive={
    width:widthAt('t'),point:sampleAt('t','width'),
    velocity:add(1,div(mul(2,sub(mul(2,'t'),1)),'width'))
  };
  const level=k=>project('t',add('t',mul(k,'width')));
  const segment=(id,from,to,c,w,o)=>L(id,[0,0],[0,0],c,w,{...o,bind:{from,to}});
  const measure=[
    L('meanPath',at(0,0),at(1,1),blue,2.5,{dash:'3 7',opacity:.82}),
    segment('distance',level(0),'point',sea,3.5),
    [0,1,2].map(k=>segment('distanceTick'+k,sub(level(k),[11,0]),add(level(k),[11,0]),sea,3.5)),
    [0,1].map(j=>M('spread'+j,0,0,'s_t',26,sea,{bind:{position:add(level(j+.5),[23,0])}}))
  ];
  // Slide the arrow along its tangent to keep the tip inside the plot.
  const tangent=d=>add('point',mul(d,[plot[1]-plot[0],mul(-plot[3],'velocity')]));
  const [stem,timePoint]=clock(0),[timeLabel,timeNumber]=valueTime(0);
  const sampleNodes=[base(.7),field('all',.37),initial(),
    {...stem,bind:{x1:expr.x('point'),x2:expr.x('point')}},{...timePoint,bind:{x:expr.x('point')}},
    measure,
    P('sampleRoute',[],hot,5.5,{bind:{points:along(40,q=>q===1?'point':sampleAt(mul(q,'t')))}}),
    ring('origin',at(0,2),10,hot),
    segment('slope',tangent(mul(-.135,'t')),tangent(mul(.135,sub(1,'t'))),hot,6,{arrow:true}),
    focus('bead0',[0,0],12,hot,{bind:{position:'point'}}),
    head(tr('Follow the current velocity','현재 위치의 속도를 따라가면')),
    timeLabel,{...timeNumber,bind:{number:'t'}},
    eq('ode',426,odeEq,42,blue),rule(496),eq('solution',577,answerEq,42,hot)
  ];
  const odeScene=scene('sample',4,tr('SAMPLING THE ODE','ODE 샘플링'),tr('Where does one Euler step land?','오일러 방법으로 한 번에 가면?'),[
    stop([base(.7),field('all',.46),initial(),vector('slope',0,2,-1,.20,hot,6),
      focus('bead0',at(0,2),12),head(tr('One step of length 1','시간 간격이 1인 한 걸음')),
      eq('u0',347,tex`u_0(2)=-1`,42,hot),eq('euler',440,tex`2+1\cdot(-1)=1`,41,hot),
      rule(526),body(tr('Extending this first arrow\nleads to the old training partner.','처음 화살표를 그대로 연장하면\n처음 학습 쌍의 끝점에 닿습니다.'),627)],
      tr('This is a numerical prediction. Can the velocity stay fixed for the entire trip?','한 걸음으로 계산한 예측값입니다. 이동하는 동안 속도는 계속 같을까요?'),2050,{
        captionAt:.84,timeline:{cues:{land:1180},tracks:[
          {target:'badEnd',to:330,label:'Pick up the first arrow'},
          {target:'initialLine',channel:'draw',from:110,to:'land',label:'Extend a single Euler step'},
          {target:'euler',from:'land',to:1530,label:'Read the prediction'},
          {target:'explain',from:1370,to:1750}
        ]},expect:[
          {target:'initialLine',anchor:'end',distanceTo:'badEnd',at:[.19,.35,.51,.72],equals:0},
          {target:'badEnd',at:.58,equals:[900,420]},{target:'euler',contains:'=1',afterDraw:'initialLine'},
          {target:'@caption',after:'euler'}
        ]}),
    stop([base(.7),field('all',.37),initial(),clock(0),measure,
      vector('slope',0,2,-1,.135,hot,6),focus('bead0',at(0,2),12),
      head(tr('Measure from the blue mean line','파란 평균선에서 거리 재기'),231),
      eq('ds',314,tex`\dot s_t=\frac{2t-1}{s_t}`,34),
      eq('ode',428,tex`\dot Y_t=1+\frac{\dot s_t}{s_t}(Y_t-t)`,36,blue,{morph:false}),
      rule(526),eq('ratio',610,tex`\frac{d}{dt}\!\left(\frac{Y_t-t}{s_t}\right)=0`,37,sea),
      body(tr('The standardized distance is fixed.','표준편차 단위로 잰 거리가 일정합니다.'),717,{size:24})],
      tr('Rewrite the velocity using the changing standard deviation. The sample starts two standard deviations above the mean.','표준편차의 변화율로 속도를 다시 씁니다. 샘플은 평균보다 표준편차의 두 배만큼 높은 곳에서 출발합니다.'),1710,
      {params:{t:0},derive,title:tr('How far above the mean is our sample?','샘플은 평균에서 얼마나 떨어져 있을까요?'),
       timeline:{tracks:[{target:['ds','ode'],from:360,to:1060,stagger:175,label:'Rewrite the velocity'},
         {target:'ratio',from:875,to:1550,label:'Hold the standardized distance'}]}}),
    stop([sampleNodes,body(tr('The sample stays two standard\ndeviations above the mean.','샘플은 평균보다 표준편차의\n두 배만큼 위에 있습니다.'),686)],
      tr('The orange dashed line keeps the one-step prediction visible. The solid path follows the field at every instant.','주황색 점선은 한 걸음 예측입니다. 실선은 매 순간 현재 위치에서 속도를 다시 구해 따라갑니다.'),1370,
      {params:{t:0},derive,title:tr('Read a fresh arrow at each position','위치가 바뀔 때마다 새 화살표를 읽습니다')}),
    ...[.25,.5,1].map((t,i)=>{
      const titles=[tr('The initial fall slows down','처음의 내리막이 완만해집니다'),
        tr('Halfway, the sample is already climbing','절반이 지났을 때 이미 올라가고 있습니다'),
        tr('The flow ends at 3','흐름은 3에서 끝납니다')];
      const captions=[tr('The field changes as we move. At one quarter of the way, the downward velocity is already close to zero.','위치에 따라 속도장이 달라집니다. 4분의 1 지점에 이르면 내려가는 속도가 거의 0이 됩니다.'),
        tr('Every arrow in this middle column has slope 1, including the arrow on our trajectory.','중간 열에서는 우리 궤적 위의 화살표를 포함해 모든 화살표의 기울기가 1입니다.'),
        tr('The exact ODE finishes two units above the one-step prediction. It never had to keep the original partner.','정확한 ODE 해는 한 걸음 예측보다 두 칸 위에서 끝납니다. 처음 학습 쌍의 끝점에 도착할 필요는 없습니다.')];
      const reading=[tex`u_{1/4}(Y_{1/4})\approx -0.265`,tex`Y_{1/2}=\tfrac12+\sqrt2`,tex`Y_1=1+2=3`][i];
      const duration=i===2?2800:1880;
      const times=[.17,.5,.83],modelTime=q=>lerp([0,.25,.5][i],t,q);
      return stop([sampleNodes,eq('reading'+i,687,reading,35,hot,{delay:.8})],
        captions[i],duration,{params:{t},derive,title:titles[i],ease:'linear',captionAt:.74,
          expect:[
            {target:'bead0',at:times,equals:q=>at(modelTime(q),flow(modelTime(q),2)),tolerance:.05},
            {target:'sampleRoute',anchor:'end',at:times,distanceTo:'bead0',equals:0,tolerance:.05},
            {target:'timeR',at:times,equals:modelTime,tolerance:.005}
          ],
          timeline:{tracks:[
            {target:'@param.t',label:'Model time'},
            {target:i?'reading'+(i-1):'explain',to:duration*.12},
            {target:'@title',keys:[[220,.5],['end-380',.5]]}
          ]}});
    })
  ]);

  // A moving cross section of the same scalar flow. For each selected
  // quantile, the pen and the final vertex use the identical time sample.
  const population=tex`Y_t=t+s_t Z`;
  const lawEq=tex`Y_t\sim\mathcal N(t,s_t^2)`;
  // Every stream, its endpoint and the density use the same moving time.
  const through=(z,n)=>along(n,q=>{
    if(q===1)return level(z);
    const u=mul(q,'t');
    return project(u,add(u,mul(z,widthAt(u))));
  });
  const density=along(68,q=>{
    const z=lerp(-2.42,2.42,q);
    return add(level(z),[div(71*exp(-z*z/2),'width'),0]);
  });
  const lo=level(-2.42),hi=level(2.42);
  function sweep(){
    const fade=expr.min(1,mul(10,'t'),mul(10,sub(1,'t')));
    const rider=(id,points,width,opacity,fill='none')=>P(id,[],blue,width,
      {fill,bind:{points,opacity:mul(.96*opacity,fade)}});
    return [
      base(.60),
      rider('riderShade',[lo,...density,hi,lo],0,.105,blue),
      rider('rider',density,2.7,.83),
      L('riderSpine',[0,0],[0,0],blue,1.75,{bind:{from:lo,to:hi,opacity:mul(.576,fade)}}),
      qs.map((z,i)=>i%2===0&&[
        P('stream'+i,[],trailColor(z),1.85,{opacity:.47,bind:{points:through(z,22)}}),
        dot('spark'+i,[0,0],3.7,trailColor(z),{opacity:.85,bind:{position:level(z)}})]),
      P('sampleRoute',[],hot,5,{bind:{points:through(2,40)}}),
      ring('origin',at(0,2),10),focus('bead0',[0,0],12,hot,{bind:{position:'point'}}),
      head(tr('Move every starting value','모든 시작값을 옮기면')),
      timeLabel,{...timeNumber,bind:{number:'t'}},eq('solution',428,population,41,hot),
      eq('zLaw',501,tex`Z\sim\mathcal N(0,1)`,34),
      rule(561),eq('checkLaw',640,lawEq,37,blue)
    ];
  }
  const sweepAt=t=>({params:{t},derive,ease:'linear',captionAt:.84,timeline:{tracks:[
    {target:'@param.t',label:'Advance the whole distribution'},
    {target:t===.5?'halfLaw':'endLaw',from:2050,to:2410,label:'Read the arriving distribution'},
    {target:'@title',from:1460,to:2350,label:'Compare widths'},
    ...(t===1?[{target:'halfLaw',to:320}]:[])
  ]},expect:[
    {target:'bead0',at:[.1,.31,.5,.73,.9,1],equals:q=>{
      const u=t-.5*(1-q);
      return [178+722*u,513-93*(u+2*Math.hypot(u,1-u))];
    },tolerance:.05},
    {target:'sampleRoute',anchor:'end',distanceTo:'bead0',equals:0,at:[.17,.54,.91],tolerance:.05}
  ]});
  // Reverse the actual solution, including its time reading, until the
  // starting distribution can release all the other quantiles with it.
  const rewind=sampleNodes.flat(Infinity).filter(n=>n&&/^(guide|tick|axis|source|goal|centerTime|time|origin|bead0|sampleRoute|solution)/.test(n.id));
  const cohort=scene('marginals',5,tr('PROBABILITY FLOW','확률 흐름'),tr('What happens to the other samples?','다른 샘플들은 어떻게 될까요?'),[
    stop(sweep(),tr('Start again with a whole bell of samples. Each dot marks a representative quantile.','종 모양 분포 전체에서 다시 출발합니다. 각 점은 분포의 한 분위수를 나타냅니다.'),2200,
      {params:{t:0},derive,carryParams:['t'],captionAt:.8,beats:[{at:.68,nodes:rewind,
        timeline:{tracks:[{target:'@param.t',from:220,to:1430,ease:'linear',label:'Run the same solution backward'}]}}],
        expect:[
          {target:'timeR',at:825/2200,equals:.5},
          {target:'bead0',at:825/2200,equals:[539,513-93*(.5+Math.SQRT2)],tolerance:.05},
          {target:'sampleRoute',anchor:'end',distanceTo:'bead0',at:[.19,.37,.55],equals:0,tolerance:.05},
          {target:'bead0',at:.68,equals:[178,327]}
        ]}),
    stop([sweep(),eq('halfLaw',724,tex`Y_{1/2}\sim\mathcal N(\tfrac12,\tfrac12)`,30,blue)],
      tr('The particles keep their order as the distribution contracts. Its midpoint variance is exactly one half.','분포가 좁아지는 동안 입자의 순서는 유지됩니다. 중간 시각의 분산은 정확히 절반입니다.'),2440,
      {title:tr('The same narrowing appears in the flow','흐름의 분포도 똑같이 좁아집니다'),...sweepAt(.5)}),
    stop([sweep(),eq('endLaw',724,tex`Y_1\sim\mathcal N(1,1)`,30,sea)],
      tr('The orange sample ends at 3. Together, the samples reproduce the target distribution.','주황색 샘플은 3에 도착하고, 샘플 전체는 목표 분포를 이룹니다.'),2440,
      {title:tr('The cloud regains its width','분포의 폭이 원래대로 돌아옵니다'),...sweepAt(1)}),
    stop([base(),bundle('flow'),head(tr('At every time','모든 시각에서')),
      eq('sameLaw',345,tex`Y_t\overset{d}{=} X_t`,46,blue),
      eq('checkLaw',434,lawEq,36),rule(508),
      eq('pde',583,tex`\partial_t p_t+\partial_x(p_t u_t)=0`,32,sea),
      body(tr('The field carries the same density\nas the straight training paths.','이 속도장은 직선 학습 경로와\n같은 확률 밀도를 운반합니다.'),690)],
      tr('The continuity equation expresses conservation of probability. Many sets of paths can share these time slices.','연속 방정식은 확률 보존을 나타냅니다. 서로 다른 경로들도 매 시각 같은 분포를 만들 수 있습니다.'),1570,
      {title:tr('The distributions agree at every time','매 시각 두 분포가 일치합니다')})
  ]);

  // The Gaussian interpolation has 1/2 E[V²] = 3/2 along training
  // chords. Along ODE trajectories use s'² = 2 − 1/s² instead:
  // A = 1/2 ∫(1+s'²)dt = 3/2 − π/4. Jensen bounds all feasible flows.
  function bundle(mode,ghost=false){
    const path=mode==='ot'?ot:mode==='flow'?flow:target;
    return [
      qs.map((z,i)=>{
        const fn=mode==='pairs'?((t,v)=>chord(t,v,qs[pairOrder[i]])):path;
        return [P('stream'+i,trace(z,fn),trailColor(z),1.75,{opacity:mode==='pairs'?.235:.33}),
          dot('spark'+i,at(1,fn(1,z)),3.35,trailColor(z),{opacity:.8})];
      }),
      ghost&&P('oldArc',trace(2),hot,3.5,{dash:'9 9',opacity:.55}),
      P('sampleRoute',trace(2,path),hot,5.7),
      ring('origin',at(0,2),10),focus('bead0',at(1,path(1,2)),12)
    ];
  }
  const energy=tex`\mathcal A=\frac12\int_0^1\mathbb E[\dot Q_t^{\,2}]\,dt`;
  const quantities=[1.5,action,.5];
  const names=[tr('Independent pairs','독립인 쌍'),tr('Mean velocity field','평균 속도장'),tr('Optimal transport','최적 수송')];
  const bar=(i,draw)=>P('bar'+i,[[side,566+77*i],[side+469*quantities[i]/1.5,566+77*i]],[muted,blue,sea][i],9,{draw});
  function bars(n){
    return range(n).map(i=>{
      const y=540+77*i,c=[muted,blue,sea][i],v=quantities[i];
      return [T('barName'+i,side,y,names[i],23,c,{weight:650}),
        T('barVal'+i,1517,y,v.toFixed(3),23,c,{...end,weight:740}),
        L('barBack'+i,[side,y+26],[1517,y+26],light,8),
        bar(i,1)];
    });
  }
  // An empty trace establishes the origin of each bar. Never interpolate
  // an action from the shape of its path or announce it before it lands.
  cohort.steps.at(-1).nodes.push(bar(0,0));
  const price=(i,start)=>({
    captionAt:.87,
    timeline:{tracks:[
      {target:'calculation',from:180,to:start,label:'Evaluate the action'},
      {target:['barName'+i,'barBack'+i],from:start-350,to:start},
      {target:'bar'+i,channel:'draw',from:start,to:start+630,label:'Compare on the shared scale'},
      {target:'barVal'+i,from:start+635,to:start+935,label:'Read the action'},
      {target:'@title',from:i?start+345:0,to:i?start+1060:1040}
    ]},expect:[{target:'barVal'+i,equals:[1.5,.715][i],afterDraw:'bar'+i},
      {target:'@caption',after:'barVal'+i}]
  });
  const costScene=scene('action',6,tr('KINETIC ACTION','운동 에너지와 작용'),tr('How costly is a straight training path?','직선 학습 경로의 비용은 얼마나 될까요?'),[
    stop([base(),bundle('pairs'),head(tr('Cost for a random path','무작위 경로의 비용'),226),
      eq('energy',320,energy,37),eq('calculation',427,tex`\tfrac12\mathbb E[V^2]=\tfrac12(1^2+2)`,33,hot),
      rule(484),bars(1),bar(1,0),
      body(tr('A constant speed can still be high.\nThe independent pairs often cross.','일정한 속력도 클 수 있습니다.\n독립으로 뽑은 쌍은 자주 엇갈립니다.'),677)],
      tr('Integrate half the mean squared speed over time. The slope of a training pair has mean 1 and variance 2.','한 단위 시간 동안 평균 제곱 속력의 절반을 적분합니다. 학습 쌍의 기울기는 평균 1, 분산 2입니다.'),2250,price(0,1020)),
    stop([base(),bundle('flow'),head(tr('Cost along the ODE','ODE를 따른 비용'),226),
      eq('energy',320,energy,37),
      eq('calculation',426,tex`\frac12\!\int_0^1\!(1+\dot s_t^2)\,dt=\frac32-\frac\pi4`,32,blue,{morph:false}),
      rule(484),bars(2),eq('speed',733,tex`\dot Y_t=1+\dot s_t Z`,33,blue)],
      tr('Averaging velocities removes the conditional variance. The resulting curved trajectories cost less on average.','속도를 평균내면 조건부 분산만큼 제곱 속력이 줄어듭니다. 그래서 이 곡선 궤적들의 평균 비용이 더 낮습니다.'),2300,
      {...price(1,1090),title:tr('The curved flow costs less','곡선 흐름의 비용이 더 낮습니다')}),
    stop([base(),bundle('flow'),head(tr('Any path between these laws','두 분포를 연결하는 임의의 경로'),226),
      eq('energy',320,energy,37),
      eq('bound',431,tex`\mathcal A\geq \tfrac12\big(\mathbb E[Q_1-Q_0]\big)^2`,32,sea),
      rule(484),bars(2),eq('floor',733,tex`\mathcal A\geq\tfrac12\cdot1^2=0.5`,33,sea)],
      tr('Jensen’s inequality gives a lower bound. The average displacement is always one unit, regardless of the pairing.','옌센 부등식으로 하한을 구합니다. 두 분포의 평균 차이가 1이므로 어떻게 짝지어도 평균 변위는 1입니다.'),1600,
      {title:tr('Can any flow do better?','비용을 더 줄일 수 있을까요?')})
  ]);
  // Keep a copy of the original curve before the path straightens.
  // The two marks refer to the same z=2 at the same time t=1/2.
  const halfway=path=>at(.5,path(.5,2));
  const midpoints=path=>[
    ring('formerMid',halfway(flow),12,blue),
    focus('pairedMid',halfway(path),8,sea)
  ];
  const optimal=scene('optimal',7,tr('OPTIMAL TRANSPORT','최적 수송'),tr('Pair each start with its ODE endpoint','시작점과 ODE의 도착점을 짝지으면'),[
    stop([base(),bundle('flow',true),midpoints(flow),head(tr('A new coupling','새로운 결합 분포')),
      eq('newpair',343,tex`\term{coupling}{(Y_0,Y_1)=(}\term{start}{Z}\term{comma}{,}\term{end}{Z+1}\term{close}{)}`,37),
      eq('paired',444,tex`2\ \longrightarrow\ 3`,45,hot),
      rule(484),bars(2),bar(2,0),eq('floor',733,tex`\mathcal A\geq\tfrac12\cdot1^2=0.5`,33,sea)],
      tr('Reflow uses the solved endpoint pairs as new training data. Here each endpoint is one unit above its start.','리플로우는 ODE로 구한 양 끝점을 새 학습 쌍으로 씁니다. 이 예제에서는 도착점이 시작점보다 한 칸 높습니다.'),1440,
      {timeline:{tracks:[
        {target:['energy','bound'],to:340,label:'Keep the bound on the chart'},
        {target:'newpair',from:255,to:755,label:'Pair the solved endpoints'},
        {target:'paired',from:590,to:1040,label:'Read the selected pair'},
        {target:['formerMid','pairedMid'],from:895,label:'Locate the sample halfway through'}
      ]},expect:[{target:'paired',after:'newpair'},{target:'pairedMid',after:'paired'},
        {target:'pairedMid',distanceTo:'formerMid',equals:0}]}),
    stop([base(),bundle('ot',true),midpoints(ot),head(tr('Displacement interpolation','변위 보간'),226),
      eq('newpair',316,tex`\term{firstWeight}{B_t=(1-t)}\term{start}{Z}\term{lastWeight}{+t(}\term{end}{Z+1}\term{closeWeight}{)}`,36),
      eq('straight',416,tex`B_t=Z+t,\quad \dot B_t=1`,37,sea),
      rule(484),bars(3)],
      tr('Every sample now moves at velocity 1. This achieves the lower bound and solves the quadratic transport problem.','모든 샘플의 속도가 1입니다. 하한을 달성하므로 제곱 거리 비용의 최적 수송이 됩니다.'),2700,
      {captionAt:.88,title:tr('A constant velocity reaches the lower bound','일정한 속도로 하한에 도달합니다'),
       timeline:{cues:{arrive:1520},tracks:[
         {target:'newpair',from:0,to:1070,label:'Reuse both endpoints'},
         {target:['sampleRoute','pairedMid',...qs.map((_,j)=>'stream'+j)],
           from:260,to:'arrive',label:'Straighten each path with both ends fixed'},
         {target:'straight',from:780,to:'arrive',label:'Simplify the new path'},
         {target:'floor',from:740,to:'arrive'},
         {target:['barName2','barBack2'],from:1250,to:1650},
         {target:'bar2',channel:'draw',from:'arrive',to:2110,label:'Compare actions'},
         {target:'barVal2',from:2110,to:2400,label:'Match the lower bound'},
         {target:'@title',from:1450,to:2470}]},
       expect:[{target:'barVal2',equals:.5,afterDraw:'bar2'},{target:'@caption',after:'barVal2'},
         {target:'origin',at:[.25,.5,.75],equals:[178,327]},{target:'bead0',at:[.25,.5,.75],equals:[900,234]},
         {target:'formerMid',at:[.2,.4,.6,1],equals:at(.5,.5+Math.SQRT2)},
         {target:'pairedMid',at:890/2700,equals:at(.5,1.5+Math.SQRT2/2)},
         {target:'pairedMid',at:[.6,1],equals:at(.5,2.5)}]}),
    stop([base(),bundle('ot',true),bell(.5,1,plot,1,'optimalBell',sea),
      bell(.5,s(.5),plot,-1,'formerBell',blue),midpoints(ot),
      head(tr('The midpoint tells them apart','중간 분포가 보여 주는 차이')),
      eq('checkLaw',344,tex`Y_{1/2}\sim\mathcal N(\tfrac12,\tfrac12)`,36,blue),
      eq('newLaw',438,tex`B_{1/2}\sim\mathcal N(\tfrac12,1)`,36,sea),
      rule(519),body(tr('The endpoint laws agree.\nOnly the earlier flow squeezes\nthe cloud in the middle.','양 끝의 분포는 같습니다.\n처음 흐름에서만 중간에\n분포가 좁아집니다.'),632)],
      tr('This exact reflow works in one pass for the Gaussian shift. It need not solve optimal transport in general.','이 가우스 이동 예제에서는 한 번의 리플로우로 최적 수송을 얻습니다. 일반적으로 보장되는 결과는 아닙니다.'),2310,
      {title:tr('Same endpoints, different distributions midway','양 끝은 같아도 중간 분포는 다릅니다'),
       captionAt:.8,timeline:{tracks:[
         {target:['newpair','straight',...bars(3).flat(Infinity).map(n=>n.id)],to:405,label:'Clear the action comparison'},
         {target:['formerBell','formerBellSpine','formerBellShade'],from:185,to:760,label:'Recover the original distribution'},
         {target:'checkLaw',from:605,to:970,label:'Read the ODE variance'},
         {target:['optimalBell','optimalBellSpine','optimalBellShade'],from:900,to:1410,label:'Compare the straight paths'},
         {target:'newLaw',from:1300,to:1680,label:'Read the new variance'},
         {target:['@title','explain'],from:1540,label:'Compare the same time slice'}
       ]},expect:[
         {target:'checkLaw',after:'formerBell'},{target:'newLaw',after:'optimalBell'},
         {target:'optimalBell',at:.36,visible:false},{target:'@caption',after:'newLaw'},
         {target:'pairedMid',distanceTo:'formerMid',at:[.2,.55,1],equals:93*(2-Math.SQRT2)}
       ]}),
    {bare:true,duration:2140,nodes:cover(false,true),title:tr('Why the path bends','경로가 휘는 이유')}
  ]);
  return {
    title:tr('From flow matching to optimal transport','플로우 매칭에서 최적 수송까지'),
    lang:'en',languages:['en','ko'],appearance,
    theme:{font:'"Flow KR", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif'},
    fonts:[{family:'Flow KR',src:asset('FlowKR.ttf'),weight:[100,900],license:readFileSync(asset('OFL.txt'),'utf8')}],
    scenes:[intro,training,avg,fieldScene,odeScene,cohort,costScene,optimal]
  };
}
