// KICE, 2027 Korean CSAT, Mathematics (Geometry), question 29.
// https://cdn2.kice.re.kr/27dae-suneung/27DaeSuneung_2.pdf#page=20
// All diagram coordinates use the same unit t.
// Build with node skills/htmaniml/scripts/deck.mjs build examples/conics.mjs conics.html --strict
// The optional Korean subset uses Noto Sans KR under OFL.txt.
import {existsSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const copy=(en,ko)=>({en,ko});
// Additional paints for diagrams, ordered light then dark.
const appearance={
  '#3957a1':'blue',
  '#8c9da5':['#87979f','#7c8d98'],
  '#eff3eb':['#eff5f1','#172a25'],
  '#edf4ee':['#edf4ee','#172925'],
  '#e9f3ee':['#e9f3ee','#172a24'],
  '#bfcecd':'line',
  '#d1d8d6':'line',
  '#f9e8d8':['#f9e8d8','#3b2921'],
  '#e7ebf7':['#e7edf9','#202f46'],
  '#b5c6ee':['#b5c6ee','#39537c'],
  '#b38068':['#96593e','#ffb090']
};
export default ({line,polyline,circle,text,math,tex,rect,group,bridge})=>{
  // Start at B, with positive y down. Solve the constraints before laying out the diagram.
  const BC=2, BF=8*BC, AB=(BF+2*BC)/2, AF=AB, c=AB/2, a=c-BC;
  const b=Math.sqrt(c*c-a*a), BH=BF/2, AH=Math.sqrt(AB*AB-BH*BH);
  const cos=BH/AB, sin=AH/AB, fx=BF*cos, fy=BF*sin, p=fx/2;
  const base={B:[0,0], C:[BC,0], M:[c,0], A:[AB,0], F:[fx,fy],
    O:[p,fy], D:[0,fy], H:[fx/2,fy/2], K:[fx/4,fy/4], T:[BC,b], V:[c+a,0]};
  const dist=(P,Q)=>Math.hypot(...base[P].map((v,i)=>v-base[Q][i]));
  const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-9,`${x} ≠ ${y}`);
  near(fy*fy,4*p*(AB-p)); near(AF,dist('A','F')); near(BF,dist('B','F'));
  near((fx-c)**2/a**2-fy**2/b**2,1); near(BF-AF,AB-2*BC);
  near(BH/AH,b/a); near((c-base.K[0])*b/a,base.K[1]); near(b/a*fy/fx,1);
  const FK=dist('F','K'), t=15/FK;
  near(FK,(b*(fx-c)+a*fy)/Math.hypot(a,b)); near((AB+BF+AF)*t,45);
  assert.ok(AF<2*p&&AB>p);
  const bg='#fbfaf5', ink='#172d40', muted='#4d6172', gray='#8c9da5', rule='#ccd4d3';
  const teal='#00766b', orange='#bb4c21', blue='#3957a1', frost='#e2efeb', sand='#f9e8d8';
  const indigo='#e7ebf7', radians=Math.PI/180;
  const col=(s,color)=>tex`{\color{${color}}{${s}}}`;
  const green=s=>col(s,teal), red=s=>col(s,orange), sky=s=>col(s,blue);
  const plus=(p,q)=>p.map((v,i)=>v+q[i]);
  const mul=(p,s)=>p.map(v=>v*s), vec=(p,q)=>p.map((v,i)=>q[i]-v);
  const interp=(p,q,t=.5)=>plus(p,mul(vec(p,q),t));
  const unit=(p,q)=>mul(vec(p,q),1/Math.hypot(...vec(p,q)));
  const sample=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
  const arc=(p,r,start,end)=>sample(72,u=>plus(p,mul([Math.cos(start+u*(end-start)),Math.sin(start+u*(end-start))],r)));
  const seg=(id,P,Q,color=ink,w=3,opt={})=>line(id,...P,...Q,{stroke:color,strokeWidth:w,...opt});
  const poly=(id,pts,color,w=3,opt={})=>polyline(id,pts,{stroke:color,strokeWidth:w,...opt});
  const label=(id,x,y,s,size=28,fill=ink,opt={})=>text(id,x,y,s,{size,fill,weight:510,tracking:-.45,...opt});
  const eq=(id,x,y,s,size=40,fill=ink,opt={})=>math(id,x,y,s,{size,fill,maxWidth:623,...opt});
  const mark=(id,P,s,size=30,color=ink,opt={})=>eq(id,...P,s,size,color,{align:'middle',...opt});
  const R=893, W=628;
  const note=(id,y,s,size=30,fill=ink,opt={})=>label(id,R,y,s,size,fill,{maxWidth:W,...opt});
  const formula=(id,y,s,size=43,color=ink,opt={})=>eq(id,R,y,s,size,color,opt);
  const split=(id,y)=>seg(id,[R,y],[1513,y],rule,1.7);
  const small=(id,y,s,fill=teal)=>note(id,y,s,25,fill,{weight:720});
  const triangle=(id,p,q,r,fill=frost,opt={})=>poly(id,[p,q,r,p],'none',0,{fill,...opt});
  const dot=(id,P,fill=ink,r=7,opt={})=>circle(id,...P,r,{fill,stroke:bg,strokeWidth:2.4,...opt});
  const angleSquare=(id,P,Q,R,l=19,color=ink,opt={})=>{
    const a=mul(unit(P,Q),l), b=mul(unit(P,R),l);
    return poly(id,[plus(P,a),plus(plus(P,a),b),plus(P,b)],color,2.8,opt);
  };
  function ticks(id,P,Q,color,count=1,spread=12,portion=.5){
    const [x,y]=unit(P,Q), v=[-y*spread,x*spread];
    return Array.from({length:count},(_,i)=>{
      const p=plus(interp(P,Q,portion),mul([x,y],(i-(count-1)/2)*8));
      return seg(id+i,plus(p,v),plus(p,mul(v,-1)),color,3.8);
    });
  }
  function dim(id,P,Q,offset,title,color=ink,size=30){
    const [x,y]=unit(P,Q), v=[-y,x], lift=mul(v,offset), p=plus(P,lift), q=plus(Q,lift);
    const tag=plus(interp(p,q),mul(v,Math.sign(offset)*29));
    return [
      seg(id+'-bar',p,q,color,2.1),
      ...[p,q].map((e,i)=>seg(id+'-cap'+i,plus(e,mul(v,-8)),plus(e,mul(v,8)),color,2.1)),
      mark(id+'-qty',tag,title,size,color)
    ];
  }
  function layout(x,y,u){
    const at=(a,b)=>[x+u*a,y+u*b];
    const L=Object.fromEntries(Object.entries(base).map(([k,p])=>[k,at(...p)]));
    return {...L,at,u,x,y};
  }
  const original=layout(161,337,42.8), zoom=layout(135,470,61), geo=layout(133,299,49.7), summary=layout(178,264,32.5);
  const chapters=[copy('The parabola','문제와 포물선'),copy('The hyperbola','쌍곡선의 정의'),copy('The slope of the asymptote','점근선의 기울기'),copy('A parallel line','보조선과 평행'),copy('Distance and perimeter','거리와 둘레')];
  const heading=(j,title)=>group('header',[
    label('q-number',83,58,'29',28,teal,{weight:810}),
    seg('h-short',[140,46],[140,70],rule,2.5),
    label('q-topic',164,58,copy('2027 Korean CSAT  ·  Geometry','2027학년도 수능  ·  기하'),23,muted,{weight:660}),
    seg('h-rule',[535,60],[1105,60],rule,1.6),
    label('topic',1440,58,chapters[j-1],23,muted,{align:'end',weight:660}),
    label('chapter',1516,57,'0'+j,26,teal,{weight:760,align:'end'}),
    label('heading',81,132,title,49,ink,{weight:760,tracking:-1.7,maxWidth:1450}),
  ],{fixed:true});
  function point(L,key,offset,color=ink,opt={}){
    return [dot('pt-'+key,L[key],color,7.8,opt),mark('label-'+key,plus(L[key],offset),key,33,color,opt)];
  }
  const cornerPoints=(L,{showC=false,showF=true,showM=false,showH=false,showK=false,dimF=false}={})=>[
    point(L,'B',[-32,-23]),point(L,'A',[32,-14]),
    showC&&point(L,'C',[23,-37],blue),showF&&point(L,'F',L===geo||L===summary?[33,18]:[-29,33],ink,dimF?{opacity:.55}:{}),
    showM&&point(L,'M',[-15,-37],blue),showH&&point(L,'H',[5,38],ink),
    showK&&point(L,'K',[-39,3],blue)
  ];
  function parabola(L,o=1){
    const {at,u,y,x,F,O,B,D}=L, y0=(205-y)/u, y1=(819-y)/u;
    return group('parabola',[
      seg('axis-x',[76,F[1]],[826,F[1]],gray,2.2,{arrow:true}),
      seg('axis-y',[O[0],813],[O[0],205],gray,2.2,{arrow:true}),
      mark('axis-x-name',[830,F[1]+28],'x',30,muted),mark('axis-y-name',[O[0]-25,202],'y',30,muted),
      mark('origin-name',plus(O,[-25,30]),'O',30,muted),
      seg('directrix',[x,210],[x,811],muted,2.8,{dash:'10 7'}),
      mark('directrix-name',[x,194],'x=-p',26,muted),
      poly('parabola-plot',sample(146,f=>{const v=y0+f*(y1-y0);return at(p+(fy-v)**2/(4*p),v)}),teal,4.5),
      angleSquare('right-B',B,plus(B,[0,-30]),L.A,19,muted)
    ],{opacity:o});
  }
  function hyperbola(L,o=1){
    const {at,x,y,u}=L;
    return [-1,1].map(side=>{
      const top=(207-y)/u, bot=Math.min((810-y)/u,side<0?(b*Math.sqrt(((c+(x-75)/u)/a)**2-1)):12);
      const stop=side===1?Math.min(bot,b*Math.sqrt((((835-x)/u-c)/a)**2-1)):bot;
      return poly('hyper-'+side,sample(200,f=>{const v=top+(stop-top)*f;return at(c+side*a*Math.sqrt(1+(v/b)**2),v)}),blue,3.7,{opacity:o});
    });
  }
  function asym(L,strength=1,draw=1,dashed=false){
    const {x,y,u,at}=L;
    const high=(y-206)/u, low=Math.min((818-y)/u,(c+(x-77)/u)*b/a);
    const Q=at(c+high*a/b,-high),P=at(c-low*a/b,low);
    return [
      poly('asymptote',[P,Q],blue,4.4,{opacity:strength,draw,...(dashed?{dash:'12 9'}:{})}),
      mark('line-name',plus(Q,[26,6]),tex`\ell`,38,blue,{opacity:strength>0?1:0})
    ];
  }
  function sides(L,ab=teal,af=teal,bf=orange,w=5.6){
    return [
      seg('AB',L.B,L.A,ab,w),
      seg('AF',L.A,L.F,af,w),
      seg('BF',L.B,L.F,bf,w)
    ];
  }
  const eqTicks=L=>[ticks('equal-ab',L.B,L.A,teal,2),ticks('equal-af',L.A,L.F,teal,2)];
  const noteAB=(L,s)=>mark('side-ab',plus(interp(L.B,L.A),[0,-39]),s,34,teal);
  const noteAF=(L,s)=>mark('side-af',plus(interp(L.A,L.F),[60,-6]),s,34,teal);
  const noteBF=(L,s)=>mark('side-bf',plus(interp(L.B,L.F),[-49,39]),s,34,orange);
  function stop(j,title,nodes,duration=1030,opts={}){
    return {title,bare:true,nodes:[heading(j,title),nodes].flat(Infinity).filter(Boolean),duration,...opts};
  }
  const scene=(j,id,steps)=>({id,bare:true,title:chapters[j-1],steps});
  const chaptersOut=[];
  // 01. Rotate AB to show the focus-directrix property. D lies on the x-axis.
  const L=original;
  const q=copy('What is the perimeter of triangle $ABF$?','삼각형 $ABF$의 둘레는 얼마일까?');
  const open=stop(1,q,[
    triangle('area',L.A,L.B,L.F,'#eff3eb'),parabola(L),hyperbola(L,.78),asym(L,.8,1,true),
    sides(L,ink,ink,ink,3.5),cornerPoints(L,{showC:true}),
    small('problem-tag',223,copy('Parabola','포물선'),teal),
    note('given-parab',276,copy('The focus of $y^2=4px\\;(p>0)$ is $F$.','$y^2=4px\\;(p>0)$의 초점은 $F$이다.'),29),
    note('given-A',327,copy('$A$ lies on the curve in the first quadrant.','제1사분면의 점 $A$는 이 포물선 위에 있다.'),29),
    note('given-B',378,copy('Project $A$ onto the directrix at $B$.','$A$에서 준선에 내린 수선의 발을 $B$라 하자.'),29),
    small('hyp-tag',462,copy('Hyperbola','쌍곡선'),blue),
    note('given-h',514,copy('It has foci $A,B$ and passes through $F$.','두 초점은 $A, B$이고 점 $F$를 지난다.'),29),
    note('given-C',565,copy('Call the vertex closer to $B$ point $C$.','$B$에 가까운 꼭짓점은 $C$이고,'),29),
    note('given-l',616,copy('Let $\\ell$ be the asymptote with positive slope.','기울기가 양수인 점근선은 $\\ell$이다.'),29),
    split('problem-rule',671),
    formula('problem-conditions',727,tex`8BC=BF,\qquad AF<2p`,35),
    note('given-d',795,copy('The distance from $F$ to $\\ell$ is $15$.','점 $F$와 직선 $\\ell$ 사이의 거리는 $15$이다.'),29),
  ]);
  const a1=copy('Which sides must have equal length?','포물선의 정의로 어떤 두 변이 같아질까?');
  const sweepAngle=Math.atan2(fy,fx-AB)-Math.PI;
  function rotateAB(done){
    const turn={angle:done?sweepAngle/radians:0,pivot:L.A};
    return [
      parabola(L,.82),sides(L,teal,'#bfcecd','#d1d8d6',4.2),
      poly('sweep',arc(L.A,L.u*AB,Math.PI,Math.PI+sweepAngle),teal,2.6,{draw:+done,opacity:.65,dash:'6 8'}),
      seg('turning-radius',L.A,L.B,teal,6.4,turn),
      dot('turning-tip',L.B,teal,9,turn),
      done&&eqTicks(L),cornerPoints(L),
      small('focus-name',276,copy('Focus and directrix','초점과 준선')),
      note('focus-1',340,copy('On the parabola, $A$ is equally far','포물선 위의 점 $A$에서 초점까지의 거리와')),
      note('focus-2',394,copy('from the focus and the directrix.','준선까지의 거리는 같다.')),
      done&&[formula('sides-equal',527,green('AB=AF'),61,teal,{delay:.72}),
        split('focus-rule',627),note('focus-3',702,copy('Call that distance $s$.','두 변의 길이를 모두 $s$로 놓자.'),31,ink,{delay:.75})]
    ];
  }
  const same=stop(1,a1,rotateAB(true),2040,{
    beats:[{at:.26,nodes:stop(1,a1,rotateAB(false)).nodes}],
    timeline:{cues:{turn:0,land:1080},tracks:[{target:['turning-radius','turning-tip','sweep'],from:'turn',to:'land'},
      {target:['equal-ab0','equal-ab1','equal-af0','equal-af1','sides-equal','focus-3','focus-rule'],from:'land',to:'end'}]}
  });
  const order=stop(1,copy('Which focus is farther from $F$?','두 초점까지의 거리 중 어느 쪽이 더 길까?'),[
    triangle('projection-area',L.B,L.D,L.F,sand,{opacity:.65}),
    parabola(L,.71),sides(L,teal,teal,orange,5),
    seg('BD',L.B,L.D,muted,3.7),seg('DF',L.D,L.F,orange,4.2),
    angleSquare('right-D',L.D,L.F,L.B,20,muted),point(L,'D',[-28,27]),
    cornerPoints(L),noteAB(L,'s'),noteAF(L,'s'),mark('df-size',plus(interp(L.D,L.F),[39,40]),'2p',35,orange),
    small('projection-mark',245,copy('Where the directrix meets the x-axis','준선과 가로축의 교점')),
    formula('projection-def',327,tex`D=(-p,0),\quad F=(p,0)`,37),
    note('projection-text',424,copy('In right triangle $BDF$, the hypotenuse is $BF$.','직각삼각형 $BDF$에서 빗변은 $BF$이다.'),30),
    formula('projection-length',515,tex`${red('BF')}>DF=2p`,45),
    split('projection-rule',617),
    note('projection-hint',680,copy('We also know that $AF<2p$.','조건 $AF<2p$까지 이용하면'),29,muted),
    formula('comparison',772,tex`${red('BF')}>2p>${green('AF')}`,50,ink,{delay:.72})
  ],1430);
  chaptersOut.push(scene(1,'parabola',[open,same,order]));
  // 02. Align both differences on the same baseline.
  const pairGraph=(annotate=false)=>[
    hyperbola(L,.71),sides(L),seg('BC',L.B,L.C,blue,7.5),
    cornerPoints(L,{showC:true}),
    annotate&&[noteAB(L,'s'),noteAF(L,'s'),noteBF(L,'16t'),
      mark('side-bc',plus(interp(L.B,L.C),[-6,-42]),'2t',30,blue)]
  ];
  const pairsTitle=copy('Compare the differences at two points','쌍곡선 위의 두 점에서 거리의 차를 비교하자');
  const pairsIntro=[
    small('dist-rule',240,copy('The hyperbola','쌍곡선의 정의'),blue),
    note('dist-blurb',302,copy('The absolute difference stays constant.','두 초점까지의 거리 차의 절댓값은 일정하다.')),
    note('dist-f',414,copy('At $F$, we have $BF>AF$.','점 $F$에서는 $BF>AF$이므로'),29,muted),
    formula('dist-f-val',493,tex`${red('BF')}-${green('AF')}`,48),
    note('dist-c',622,copy('At vertex $C$, we have $AC>BC$.','꼭짓점 $C$에서는 $AC>BC$이므로'),29,muted),
    formula('dist-c-val',702,tex`${green('AC')}-${sky('BC')}`,48)
  ];
  const distStop=stop(2,pairsTitle,[
    circle('focus-F',...L.F,22,{fill:orange,opacity:.17}),circle('focus-C',...L.C,22,{fill:blue,opacity:.17}),
    pairGraph(),pairsIntro
  ],1200);
  const distStart=bridge(order,distStop,{duration:1220,beats:[
    {at:.37,take:['header','AB','AF','BF','pt-A','pt-B','pt-F','label-A','label-B','label-F'],keep:['comparison']}
  ]});
  const barData=[['BF','B','F',1043,344,orange],['AF','A','F',1043,414,teal],
                 ['AC','C','A',1267,552,teal],['BC','B','C',1267,622,blue]];
  function bars(done){
    return barData.map(([name,p,q,x,y,color])=>{
      const [dx,dy]=vec(L[p],L[q]), P=done?[x,y]:L[p], u=done?28:L.u;
      const turn={angle:done?0:Math.atan2(dy,dx)/radians,pivot:P};
      return seg('bar-'+name,P,plus(P,[u*dist(p,q),0]),color,done?12:7,turn);
    });
  }
  const barHeading=[small('dist-rule',232,copy('The hyperbola','쌍곡선의 정의'),blue),note('dist-blurb',283,copy('The absolute difference stays constant.','두 초점까지의 거리 차의 절댓값은 일정하다.'),28)];
  const barLabels=barData.map(([name,p,q,x,y,color])=>eq('bar-label-'+name,R+4,y,name,33,color));
  const barStop=stop(2,pairsTitle,[
    pairGraph(),barHeading,
    rect('excess-bg',1323,324,168,325,{fill:sand,opacity:.86}),
    [1323,1491].map((x,i)=>seg('limit-'+i,[x,323],[x,646],orange,1.9,{dash:'5 7'})),
    bars(true),barLabels,
    [[414,'first'],[622,'second']].map(([y,id])=>seg('excess-'+id,[1323,y],[1491,y],orange,3,{dash:'7 7'})),
    formula('difference',752,tex`${red('BF')}-${green('AF')}=${green('AC')}-${sky('BC')}`,42)
  ],3450,{
    beats:[{at:.10,nodes:stop(2,pairsTitle,[pairGraph(),barHeading,bars(false)]).nodes}],
    timeline:{cues:{measure:0,land:700,compare:2520},tracks:[
      {target:['bar-BF','bar-AF','bar-AC','bar-BC'],from:'measure',to:'land',stagger:590},
      {target:['excess-bg','excess-first','excess-second','limit-0','limit-1'],from:'compare-10',to:'compare+260'},
      {target:['bar-label-BF','bar-label-AF','bar-label-AC','bar-label-BC'],from:'land-80',to:'land+140',stagger:590},
      {target:'difference',from:'compare+190',to:'end'}]}
  });
  const setUnits=[
    small('length-units',232,copy('A unit of length','길이의 단위')),
    note('set-t',293,copy('Set $BC=2t$. Then $BF=8BC=16t$.','$BC=2t$로 놓으면 $BF=8BC=16t$이다.'),29),
    formula('set-s',387,tex`${green('AB=AF=s')},\quad AC=s-2t`,37),
    split('sub-rule',464),
    formula('difference',536,tex`${red('BF')}-${green('AF')}=${green('AC')}-${sky('BC')}`,42),
    formula('substitute',650,tex`${red('16t')}-${green('s')}=(s-2t)-${sky('2t')}`,45,ink,{delay:.61})
  ];
  const units=stop(2,copy('Write both differences in the same units','길이를 문자로 놓고 거리의 차를 식으로 쓰자'),[pairGraph(true),setUnits],1350);
  const solve=stop(2,copy('Express all three sides in terms of $t$','세 변의 길이를 한 단위로 나타내자'),[
    hyperbola(L,.24),sides(L),seg('BC',L.B,L.C,blue,7.5),cornerPoints(L,{showC:true}),
    noteAB(L,'10t'),noteAF(L,'10t'),noteBF(L,'16t'),
    mark('side-bc',plus(interp(L.B,L.C),[-6,-42]),'2t',30,blue),
    formula('substitute',270,tex`${red('16t')}-${green('s')}=(s-2t)-${sky('2t')}`,44),
    formula('solve-eq',378,tex`2s=20t\quad\Rightarrow\quad s=10t`,41),
    split('solved-rule',479),
    small('side-result',560,copy('An isosceles triangle','이등변삼각형의 세 변')),
    formula('length-ab',650,'AB=AF=10t',48,teal),
    formula('length-bf',750,'BF=16t',48,orange)
  ],1610,{timeline:{cues:{rearrange:610,solved:1080},tracks:[
    {target:['length-units','set-t','set-s','sub-rule','difference'],from:0,to:226},
    {target:'substitute',from:226,to:'rearrange'},
    {target:'solve-eq',from:'rearrange',to:'solved'},
    {target:['side-ab','side-af','length-ab','length-bf','side-result'],from:'solved',to:'end'}
  ]}});
  chaptersOut.push(scene(2,'hyperbola',[distStart,barStop,units,solve]));
  // 03. Zoom in on AB. The distances from M to C and A are a and c.
  const Z=zoom;
  const zLine=()=>[seg('AB',Z.B,Z.A,teal,5.4),seg('BC',Z.B,Z.C,blue,7.5)];
  const zPoints=()=>[cornerPoints(Z,{showM:true,showF:false,showC:true}),dot('right-vertex',Z.V,blue,6)];
  const zBase=(opts={})=>[
    hyperbola(Z,opts.light?.39:.79),zLine(),zPoints(),
    !opts.light&&[dim('c-distance',Z.M,Z.A,-89,'5t',teal,34),
      dim('a-distance',Z.C,Z.M,69,'3t',blue,34),
      mark('side-bc',plus(interp(Z.B,Z.C),[-3,-42]),'2t',30,blue)]
  ];
  const centerTitle=copy('How far are the focus and vertex from the center?','중심에서 초점과 꼭짓점까지의 거리를 구하자');
  const params=[
    small('center-label',235,copy('Center of the hyperbola','쌍곡선의 중심'),blue),
    note('center-note',300,copy('Let $M$ be the midpoint of $AB$.','두 초점 $A, B$의 중점을 $M$이라 하자.'),30),
    formula('focus-distance',418,tex`c=MA=\frac{AB}{2}=${green('5t')}`,44),
    formula('vertex-distance',570,tex`a=MC=MB-BC`,42),
    formula('subtract-a',668,tex`\phantom{a}=5t-2t=${sky('3t')}`,45)
  ];
  const zReady=stop(3,centerTitle,[zBase(),params]);
  const centered=bridge(solve,zReady,{duration:1620,beats:[
    {at:.28,keep:['AB','BC','pt-A','pt-B','pt-C','label-A','label-B','label-C','length-ab','side-bc'],take:['header']},
    {at:.68,take:['header','AB','BC','pt-A','pt-B','pt-C','label-A','label-B','label-C','side-bc','center-label','center-note','hyper-1','hyper--1']}
  ]});
  const standard=[
    note('m-origin',238,copy('Shift the origin to $M$.','$M$을 원점으로 좌표축을 평행이동하자.'),29),
    formula('standard',353,tex`\frac{X^2}{a^2}-\frac{Y^2}{b^2}=1`,45),
    formula('parameters',476,tex`a=${sky('3t')},\quad c=${green('5t')},\quad c^2=a^2+b^2`,35),
    split('param-rule',546),
    formula('find-b',628,tex`b^2=(5t)^2-(3t)^2=16t^2`,39),
    formula('b-result',744,'b=4t',52,blue)
  ];
  const bResult=stop(3,copy('Find $b$ from the standard equation','쌍곡선의 표준형에서 $b$를 구하자'),[
    zBase(),standard
  ],1320);
  const slopeTitle=copy('Draw the asymptote with positive slope','기울기가 양수인 점근선을 그려 보자');
  const slopeEq=tex`m_{\ell}=\frac{b}{a}=\frac{4t}{3t}=\frac43`;
  const slopeShape=(done)=>[
    triangle('slope-fill',Z.M,Z.C,Z.T,indigo,{opacity:.92}),
    hyperbola(Z,.43),zLine(),seg('CM',Z.C,Z.M,blue,6),seg('CT',Z.C,Z.T,blue,4),
    angleSquare('C-angle',Z.C,Z.M,Z.T,18,blue),
    mark('slope-run',plus(interp(Z.C,Z.M),[-10,39]),'3t',33,blue),
    mark('slope-rise',plus(interp(Z.C,Z.T),[43,-18]),'4t',33,blue),
    asym(Z,1,+done),zPoints()
  ];
  const slopeCopy=[
    note('asym-note',252,copy('Set the right side equal to $0$','표준형의 우변을 $0$으로 바꾸면'),30),
    note('asym-note2',307,copy('to get both asymptotes.','두 점근선의 방정식을 얻는다.'),30),
    formula('standard',423,tex`\frac{X^2}{a^2}-\frac{Y^2}{b^2}=0`,43),
    formula('asym-pair',558,tex`Y=\pm\frac ba X`,44),
    split('param-rule',648)
  ];
  const slope=stop(3,slopeTitle,[
    slopeShape(true),slopeCopy,formula('ell-slope',754,slopeEq,48,blue)
  ],1810,{beats:[{at:.43,nodes:stop(3,slopeTitle,[slopeShape(false),slopeCopy]).nodes}],
    timeline:{cues:{shown:650},tracks:[{target:'asymptote',channel:'draw',from:0,to:'shown'},{target:'ell-slope',from:'shown',to:'end'}]}
  });
  chaptersOut.push(scene(3,'asymptote',[centered,bResult,slope]));
  // 04. H bisects BF. Compare the slopes of AH and the asymptote.
  const G=geo;
  const ellKnown=(y=235)=>formula('ell-slope',y,tex`m_{\ell}=\frac43`,40,blue);
  const midFigure=(stage=0)=>{
    const showAngle=stage===2,parallel=stage>=3;
    return [
      triangle('area',G.A,G.B,G.F,'#edf4ee',{opacity:.84}),
      triangle('half',G.A,G.B,G.H,indigo,{opacity:stage?.66:.23}),
      asym(G,parallel?1:.28),sides(G),seg('AH',G.A,G.H,blue,5.6),
      angleSquare('right-H',G.H,G.A,G.B,20,blue),
      ticks('bisect-bh',G.B,G.H,orange,1,12,.3),ticks('bisect-hf',G.H,G.F,orange,1),
      cornerPoints(G,{showM:true,showH:true}),
      mark('side-ab',plus(interp(G.B,G.A,.25),[0,-43]),'10t',33,teal),
      noteAF(G,'10t'),
      mark('bh-val',plus(interp(G.B,G.H,.3),[-36,43]),'8t',33,orange),
      mark('hf-val',plus(interp(G.H,G.F),[-48,44]),'8t',33,orange),
      stage>=1&&mark('ah-val',plus(interp(G.A,G.H),[39,23]),'6t',33,blue),
      showAngle&&inclination(),
      // Stack a copy on the known right angle. It can slide back along
      // BF because its other arm stays parallel to AH all the way to K.
      parallel&&[parallelSign('parallel-line',G.M,G.K),parallelSign('parallel-ah',G.A,G.H),
        angleSquare('right-K',G.H,G.A,G.B,20,blue)]
    ];
  };
  function parallelSign(id,P,Q){
    const m=interp(P,Q,.40), v=unit(Q,P),n=[-v[1],v[0]];
    return poly(id,[plus(m,mul(n,12)),plus(m,mul(v,14)),plus(m,mul(n,-12))],blue,3.8);
  }
  function inclination(){
    const phi=Math.atan2(BH,AH);
    return [
      seg('H-horizontal',G.H,plus(G.H,[148,0]),muted,2.3,{dash:'7 7'}),
      poly('angle-a',arc(G.A,58,Math.PI-phi,Math.PI),blue,3.7),
      poly('angle-h',arc(G.H,53,-phi,0),blue,3.7),
      mark('theta-a',plus(G.A,[-82,41]),tex`\theta`,32,blue),
      mark('theta-h',plus(G.H,[78,-38]),tex`\theta`,32,blue)
    ];
  }
  const altTitle=copy('What happens if we bisect the base?','밑변의 중점과 꼭짓점을 이으면 무엇이 보일까?');
  const altInfo=[
    ellKnown(247),split('known-rule',335),
    small('aux-label',403,copy('The altitude of an isosceles triangle','이등변삼각형의 성질')),
    note('aux-h',472,copy('Let $H$ be the midpoint of $BF$.','$BF$의 중점을 $H$라 하자.'),31),
    note('aux-equal',534,copy('Since $AB=AF$, we have $AH\\perp BF$.','$AB=AF$이므로 $AH$는 밑변에 수직이다.'),29),
    formula('bh-length',668,tex`BH=HF=\frac{16t}{2}=${red('8t')}`,42)
  ];
  const alt=stop(4,altTitle,[midFigure(),altInfo]);
  const altitude=bridge(slope,alt,{duration:1830,beats:[
    {at:.25,keep:['AB','pt-A','pt-B','pt-M','label-A','label-B','label-M','asymptote','line-name'],take:['header','ell-slope']},
    {at:.66,take:['header','AB','AF','BF','pt-A','pt-B','pt-F','pt-M','label-A','label-B','label-F','label-M','asymptote','line-name','ell-slope','known-rule','aux-label','aux-h','area','side-ab','side-af'],
      nodes:[seg('AH',G.A,G.A,blue,5.6)]}
  ]});
  const leg=stop(4,copy('Find the altitude of right triangle $ABH$','직각삼각형 $ABH$에서 높이를 구하자'),[
    midFigure(1),ellKnown(247),split('known-rule',335),
    small('pythag-label',408,copy('The Pythagorean theorem','피타고라스 정리')),
    formula('alt-pyth',499,tex`AH^2=AB^2-BH^2`,42),
    formula('alt-num',601,tex`\phantom{AH^2}=(10t)^2-(8t)^2`,40),
    formula('alt-out',739,tex`AH=\sqrt{36t^2}=6t`,49,blue)
  ],1240,{timeline:{tracks:[{target:['alt-out','ah-val'],from:785,to:'end'}]}});
  const tangent=stop(4,copy('What is the slope of $AH$?','선분 $AH$의 기울기는 얼마일까?'),[
    midFigure(2),ellKnown(247),split('known-rule',335),
    note('incline-1',409,copy('Since $AB$ is horizontal, the slope of $AH$','$AB$가 수평이므로 $AH$의 기울기는'),30),
    note('incline-2',470,copy('is the tangent of $\\theta=\\angle BAH$.','$\\theta=\\angle BAH$의 탄젠트와 같다.'),30),
    formula('tan-1',584,tex`m_{AH}=\tan\theta=\frac{BH}{AH}`,46),
    formula('tan-2',748,tex`\phantom{m_{AH}}=\frac{8t}{6t}=\frac43`,49,blue)
  ],1330);
  const parallel=stop(4,copy('The asymptote is parallel to $AH$','점근선과 선분 $AH$는 평행하다'),[
    midFigure(3),ellKnown(247),
    formula('tan-2',391,tex`m_{AH}=\frac{8t}{6t}=\frac43`,45,blue),
    split('parallel-rule',494),
    note('parallel-note',568,copy('The two slopes agree.','두 직선의 기울기가 같으므로'),30),
    formula('parallel',663,tex`\ell\parallel AH`,57,blue),
    note('parallel-ask',784,copy('Where does the perpendicular from $F$ meet $\\ell$?','그렇다면 $F$에서 $\\ell$에 내린 수선은 어디에 놓일까?'),28,muted)
  ],1200);
  chaptersOut.push(scene(4,'altitude',[altitude,leg,tangent,parallel]));
  // 05. Halve the triangle about B to map ABH to MBK.
  const endFigure=(version=0,G=geo)=>{
    const measure=version>=2, final=version===3;
    return [
      triangle('area',G.A,G.B,G.F,'#e9f3ee'),
      !final&&triangle('half',G.A,G.B,G.H,indigo,{opacity:.47}),
      asym(G,final?.54:1),
      sides(G,teal,teal,version===2?'#b38068':orange,5.4),
      !final&&seg('AH',G.A,G.H,blue,4.6,{opacity:version===2?.44:1}),
      !final&&angleSquare('right-H',G.H,G.A,G.B,20,blue),
      !final&&[parallelSign('parallel-line',G.M,G.K),parallelSign('parallel-ah',G.A,G.H)],
      !final&&[ticks('equal-bm',G.B,G.M,teal,2),ticks('equal-ma',G.M,G.A,teal,2)],
      version===1&&[ticks('equal-bk',G.B,G.K,orange),ticks('equal-kh',G.K,G.H,orange)],
      version===2&&poly('distance-path',[G.F,G.K],orange,8.6,{draw:1}),
      angleSquare('right-K',G.K,G.M,G.B,20,blue),
      cornerPoints(G,{showM:!final,showH:!final,showK:true}),
      version===1&&[mark('bk-val',plus(interp(G.B,G.K),[-46,33]),'4t',32,orange),
        mark('kh-val',plus(interp(G.K,G.H),[-35,42]),'4t',32,orange),
        mark('hf-val',plus(interp(G.H,G.F),[-48,44]),'8t',33,orange)],
      measure&&dim('dist-mark',G.K,G.F,69,'15',orange,40),
      final&&[mark('side-ab',plus(interp(G.B,G.A,.26),[0,-41]),'10t',34,teal),
        noteAF(G,'10t'),mark('side-bf',plus(interp(G.B,G.F),[55,-15]),'16t',36,orange)]
    ];
  };
  const findKTitle=copy('Which segment gives the distance from $F$ to the asymptote?','점 $F$에서 점근선까지의 거리는 어느 선분일까?');
  const meetCopy=[
    note('define-k',251,copy('Let $K$ be the intersection of $\\ell$ and $BF$.','점근선 $\\ell$과 $BF$의 교점을 $K$라 하자.'),30),
    formula('parallel',367,tex`\ell\parallel AH,\quad AH\perp BF`,43,blue),
    formula('perp',485,tex`\therefore\quad \ell\perp BF`,45,blue),
    split('meet-rule',581),
    note('perp-note',658,copy('The perpendicular meets $\\ell$ at $K$.','$K$가 수선의 발이므로'),31),
    formula('distance',765,'FK=15',57,orange)
  ];
  const traceFK=draw=>[
    poly('distance-path',[G.F,G.K],orange,8.6,{draw}),
    circle('distance-tip',...G.F,13,{fill:'none',stroke:orange,strokeWidth:3,follow:'distance-path'})
  ];
  const meet=stop(5,findKTitle,[
    endFigure(),traceFK(1),
    dim('dist-mark',G.K,G.F,69,'15',orange,40),meetCopy
  ],2350,{
    beats:[{at:.48,nodes:stop(5,findKTitle,[endFigure(),traceFK(0),meetCopy.slice(0,3)]).nodes,
      timeline:{tracks:[
        {target:'right-K',from:60,to:750,label:'Slide the right angle from H to K'},
        {target:['pt-K','label-K','perp','distance-tip'],from:750,to:'end'}
      ]}}],
    timeline:{cues:{arrive:725},tracks:[
      {target:'distance-path',channel:'draw',from:0,to:'arrive'},
      {target:['dist-mark-bar','dist-mark-cap0','dist-mark-cap1','dist-mark-qty','distance','perp-note'],from:'arrive',to:'end'}
    ]},expect:[
      {target:'distance-path',anchor:'end',at:[.5,.64,.73,1],distanceTo:'distance-tip',equals:0},
      {target:'distance-tip',distanceTo:'pt-K',equals:0},
      {target:'distance',afterDraw:'distance-path',equals:'FK=15'}
    ]
  });
  const halfTitle=copy('$K$ is the midpoint of $BH$','점 $K$는 선분 $BH$의 중점이다');
  const shrink=(v)=>{
    const top=interp(G.B,G.A,v), foot=interp(G.B,G.H,v);
    return [
      triangle('scale-shape',G.B,top,foot,'#b5c6ee',{opacity:.59}),
      poly('scale-rim',[G.B,top,foot,G.B],blue,4.8,{opacity:.82}),
      dot('scale-top',top,blue,8.2),dot('scale-foot',foot,blue,8.2)
    ];
  };
  const midCopy=[
    small('midpoint-rule',249,copy('The midpoint theorem','삼각형의 중점 연결 정리'),blue),
    note('midpoint-1',318,copy('In triangle $BAH$, $M$ bisects $BA$,','삼각형 $BAH$에서 $M$은 $BA$의 중점이고'),29),
    note('midpoint-2',378,copy('and $MK$ is parallel to $AH$.','$MK$는 $AH$와 평행하다.'),29),
    formula('ratio',510,tex`\frac{BK}{BH}=\frac{BM}{BA}=\frac12`,47),
    split('midpoint-line',621),
    formula('short-leg',728,tex`BK=\frac{8t}{2}=4t`,47,orange)
  ];
  const mid=stop(5,halfTitle,[endFigure(1),shrink(.5),midCopy],2060,{
    beats:[{at:.26,nodes:stop(5,copy('Scale the triangle by half about $B$','점 $B$를 중심으로 각 변의 길이를 반으로 줄여 보자'),[endFigure(0),shrink(1),midCopy.slice(0,3)]).nodes}],
    timeline:{cues:{fit:1030},tracks:[
      {target:['scale-shape','scale-rim','scale-top','scale-foot'],from:0,to:'fit'},
      {target:['ratio','short-leg','midpoint-line','bk-val','kh-val','hf-val','equal-bk0','equal-kh0'],from:'fit',to:'end'},
      {target:'heading',from:'fit-120',to:'end'}
    ]}
  });
  const distance=stop(5,copy('How many copies of $FK$ fit around the triangle?',
    '삼각형의 둘레는 $FK$의 몇 배일까?'),[
    endFigure(2),mark('bk-val',plus(interp(G.B,G.K),[-46,33]),'4t',32,orange),
    note('reminder',254,copy('We know $BF=16t$ and $BK=4t$.','$BF=16t$이고 $BK=4t$이다.'),32),
    formula('distance-sum',380,tex`FK=BF-BK`,45),
    formula('distance-sub',492,tex`\phantom{FK}=16t-4t=${red('12t')}`,44),
    split('value-rule',596),
    note('use-data',667,copy('The given distance is $15$.','주어진 거리가 $15$이므로'),30),
    formula('distance',770,'12t=15',55,orange)
  ],2050,{timeline:{tracks:[
    {target:['reminder','distance-sum'],from:240,to:710,stagger:130},
    {target:'distance-sub',from:840,to:1270},
    {target:['value-rule','use-data','dist-mark-bar','dist-mark-cap0','dist-mark-cap1','dist-mark-qty'],from:1210,to:1570},
    {target:'distance',from:1570,to:'end'}
  ]},expect:[{target:'distance',after:'distance-sub',equals:'12t=15'}]});
  // First unroll three actual edges, then transfer the dimension line
  // under them. Both rows have the same origin and the same scale.
  const rowStart=101,scale=19.5,edges=[['B','A'],['A','F'],['B','F']];
  const edgeLengths=edges.map(e=>dist(...e));
  const perimeter=edgeLengths.reduce((s,v)=>s+v,0),copies=perimeter/FK;
  near(copies,3);
  const lengths=[
    formula('distance',251,tex`FK=12t=15`,40,orange),
    split('perimeter-rule',320),
    small('perimeter-label',395,copy('Perimeter of the triangle','삼각형의 둘레')),
    formula('perimeter',480,tex`${green('AB')}+${green('AF')}+${red('BF')}`,44),
    formula('add-lengths',575,tex`=${green('10t')}+${green('10t')}+${red('16t')}=36t`,42),
    formula('triple',673,tex`=3\times ${red('12t')}=3\times ${red('15')}`,45),
    formula('answer',792,tex`=45`,78,ink)
  ];
  function strip(id,p,q,color,dest,width,laid){
    const [dx,dy]=vec(p,q),origin=laid?dest:p;
    return seg(id,origin,plus(origin,[laid?width:Math.hypot(dx,dy),0]),color,laid?10:6,
      {pivot:origin,angle:laid?0:Math.atan2(dy,dx)/radians});
  }
  function sumView(stage){
    const S=summary,offset=mul([-sin,cos],69),units=stage>=2;
    return [
      endFigure(3,S),lengths.slice(0,stage<2?4:stage<6?5:7),
      edges.map(([p,q],i)=>{
        const x=rowStart+scale*edgeLengths.slice(0,i).reduce((s,v)=>s+v,0),w=edgeLengths[i]*scale;
        const color=i===2?orange:teal;
        return [strip('edge-copy'+i,S[p],S[q],color,[x,708],w,stage>=1),
          units&&mark('edge-size'+i,[x+w/2,671],Math.round(edgeLengths[i])+'t',30,color),
          units&&i>0&&seg('edge-cut'+i,[x,695],[x,721],ink,3)];
      }),
      units&&Array.from({length:Math.round(copies)},(_,i)=>{
        // All three copies start on the same dimension, then coincide
        // again at the common zero before the second and third slide out.
        const w=FK*scale,x=rowStart+w*Math.min(i,Math.max(0,stage-3));
        return [strip('unit-copy'+i,plus(S.K,offset),plus(S.F,offset),orange,[x,802],w,stage>=3),
          stage>=3+i&&mark('unit-size'+i,[x+w/2,766],String(Math.round(t*FK)),30,orange,{delay:.74}),
          stage>=3+i&&i>0&&seg('unit-cut'+i,[x,789],[x,815],ink,3,{delay:.74})];
      }),
      stage>=5&&[rowStart,rowStart+perimeter*scale].map((x,i)=>
        seg('extent'+i,[x,693],[x,816],muted,2,{dash:'5 6',delay:.82}))
    ];
  }
  const result=stop(5,copy('The perimeter of $ABF$ is three times $FK$','삼각형 $ABF$의 둘레는 $FK$의 세 배다'),
    sumView(6),6000,{
      beats:[{at:.055,nodes:stop(5,distance.title,[endFigure(3),lengths[0]]).nodes},
        ...[.18,.42,.51,.65,.735,.82].map((at,i)=>({at,nodes:stop(5,distance.title,sumView(i)).nodes,
        ...(i===0?{timeline:{tracks:[
          {target:['edge-copy0','edge-copy1','edge-copy2'],from:630,to:'end'}
        ]}}:i===1?{timeline:{tracks:[
          {target:['edge-copy0','edge-copy1','edge-copy2'],to:780,stagger:265}
        ]}}:{})
      }))],
      timeline:{tracks:[
        {target:'triple',to:440},{target:'heading',from:110,to:630},{target:'answer',from:570,to:'end'}
      ]},expect:[
        {target:'edge-copy0',anchor:'start',at:.18,distanceTo:'pt-B',equals:0},
        {target:'edge-copy1',anchor:'end',at:.18,distanceTo:'pt-F',equals:0},
        {target:'unit-copy0',anchor:'start',at:.51,distanceTo:{target:'dist-mark-bar',anchor:'start'},equals:0},
        {target:'edge-copy2',anchor:'end',at:[.42,.82,1],equals:[803,708]},
        {target:'unit-copy1',anchor:'end',at:[.735,.82,1],equals:[569,802]},
        {target:'unit-copy2',anchor:'end',at:[.82,1],equals:[803,802]},
        {target:'unit-copy0',anchor:'end',at:[.65,.82,1],equals:[335,802]},
        {target:'triple',at:.82,visible:false},{target:'answer',at:.91,visible:false},
        {target:'answer',equals:'=45',after:'triple'}
      ]});
  chaptersOut.push(scene(5,'perimeter',[meet,mid,distance,result]));
  const font=new URL('./conics-ko.ttf',import.meta.url);
  return {
    title:copy('Conic sections · The perimeter of a triangle','기하 29번 · 포물선과 쌍곡선으로 구하는 삼각형의 둘레'),appearance,lang:'en',languages:['en','ko'],inlineMath:true,
    fonts:existsSync(font)?[{family:'Conics KR',src:font,weight:[100,900],license:readFileSync(new URL('./OFL.txt',import.meta.url),'utf8')}]:[],
    theme:{bg,ink,muted,line:rule,accent:teal,accent2:orange,surface:'#ffffff',
      font:'"Conics KR", "Pretendard", "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif'},
    scenes:chaptersOut
  };
};
