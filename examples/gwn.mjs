// Generalized Winding Number — Hwan Heo, 2025-08-09.
// Each visual, including the two field plots, is constructed here at build time.
// Coordinates on the cube are in [-1,1]^3. Y points up. The hole is on +Y.
const copy=(en,ko)=>({en,ko});
// Additional paints for diagrams, ordered light then dark.
const appearance={
  '$accent':'blue',
  '#244db2':'blue',
  '#17397f':['#17397f','#a0bfff'],
  '#117a74':'accent',
  '#c03555':'rose',
  '#1a439f':'blue',
  '#173e91':'blue',
  '#245bff':'blue',
  '#1845af':'blue',
  '#a9bad6':'line',
  '#a6bbdd':'line',
  '#a5b7d5':'line',
  '#adc0df':'line',
  '#e7efff':['#e7efff','#1b2a40'],
  '#e7f5ff':['#e7f5ff','#1b2b40'],
  '#eff4ff':['#eff4ff','#192733'],
  '#dce7ff':['#dce7ff','#273957'],
  '#d9e9ff':['#d9e9ff','#273957'],
  '#e0efff':['#e0efff','#273957'],
  '#92a9d0':['#8196bb','#788daa'],
  '#93a4c2':['#879cbb','#778ba4']
};
export default function gwn({text, numberText, math, tex, line, rect, circle, polyline, path, expr:E,
    view3d, rod3d, sphere3d, mesh3d, THREE, fromThree, group, bridge, project3d}) {
  const PI = Math.PI, tau = 2 * PI, range = n => Array.from({length:n}, (_,i) => i);
  const {abs, cos, sin, atan2, hypot, sqrt} = Math;
  const times = (p,s) => p.map(a=>a*s), add = (p,q) => p.map((a,i)=>a+q[i]);
  const sub = (p,q) => add(p,times(q,-1)), lerp = (p,q,t) => add(p,times(sub(q,p),t));
  const dot = (p,q) => p.reduce((s,a,i)=>s+a*q[i],0);
  const cross = ([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
  const norm = p => hypot(...p), unit = p => times(p,1/norm(p));
  const near = (a,b,tol=1e-9) => { if (!(abs(a-b)<tol)) throw Error(a+' != '+b); };
  const O=[0,0,0], lid=5;
  // Local frames (outward normal, u, v). u × v = n on every face.
  const frames = [
    [[1,0,0],[0,1,0],[0,0,1]], [[-1,0,0],[0,0,1],[0,1,0]],
    [[0,0,1],[1,0,0],[0,1,0]], [[0,0,-1],[0,1,0],[1,0,0]],
    [[0,-1,0],[1,0,0],[0,0,1]], [[0,1,0],[0,0,1],[1,0,0]]
  ];
  const squares=frames.map(([n,u,v])=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(
    ([a,b])=>add(n,add(times(u,a),times(v,b)))));
  const triangles=squares.flatMap(([a,b,c,d])=>[[a,b,c],[a,c,d]]);
  // Signed solid angle, van Oosterom & Strackee. A point on a face is
  // excluded from the domain. atan2 preserves the branch of the angle.
  function omega(face,p) {
    const [a,b,c]=face.map(q=>unit(sub(q,p)));
    return 2*atan2(dot(a,cross(b,c)),1+dot(a,b)+dot(b,c)+dot(c,a));
  }
  const wind=(y,open=true)=>triangles.slice(0,open?10:12)
    .reduce((sum,f)=>sum+omega(f,[0,y,0]),0)/(4*PI);
  const unsigned=y=>Math.min(abs(y+1),hypot(1,Math.max(0,y-1,-1-y)));
  const repaired=y=>abs(y)-1;
  for(const f of triangles)near(omega(f,O),PI/3);
  near(wind(0,false),1); near(wind(1.5,false),0); near(wind(0),5/6);
  near(wind(1),.5); near(wind(-1+1e-7)-wind(-1-1e-7),1,1e-6);
  near(unsigned(1),1); near(repaired(1),0);

  const ink='#142343', blue='#214FDA', sky='#729CFC', pale='#DCE7FF',
    orange='#DE481D', red='#C03555', green='#117A74', muted='#536581',
    rule='#BCCADF', paper='#F7F9FD', white='#FFFFFF';
  const theme={bg:paper,ink,accent:blue,accent2:orange,line:rule,muted,surface:white,
    font:'"Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", "Helvetica Neue", Arial, sans-serif'};
  const T=(id,x,y,value,size=29,o={})=>text(id,x,y,value,{size,tracking:-.6,...o});
  const M=(id,x,y,v,size=38,o={})=>math(id,x,y,v,{size,...o});
  const L=(id,a,b,stroke=rule,strokeWidth=2,o={})=>line(id,...a,...b,{stroke,strokeWidth,...o});
  const P=(id,points,stroke,strokeWidth=3,o={})=>polyline(id,points,{stroke,strokeWidth,...o});
  const C=(id,p,r,fill,o={})=>circle(id,...p,r,{fill,...o});
  const color=(s,c=blue)=>tex`{\color{${c}}{${s}}}`, pp=color('p',orange);
  const label=(id,x,y,value,c=blue)=>T(id,x,y,value,24,{weight:700,fill:c});
  const note=(id,x,y,value,opts={})=>T(id,x,y,value,28,{lineHeight:45,fill:muted,...opts});
  const heading=(id,x,y,value,size=55,o={})=>T(id,x,y,value,size,{lineHeight:size*1.32,weight:750,tracking:-2,...o});
  const arc=(p,r,a,b,n=46)=>range(n+1).map(i=>add(p,[r*cos(a+(b-a)*i/n),-r*sin(a+(b-a)*i/n)]));
  const ring=(id,p,r,c=rule,sw=2,o={})=>C(id,p,r,'none',{stroke:c,strokeWidth:sw,...o});
  const probe=(p,dx=26,dy=22)=>[C('probe-halo',p,15,white),C('probe',p,10,orange),
    M('probe-p',p[0]+dx,p[1]+dy,'p',32,{fill:orange,align:'middle'})];
  const step=(nodes,duration=1000,extra={})=>({nodes,duration,...extra});
  const scene=(id,title,steps)=>({id,title,steps,bare:true});
  function mast(no,section,claim,interactive=false){
    return [
      P('emblem',arc([98,67],15,.2,5.67),blue,4),
      C('emblem-p',[98,67],4.5,orange),
      T('chapter',130,67,section,23,{weight:700,fill:blue}),
      T('series',1518,67,'GENERALIZED WINDING NUMBER     /     '+('0'+no).slice(-2),20,
        {align:'end',font:'mono',tracking:1,fill:muted}),
      heading('claim',78,152,claim,52,{maxWidth:1446,delay:.04,span:.57}),
      interactive&&T('drag',1516,840,copy('Drag to rotate   ·   Double-click to reset','드래그로 회전   ·   더블클릭으로 복원'),21,{align:'end',fill:muted})
    ];
  }
  const foot=(txt,limit=1410)=>[
    L('foot-line',[82,790],[1518,790],rule,1.5),T('foot-txt',83,839,txt,25,{fill:muted,maxWidth:limit})];
  const slides=[];
  const ball=(id,p,r,color)=>sphere3d(id,p,r,{color});
  const rod=(id,a,b,r,color)=>rod3d(id,a,b,r,{color});
  const view=(id,box,cam,objects,label)=>view3d(id,...box,{camera:cam,objects,label:label.en??label,interactive:true});

  // The filled and wireframe cubes use the very same oriented triangles.
  const edgeList=[];
  for(const q of squares) for(let j=0;j<4;j++) {
    const a=q[j],b=q[(j+1)%4];
    if(String(a)<String(b))edgeList.push([a,b]);
  }
  function cube({wire=false,open=true,measure=false,rays=false,y=0}={}) {
    const objects=[];
    for(let i=0;i<(open?10:12);i++){
      const f=triangles[i],fc=Math.floor(i/2);
      const tint=[['#709EFF','#5D8CFE'],['#96B7FF','#80A9FF'],['#3869EB','#487AFA'],
        ['#ACCCFF','#BFDAFF'],['#D8EAFF','#BFD9FF'],['#496DEC','#638AFC']][fc][i%2];
      if(!wire)objects.push(mesh3d('wall-'+i,{positions:f.flat(),indices:[0,1,2]},
        {color:tint}));
      if(i%2===0)objects.push(rod('diag-'+fc,f[0],f[2],wire?.005:.006,wire?'#81A4EB':'#E0EFFF'));
    }
    for(const [i,[a,b]] of edgeList.entries())objects.push(
      rod('edge-'+i,a,b,a[1]===1&&b[1]===1?.015:.011,'#244DB2'));
    for(const [i,q] of [...squares[4],...squares[lid]].entries())
      objects.push(ball('corner-'+i,q,.028,'#17397F'));
    if(rays)for(const [i,v] of squares[lid].entries())
      objects.push(rod('sight-'+i,O,v,.006,'#FF9569'));
    if(measure)objects.push(rod('radius',O,[0,0,-1],.017,'#FF602F'),ball('near',[0,0,-1],.046,'#FF773C'));
    objects.push(ball('p',[0,y,0],.099,'#FF5825'));
    return objects;
  }
  const coverCam={yaw:-31,pitch:57,distance:7.3,fov:31,target:[0,.02,0]};
  const coverModel=(cam,opts={})=>view('box',[731,33,853,813],cam,cube(opts),copy('An open cube with a point at its center','윗면이 빠진 정육면체와 중심점'));
  function opening(k) {
    return [
      coverModel(k?{...coverCam,yaw:26,pitch:60}:coverCam,{measure:k===1,rays:k===0}),
      P('emblem',arc([103,94],20,.2,5.67),blue,5),C('emblem-p',[103,94],5,orange),
      T('chapter',144,94,k?copy('Signed distance field','부호 거리장  ·  Signed Distance Field'):'Generalized Winding Number',31,
        {weight:700,tracking:-.5,fill:blue}),
      heading('opener',79,330,k?copy('One unit to the wall.\nWhich sign?','중심에서 벽까지 1.\n부호는 어떻게 정할까?'):copy('Does an open box\nhave an inside?','한 면이 빠진 상자도\n안팎을 가릴 수 있을까?'),67,{maxWidth:715}),
      k?[
        M('signed',83,531,tex`\mathrm{SDF}(${pp})=\begin{cases}-d&\text{inside}\\+d&\text{outside}\end{cases}`,39,{maxWidth:640}),
        note('intro-note',83,698,copy('The opening connects the center to the outside.\nA flood fill from outside reaches the center.','입구를 통해 바깥과 이어져 있습니다.\n바깥에서부터 채우면 중심까지 닿습니다.'),{maxWidth:667})
      ]:[
        note('intro-note',85,536,copy('How much of the view does a mesh cover?\nUse that to choose the sign of a distance.','삼각형 메시가 한 점을 얼마나 감싸는지 세어\n거리의 부호를 정하는 방법'),{size:31,lineHeight:49,maxWidth:690}),
        T('credit',85,795,copy('Hwan Heo     /     9 August 2025','원문   Hwan Heo     /     2025. 08. 09.'),23,{font:'mono',tracking:0,fill:muted})
      ],
      T('drag',1513,844,copy('Drag to rotate   ·   Double-click to reset','드래그로 회전   ·   더블클릭으로 복원'),21,{align:'end',fill:muted})
    ];
  }
  slides.push(scene('open-box',copy('Does an open box have an inside?','한 면이 빠진 상자도 안팎을 가릴 수 있을까?'),[
    step(opening(0),0),step(opening(1),1500)]));

  // One unbroken path. The point runs along a square, while its radial
  // projection runs along the unit circle. Angles are continuously unwrapped.
  const square=[[1,-1],[1,1],[-1,1],[-1,-1],[1,-1]];
  const atPath=t=>{const i=Math.min(3,Math.floor(t));return lerp(square[i],square[i+1],t-i)};
  const arg=t=>{const [x,y]=atPath(t);const a=atan2(y,x)+PI/4;return a< -1e-10?a+tau:a};
  // At t=4 the ordinary principal argument returns to its starting value.
  const turn=t=>t===4?tau:arg(t);
  const angleSum=(p)=>square.slice(0,4).map((v,i)=>{
    const [x,y]=sub(v,p),[u,w]=sub(square[i+1],p);return atan2(x*w-y*u,x*u+y*w);
  });
  near(angleSum([0,0]).reduce((a,b)=>a+b),tau);
  near(angleSum([2,0]).reduce((a,b)=>a+b),0);
  const piv=[413,482],side=218,radius=129;
  const plane=([x,y])=>[piv[0]+x*side,piv[1]-y*side];
  const rays=square.map(plane),theta0=-PI/4;
  // Travel is measured in sides of the square. Each side contributes
  // one quarter-turn, with a nonuniform angle within the current side.
  const clip=v=>E.min(1,E.max(0,v));
  const along=i=>clip(E.sub('travel',i));
  const walkGeometry={
    edge:E.min(3,E.floor('travel')),
    local:E.sub('travel','edge'),
    z:E.add(square[0],...range(4).map(i=>E.mul(along(i),sub(square[i+1],square[i])))),
    point:E.add(piv,E.mul(side,[E.x('z'),E.neg(E.y('z'))])),
    angle:E.add(E.mul(PI/2,'edge'),PI/4,E.atan(E.sub(E.mul(2,'local'),1))),
    counter:[E.add(822,E.mul(632/tau,'angle')),530]
  };
  const arcSteps=80;
  const liveArc=range(arcSteps+1).map(i=>{
    const phase=E.add(theta0,E.mul(i/arcSteps,'angle'));
    return E.add(piv,E.mul(radius,[E.cos(phase),E.neg(E.sin(phase))]));
  });
  // The next scene unrolls this completed circle, with no shared input.
  const sweep=P('sweep',arc(piv,radius,theta0,theta0+tau,arcSteps),blue,6);
  const unitTip=C('unit-tip',sweep.points.at(-1),7.5,blue,{stroke:white,strokeWidth:2});
  const reached=i=>clip(E.add(1,E.mul(14,E.sub('travel',i))));
  function walk(t) {
    return [
      mast(2,copy('Winding in the plane','평면의 감김수'),copy('How far does the ray from p to z turn?','p에서 z를 바라보는 시선은 얼마나 돌았을까?')),
      P('perimeter',rays,'#A9BAD6',4),
      ring('unit-circle',piv,radius,'#A6BBDD',2.4,{dash:'6 7'}),
      range(4).map(i=>[
        L('trace-'+i,rays[i],rays[i],blue,7,{bind:{
          to:E.add(rays[i],E.mul(along(i),sub(rays[i+1],rays[i]))),opacity:clip(E.mul(24,along(i)))}}),
        C('corner-'+i,rays[i],6.5,'#A5B7D5'),
        C('knot-'+i,rays[i],6.5,blue,{bind:{opacity:reached(i)}})
      ]),
      P('wedge',[],'none',0,{fill:pale,bind:{points:[piv,...liveArc,piv]}}),
      L('base-ray',piv,rays[0],muted,2,{dash:'7 8'}),
      {...sweep,bind:{points:liveArc}},
      L('spoke',piv,piv,ink,3.5,{bind:{to:'point'}}),
      {...unitTip,bind:{position:liveArc.at(-1)}},
      C('walker',piv,10,ink,{stroke:white,strokeWidth:3,bind:{position:'point'}}),
      probe(piv,-23,27),
      M('z-label',0,0,'z',32,{align:'middle',bind:{position:E.add('point',
        [E.mul(29,E.x('z')),E.mul(-21,E.y('z'))])}}),
      label('turn-kicker',818,277,copy('Counterclockwise is positive, clockwise negative','반시계 방향은 양수, 시계 방향은 음수')),
      M('turn-rule',816,394,tex`w(${pp})=\frac{${color('\\Delta\\theta')}}{2\pi}`,57),
      L('counter-bg',[822,530],[1454,530],pale,11),
      L('counter-fill',[822,530],[822,530],blue,11,{bind:{to:'counter'}}),
      range(5).map(i=>[
        L('tick-base-'+i,[822+i*158,521],[822+i*158,540],'#92A9D0',2.5),
        L('tick-'+i,[822+i*158,521],[822+i*158,540],blue,2.5,{bind:{opacity:reached(i)}}),
        M('tick-l-'+i,822+i*158,579,['0',tex`\pi/2`,tex`\pi`,tex`3\pi/2`,tex`2\pi`][i],27,{fill:muted,align:'middle'})]),
      C('counter-end',piv,10,blue,{stroke:white,strokeWidth:3,bind:{position:'counter'}}),
      t==null?[
        M('angle-label',818,684,tex`\Delta\theta\approx`,43,{fill:blue}),
        numberText('angle-value',1026,684,0,{align:'end',size:42,precision:2,fill:blue,weight:620,bind:{number:E.div('angle',PI)}}),
        M('angle-unit',1033,684,tex`\pi`,43,{fill:blue})
      ]:M('turn-result',818,684,t===0?tex`\Delta\theta=0`:t===1?
        tex`${color('\\Delta\\theta')}=\pi/2\quad\Rightarrow\quad w_{1}=\tfrac14`:
        tex`${color('\\Delta\\theta')}=2\pi\quad\Rightarrow\quad w(${pp})=${color('1')}`,43,{morph:false}),
      foot(copy('Follow z along the path and add up the angles swept out by the ray from p.','움직이는 점 z를 따라가며, p에서 z로 향하는 선이 쓸고 간 각도를 누적합니다.'))
    ];
  }
  function walkTo(a,b){
    const lead=180,moving=(b-a)*920,duration=lead+moving+260;
    const at=[.19,.375,.81].map(f=>(lead+moving*f)/duration);
    const time=t=>a+(b-a)*(t*duration-lead)/moving;
    // Independent check: direct radial projection and the unwrapped atan2.
    const projected=t=>plane(times(unit(atPath(time(t))),radius/side));
    return step(walk(b),duration,{ease:'linear',params:{travel:b},beats:[
      {at:lead/duration,nodes:walk(),params:{travel:a}},
      {at:(lead+moving)/duration,nodes:walk(),params:{travel:b}}
    ],expect:[
      {target:'walker',at,equals:t=>plane(atPath(time(t)))},
      {target:'spoke',anchor:'end',at,distanceTo:'walker',equals:0},
      {target:'unit-tip',at,equals:projected,tolerance:.05},
      {target:'sweep',anchor:'end',at,distanceTo:'unit-tip',equals:0},
      {target:'counter-end',at,equals:t=>[822+632*turn(time(t))/tau,530]},
      {target:'angle-value',at,equals:t=>turn(time(t))/PI,tolerance:.00501}
    ]});
  }
  slides.push({...scene('angle',copy('Tracking a ray in the plane','평면에서 시선이 도는 각도'),[
    step(walk(0),0,{params:{travel:0}}),walkTo(0,1),walkTo(1,4)]),derive:walkGeometry});

  // Cauchy integral: the radial part telescopes. The unwrapped argument need
  // not return to its original value. Both curves are sampled from atPath().
  function integral(k) {
    const x=t=>121+144*t;
    const radial=t=>375-235*(Math.log(norm(atPath(t)))-Math.log(sqrt(2)));
    const phase=t=>691-166*turn(t)/tau;
    const plot=(id,fn,c)=>P(id,range(193).map(i=>[x(i/48),fn(i/48)]),c,5);
    const forms=[
      tex`\frac{dz}{z-${pp}}=d\ln ${color('r',green)}+i\,d${color('\\theta')}`,
      tex`\oint_C\frac{dz}{z-${pp}}=${color('\\Delta\\ln r',green)}+i\,${color('\\Delta\\theta')}`,
      tex`\frac{1}{2\pi i}\oint_C\frac{dz}{z-${pp}}=\frac{${color('\\Delta\\theta')}}{2\pi}`
    ];
    return [
      mast(3,copy('The Cauchy integral','코시 적분'),k===2?copy('Divide by one full turn to get the winding number','각도를 한 바퀴의 크기로 나누면 감김수입니다'):copy('The distance returns to its start. The angle keeps going.','한 바퀴 뒤, 거리는 같아도 각도는 달라집니다')),
      range(5).map(i=>L('log-guide'+i,[x(i),339],[x(i),708],rule,1.5,{dash:'5 8'})),
      M('radial-name',118,279,tex`\ln r`,35,{fill:green}),
      M('phase-name',118,526,tex`\Delta\theta`,35,{fill:blue}),
      L('radial-ref',[121,375],[697,375],green,1.5,{dash:'6 7'}),
      L('phase-ref',[121,691],[697,691],rule,2),
      plot('log-r',radial,green),plot('arg-z',phase,blue),
      [0,4].map(t=>[C('r-dot'+t,[x(t),radial(t)],7,green),C('a-dot'+t,[x(t),phase(t)],7,blue),
        T('start'+t,x(t),735,t?copy('End','도착'):copy('Start','출발'),23,{fill:muted,align:'middle'})]),
      M('max-a',710,505,'2\\pi',29,{fill:blue}),M('min-a',90,693,'0',27,{fill:muted}),
      M('polar',836,299,tex`z-${pp}=${color('r',green)}e^{i${color('\\theta')}}`,44),
      M('derivation',836,460,forms[k],42,{maxWidth:668}),
      note('log-explain',836,638,[
        copy('Track the angle continuously along the path.\nThe two terms measure changes in r and θ.','경로를 따라 편각을 연속해서 잽니다.\n거리 r와 각도 θ의 변화가 두 항으로 나뉩니다.'),
        copy('The path closes, so the radial term vanishes.\nThe angle still records one full turn.','출발점과 도착점이 같아서 거리 항은 0입니다.\n각도 항에는 한 바퀴가 남습니다.'),
        copy('The ray ends where it started, so the total\nangle must be an integer multiple of 2π.','처음과 같은 방향으로 돌아오려면\n각도의 총변화는 2π의 정수배여야 합니다.')
      ][k],{maxWidth:660}),
      foot(copy('We move at constant speed along the square. The point p stays off the path.','앞의 정사각형을 각 변에서 같은 속도로 따라간 예입니다. 기준점 p는 경로 위에 놓이지 않습니다.'))
    ];
  }
  // The near edge is seen clockwise. The other three edges retrace
  // the same viewing directions in reverse order.
  const outsideP=[2,0], outsideAngles=angleSum(outsideP);
  const clockwise=outsideAngles[0], counter=outsideAngles.slice(1).reduce((a,b)=>a+b,0);
  near(clockwise,-PI/2); near(counter,PI/2);
  // Use the very same directed edges when the observer moves outside.
  const frameEdges=(edges,k)=>range(4).map(j=>{
    const c=(j===0?k>=1:k>=2)?(j===0?red:blue):muted;
    return [L('ext-edge'+j,edges[j],edges[j+1],c,5),
      L('ext-arrow'+j,lerp(edges[j],edges[j+1],.42),lerp(edges[j],edges[j+1],.54),c,5,{arrow:true})];
  });
  function exterior(k){
    const onPlane=([x,y])=>[321+196*x,483-196*y], p=onPlane(outsideP);
    const edges=square.map(onPlane), start=5*PI/4;
    const a=arc(p,116,start,start+clockwise);
    // This arc extends into the meridian in scene 4. Match the entire
    // circle at both ends so every point stays on the expanding circle.
    const b=arc(p,165,start+clockwise,start+clockwise+tau,96);
    return [
      mast(3,copy('Winding outside the path','경로 바깥의 감김수'),copy('Outside the square, opposite turns cancel','관측점이 사각형 밖에 있으면 두 회전이 상쇄됩니다')),
      P('outside-wedge',[p,edges[0],edges[1],p],'none',0,{fill:'#E7EFFF'}),
      range(4).map(j=>L('ext-ray'+j,p,edges[j],j<2?'#839CBB':rule,2,{dash:'6 7'})),
      frameEdges(edges,k),
      P('negative-arc',a,red,5,{arrow:k>0,draw:k>0?1:0}),
      P('positive-arc',b,blue,5,{arrow:k>1,draw:k>1?counter/tau:0}),
      probe(p,26,20),
      T('outside-info',827,277,copy('Trace the square in the same direction.','같은 방향으로 사각형을 따라갑니다.'),29,{fill:muted}),
      k>=1&&[L('ext-a-key',[831,369],[874,369],red,6),
        T('ext-a',898,369,copy('Near edge, clockwise','가까운 한 변은 시계 방향'),29,{fill:red,weight:650}),
        M('ext-a-val',1470,369,tex`-\pi/2`,36,{align:'end',fill:red})],
      k>=2&&[L('ext-b-key',[831,453],[874,453],blue,6),
        T('ext-b',898,453,copy('Other edges, counterclockwise','나머지 세 변은 반시계 방향'),29,{fill:blue,weight:650}),
        M('ext-b-val',1470,453,tex`+\pi/2`,36,{align:'end',fill:blue})],
      k===3&&M('ext-total',826,627,tex`w(${pp})=\frac{${color('-\\pi/2',red)}${color('+\\pi/2')}}{2\pi}=0`,45,{maxWidth:661}),
      foot(copy('From p, the ray sweeps the same angles once in each direction.','관측점 p에서 보면 같은 각도 범위를 서로 반대 방향으로 한 번씩 지나갑니다.'))
    ];
  }
  slides.push(scene('cauchy',copy('The Cauchy integral and cancellation','코시 적분과 바깥에서의 상쇄'),[
    ...[0,1,2].map(k=>step(integral(k),k?1260:0)),
    step(exterior(3))
  ]));

  // A thin spherical graticule leaves the centre and all rays visible.
  const ringMesh=fromThree('circle',new THREE.TorusGeometry(1,.0055,5,64))[0].geometry;
  function globe(){
    return [
      range(6).map(i=>mesh3d('longitude'+i,ringMesh,{rotation:[0,i*30,0],color:'#92B2DC'})),
      range(5).map(i=>{
        const phi=(i-2)*PI/6;
        return mesh3d('latitude'+i,ringMesh,{rotation:[90,0,0],position:[0,sin(phi),0],
          scale:cos(phi),color:'#92B2DC'});
      })
    ];
  }
  // Split the unit sphere into the exact radial images of the 12 triangles.
  // Each has a spherical excess of pi/3. The rendered chord mesh is sampled.
  function sphereTriangle(f,n=13,flatFace=false) {
    const positions=[],indices=[],normals=[];
    for(let i=0;i<=n;i++)for(let j=0;j<=i;j++){
      const d=positions.length/3;
      const p=add(add(times(f[0],1-i/n),times(f[1],(i-j)/n)),times(f[2],j/n));
      const q=flatFace?p:unit(p);
      positions.push(...q);normals.push(...(flatFace?unit(cross(sub(f[1],f[0]),sub(f[2],f[0]))):q));
      if(j)indices.push(d-i-1,d-1,d);
      if(j>0&&j<i)indices.push(d-i-1,d,d-i);
    }
    return {positions,indices,normals};
  }
  // Grow or remove the individual patches about their own surface points.
  // This prevents the missing cap from appearing to sink into the sphere.
  function localise(g,at) {
    return {...g,positions:g.positions.map((v,i)=>v-at[i%3])};
  }
  const centres=triangles.map((f,i)=>i>=10?[0,1,0]:unit(f.reduce(add,O)));
  const tiles=triangles.map((f,i)=>localise(sphereTriangle(f),centres[i]));
  const tile=(i,c,s=1)=>mesh3d('area'+i,tiles[i],{position:times(centres[i],s),color:c,scale:s,morph:true});
  const patchColors=['#376DFF','#648EFA','#6895FC','#88AEFF','#608BFE','#497CFF',
    '#82ACFF','#5588FA','#5076ED','#99BEFF','#FF9C66','#FF734A'];
  function tube(vertices,r){
    const curve=new THREE.CatmullRomCurve3(vertices.map(q=>new THREE.Vector3(...q)));
    return fromThree('arc',new THREE.TubeGeometry(curve,26,r,5,false))[0].geometry;
  }
  const seams=[],keys=new Set();
  for(const [i,triangle] of triangles.entries())for(let j=0;j<3;j++){
    const a=triangle[j],b=triangle[(j+1)%3],key=[String(a),String(b)].sort().join('|');
    if(keys.has(key))continue;
    keys.add(key);
    const position=unit(add(a,b));
    const curve=tube(range(13).map(k=>times(unit(lerp(a,b,k/12)),1.001)),.007);
    const straight=tube(range(13).map(k=>times(lerp(a,b,k/12),1.001)),.007);
    seams.push({face:i,position,g:localise(curve,position),flat:localise(straight,position)});
  }
  const seamsTo=n=>seams.map(({g,face,position},i)=>face<n&&mesh3d('seam'+i,g,{position,color:'#E7F5FF'}));
  function projection(k) {
    const f=triangles[0].map(q=>times(q,1.42));
    const c={yaw:k===0?-27:k===1?-21:20,pitch:k===0?11:k===1?16:24,
      fov:k===2?29:28,distance:8.2,target:[.69,.02,0]};
    const parts=[
      globe(),ball('p',O,.075,'#FF5424'),
      mesh3d('source',{positions:f.flat(),indices:[0,1,2]},{color:'#7B9EF7'}),
      f.map((q,i)=>[rod('cone-'+i,O,q,.009,'#F3834E'),rod('side-'+i,q,f[(i+1)%3],.014,'#1A439F'),
        ball('tip-'+i,q,.032,'#173E91')]),
      k>0&&[tile(0,'#245BFF',1.008),seamsTo(1),
        f.map((q,i)=>ball('boundary'+i,unit(q),.027,'#1845AF'))]
    ];
    const eq=[
      tex`w(${pp})=\frac{1}{2\pi}\sum_i${color('\\theta_i')}`,
      tex`w(${pp})=\frac{1}{4\pi}\sum_f${color('\\Omega_f')}`,
      tex`w(${pp})=\frac{1}{4\pi}\sum_f${color('\\Omega_f')}`
    ];
    return [
      mast(4,copy('Solid angle','입체각  ·  Solid angle'),k===0?copy('What replaces a line segment in three dimensions?','평면의 선분을 공간의 삼각형으로 바꾸면?'):copy('Solid angle measures area on the unit sphere','단위구에 비친 넓이가 입체각입니다'),true),
      view('sphere-view',[30,189,842,592],c,parts,copy('A triangle projected onto a unit sphere from its center','중심점에서 삼각형을 단위구에 투영한 구면삼각형')),
      label('projection-kind',902,299,k?copy('In 3D, measure spherical area','공간에서는 구면의 넓이'):copy('In 2D, measure arc length','평면에서는 원호의 길이')),
      M('projection-eq',897,428,eq[k],50,{maxWidth:593}),
      note('projection-note',900,618,k===0?copy('Add the arcs on the unit circle.\nOne full turn covers 2π.','각 선분이 단위원에 그리는 호를 더합니다.\n원의 둘레 2π가 한 바퀴입니다.'):
        k===1?copy('The three rays pierce the unit sphere.\nThe blue patch is one face’s contribution.','세 꼭짓점을 향해 뻗은 선이 단위구를 뚫습니다.\n그 사이의 파란 구면 조각이 한 면의 몫입니다.'):
        copy('Sum the signed solid angles of all triangles.\nDivide by 4π, the area of the unit sphere.','각 삼각형의 입체각에 방향에 따른 부호를 붙여\n더한 뒤, 구 전체의 넓이 4π로 나눕니다.'),{maxWidth:616}),
      foot(k?copy('Count every face, even hidden ones. If two faces overlap in projection, count both.','가려진 면까지 모두 더합니다. 같은 방향에 겹친 면도 각각 셉니다.'):copy('Draw rays from the orange point p to the three vertices of the triangle.','주황색 점 p에서 삼각형의 세 꼭짓점까지 시선을 뻗습니다.'),960)
    ];
  }
  slides.push(scene('sphere',copy('From arcs to areas','단위원의 호에서 단위구의 넓이로'),[0,1,2].map(k=>step(projection(k),[0,1270,1840][k]))));

  // Cross-section through the normal and the sight line. Only the infinitesimal
  // area is magnified. Its perpendicular projection scales by exactly cos(a).
  // One unit tangent and its normal. Interpolating the two end poses
  // directly would shorten the patch by 13.4% halfway through the turn.
  const sectionGeometry={
    eyeX:E.add(142,E.mul(261,'reach')),center:['eyeX',511],
    tangent:[E.sin('tilt'),E.cos('tilt')],perp:[E.cos('tilt'),E.neg(E.sin('tilt'))],
    tipA:E.sub('center',E.mul(113,'tangent')),tipB:E.add('center',E.mul(113,'tangent')),
    shadowX:E.sub('eyeX',111),shadowA:['shadowX',E.y('tipA')],shadowB:['shadowX',E.y('tipB')],
    relative:E.div(E.cos('tilt'),E.mul('reach','reach'))
  };
  const sectionInputs=k=>({tilt:k?PI/3:0,reach:k>=2?2:1});
  function density(k) {
    const p=[142,511],x=[k<2?403:664,511],a=k===0?0:PI/3;
    const n=[cos(a),-sin(a)],e=[sin(a),cos(a)],edge=113;
    const top=add(x,times(e,-edge)),bottom=add(x,times(e,edge));
    const q=[x[0]-111,x[1]],lo=add(q,[0,edge*cos(a)]),hi=add(q,[0,-edge*cos(a)]);
    // The next chapter takes over the stationary final cross section.
    const live=bind=>k===3?{}:{bind};
    const at=(u,v)=>live({position:E.add(u,v)});
    const span=(from,to)=>live({from,to});
    const wedge=range(25).map(i=>{
      const t=E.mul(i/24,'tilt');
      return E.add('center',E.mul(56,[E.cos(t),E.neg(E.sin(t))]));
    });
    const cn=color('\\cos\\alpha',blue),rr=color('r',green);
    // Follow the same differential into the integral in the next scene.
    // The two sides of the fraction change together when cos(alpha) expands.
    const patch=tex`\term{solid}{d\Omega}`;
    const ratio=(top,bottom)=>tex`\frac{\term{projection}{${top}}}{\term{distance}{${bottom}}}`;
    const deriv=[
      tex`${patch}=${ratio(color('dA_{\\perp}'),rr+'^2')}`,
      tex`${patch}=${ratio(cn,rr+'^2')}\,dA`,
      tex`${patch}=${ratio(cn,rr+'^2')}\,dA`,
      tex`${patch}=${ratio(color('(x-p)\\cdot\\mathbf n_x'),color('\\lVert x-p\\rVert^3',green))}\,dA`
    ];
    return [
      mast(5,copy('Sign and magnitude','입체각의 부호와 크기'),[
        copy('How much smaller does a tilted face look?','비스듬히 기울어진 면은 얼마나 작게 보일까?'),copy('A 60° tilt halves the projected area','법선이 60° 기울면 투영 면적은 절반입니다'),
        copy('Double the distance and the solid angle drops to a quarter','거리가 두 배가 되면 입체각은 4분의 1로 줄어듭니다'),copy('The dot product sets the sign','법선과 시선의 내적이 부호를 정합니다')
      ][k]),
      L('line-of-sight',p,[x[0]+181,x[1]],'#9CAECB',2.5,{dash:'7 8',...live({to:E.add('center',[181,0])})}),
      L('proj-1',top,hi,rule,2.4,{dash:'6 6',...span('tipA','shadowA')}),
      L('proj-2',bottom,lo,rule,2.4,{dash:'6 6',...span('tipB','shadowB')}),
      L('area-shadow',hi,lo,blue,9,span('shadowA','shadowB')),
      M('shadow-label',q[0],hi[1]-42,tex`dA_{\perp}`,32,{fill:blue,align:'middle',...at('shadowA',[0,-42])}),
      L('surface-patch',top,bottom,ink,9,span('tipA','tipB')),
      M('area-label',bottom[0]+19,bottom[1]+34,'dA',31,at('tipB',[19,34])),
      L('normal',x,add(x,times(n,172)),blue,4.5,{arrow:true,...span('center',E.add('center',E.mul(172,'perp')))}),
      M('normal-label',x[0]+n[0]*189+10,x[1]+n[1]*189-18,tex`\mathbf n_x`,32,
        {fill:blue,...at(E.add('center',E.mul(189,'perp')),[10,-18])}),
      k>0&&[P('alpha',arc(x,56,0,a,24),blue,3,live({points:wedge})),
        M('alpha-label',x[0]+83,x[1]-48,tex`\alpha`,32,{fill:blue,...live({position:E.add('center',[83,-48]),opacity:clip(E.mul(7,E.sub('tilt',.61)))})})],
      C('sample-x',x,8.5,ink,{stroke:paper,strokeWidth:2,...live({position:'center'})}),
      M('x-label',x[0]-27,x[1]+26,'x',31,at('center',[-27,26])),
      probe(p,-16,-37),
      L('d-meter',[p[0],700],[x[0],700],green,2.6,live({to:['eyeX',700]})),
      L('meter-end0',[142,688],[142,712],green,2.6),
      L('meter-end1',[x[0],688],[x[0],712],green,2.6,span(['eyeX',688],['eyeX',712])),
      M('radius-label',(p[0]+x[0])/2,669,k<2?'r_0':'2r_0',31,
        {fill:green,align:'middle',...live({x:E.add(142,E.mul(130.5,'reach'))})}),
      k<3&&[
        label('ratio-label',912,677,copy('Solid angle vs. initial value','처음 입체각에 대한 비율'),green),
        numberText('ratio-value',1488,677,0,{size:32,fill:green,weight:700,align:'end',precision:1,suffix:'%',
          bind:{number:E.mul(100,'relative')}}),
        L('ratio-base',[912,723],[1488,723],pale,13),
        L('ratio-fill',[912,723],[1488,723],green,13,{bind:{to:[E.add(912,E.mul(576,'relative')),723]}})
      ],
      label('density-label',913,298,k===3?copy('The outward normal and the ray','바깥쪽 단위 법선과 시선의 관계'):copy('Project onto a plane perpendicular to the ray','면적을 시선에 수직인 평면으로 투영')),
      M('solid-density',909,430,deriv[k],45,{maxWidth:603}),
      M('density-fact',909,594,[
        tex`${color('dA_{\\perp}')}=dA`,tex`${color('\\cos 60^\\circ')}=\tfrac12`,
        tex`\frac{d\Omega}{d\Omega_0}=\frac12\left(\frac{r_0}{2r_0}\right)^2=\frac18`,tex`${cn}=\frac{(x-p)\cdot\mathbf n_x}{\lVert x-p\rVert}`
      ][k],37,{maxWidth:601,morph:false}),
      foot(k===3?copy('A face contributes positively when its outward normal points along the ray from p, negatively when it points back.','점 p에서 바라본 방향과 바깥쪽 법선이 같은 쪽을 향하면 양수, 반대쪽을 향하면 음수입니다.'):
        copy('A cross section through the ray and the normal. We enlarge the tiny patch dA and its projection for clarity.','시선과 법선을 지나는 단면도입니다. 미소 면적 dA와 투영 면적은 비교하기 쉽도록 확대했습니다.'))
    ];
  }
  function measureSection(k){
    if(k===0||k===3)return step(density(k),k?1280:0,{params:sectionInputs(k)});
    const at=[.24,.43,.63,.72],phase=t=>(t-.12)/.6;
    const angle=t=>(k===1?phase(t):1)*PI/3,reach=t=>k===1?1:1+phase(t);
    const during=density(k).flat(Infinity).filter(n=>n&&!['claim','density-fact',k===2&&'radius-label'].includes(n.id));
    const ask=k===1?density(0).flat(Infinity).find(n=>n.id==='claim'):
      heading('claim',78,152,copy('What if the same tilted face moves twice as far away?',
        '기울기는 그대로 두고 거리를 두 배로 늘리면 어떨까요?'),52,{maxWidth:1446});
    const moving=[during,ask,k===2&&[
      L('ruler-ref',[403,688],[403,712],green,2.6),
      M('ruler-ref-label',403,744,'r_0',28,{fill:green,align:'middle'}),
      numberText('reach-reading',0,667,1,{size:29,fill:green,weight:700,precision:2,suffix:'×',
        align:'middle',bind:{x:E.add(142,E.mul(130.5,'reach')),number:'reach'}})
    ]];
    return step(density(k),2450,{params:sectionInputs(k),beats:[
      {at:.12,nodes:moving,params:sectionInputs(k-1)},
      {at:.72,nodes:moving,ease:'linear'}
    ],expect:[
      {target:'surface-patch',anchor:'start',at,distanceTo:{target:'surface-patch',anchor:'end'},equals:226},
      {target:'surface-patch',anchor:'start',at,equals:t=>[142+261*reach(t)-113*sin(angle(t)),511-113*cos(angle(t))]},
      {target:'area-shadow',anchor:'end',at,equals:t=>[31+261*reach(t),511+113*cos(angle(t))]},
      {target:'normal',anchor:'start',at,distanceTo:'sample-x',equals:0},
      {target:'ratio-value',at,equals:t=>100*cos(angle(t))/reach(t)**2,tolerance:.0501},
      {target:'ratio-fill',anchor:'end',at,equals:t=>[912+576*cos(angle(t))/reach(t)**2,723]},
      ...(k===2?[{target:'reach-reading',at,equals:reach,tolerance:.0051}]:[]),
      {target:'density-fact',at:.7,visible:false},{target:'ratio-value',equals:k===1?50:12.5}
    ]});
  }
  slides.push({...scene('differential',copy('Why distance appears cubed','입체각에 거리의 세제곱이 등장하는 이유'),
    [0,1,2,3].map(measureSection)),derive:sectionGeometry});

  // Count the patches as the camera moves above the opening. The outer
  // rays are not part of the measured surface, so the planet can be orbited.
  function accounting(k) {
    const n=[1,12,10][k];
    const outlines=seams.map(({g,face,position},i)=>(k!==2||face<10)&&mesh3d('seam'+i,g,
      {position,color:k===0?'#7696C7':'#E7F5FF'}));
    const parts=[ball('p',O,.072,'#FF5523'),outlines,
      range(n).map(i=>tile(i,patchColors[i]))];
    const sphereCam={yaw:[60,19,-27][k],pitch:[8,35,57][k],distance:5.3,
      fov:25.5,target:O};
    // The sphere is centred on the optical axis. Its silhouette is
    // invariant under orbit, with a radius fixed by the perspective cone.
    const silhouette=571/2/Math.tan(sphereCam.fov*PI/360)/sqrt(sphereCam.distance**2-1);
    const area=tex`${color('\\Omega_f')}`;
    const countForms=[
      tex`${area}=\frac{4\pi}{12}=\frac{\pi}{3}`,
      tex`w(${pp})=\frac{12\times${color('\\pi/3')}}{4\pi}=1`,
      tex`w(${pp})=\frac{10\times${color('\\pi/3')}}{4\pi}=\frac56`
    ];
    return [
      mast(6,copy('At the center of the cube','정육면체의 중심'),[
        copy('One triangle covers a twelfth of the sphere','정육면체의 삼각형 하나는 구의 12분의 1입니다'),
        copy('How much would removing the orange lid change the total?','주황색 윗면을 빼면 감김수는 얼마나 달라질까요?'),
        copy('Remove the lid and five sixths remain','윗면의 삼각형 두 개가 빠지면 6분의 5가 남습니다')
      ][k],true),
      k===0&&ring('limb',[416.5,482.5],silhouette,'#ADC0DF',2,{fill:'#EFF4FF'}),
      view('sphere-view',[46,197,741,571],sphereCam,parts,copy('The cube’s twelve triangles projected onto a unit sphere','정육면체의 열두 삼각형을 중심의 단위구에 투영한 결과')),
      label('count-label',831,276,[copy('Divide each square along a diagonal','정사각형 6개를 대각선으로 나누면'),copy('12 triangles  ·  Two orange triangles form the lid','삼각형 12개  ·  주황색 두 조각은 윗면'),copy('10 triangles  ·  Open top','삼각형 10개  ·  윗면이 열린 상자')][k]),
      M('count-eq',825,421,countForms[k],51,{maxWidth:669,morph:k!==1,delay:.28,span:.67}),
      range(12).map(i=>rect('count-box'+i,830+i*54,558,46,24,
        {rx:3,fill:i<n?patchColors[i]:paper,stroke:i<n?'none':rule,strokeWidth:1.7})),
      note('count-note',829,670,[
        copy('The six faces give twelve congruent triangles.\nEach subtends the same solid angle.','합동인 삼각형 12개가 생깁니다.\n중심에서는 모두 같은 입체각을 차지합니다.'),
        copy('All twelve normals point outward.\nEvery direction is covered once.','열두 삼각형의 법선은 모두 바깥쪽을 향합니다.\n모든 방향이 한 번씩 덮입니다.'),
        copy('The winding number is about '+wind(0).toFixed(3)+'.\nAt a threshold of 0.5, the center is inside.','감김수는 약 '+wind(0).toFixed(3)+'입니다.\n0.5를 기준으로 삼으면 중심은 내부입니다.')
      ][k],{maxWidth:672}),
      foot(copy('Point p stays at the center. The colored regions show where the faces project onto the unit sphere.','점 p는 정육면체의 중심에 고정했습니다. 색칠한 부분은 단위구에 투영한 면입니다.'),1010)
    ];
  }
  slides.push(scene('patches',copy('A missing face','한 면의 구멍이 남긴 감김수'),[0,1,2].map(k=>step(accounting(k),[0,1780,1620][k]))));

  // Same height in the section and the graph. Never interpolate across
  // the jump at y=-1. The aperture is at y=+1, away from the input mesh.
  const H=y=>493-138*y, W=w=>759+489*w, U=352;
  const curveBetween=(a,b,n,fn)=>range(n+1).map(i=>fn(a+(b-a)*i/n));
  const traceField=(a,b)=>curveBetween(a,b,140,y=>[W(wind(y)),H(y)]);
  // The opening is a square of half-width 1. Its oriented cone gives
  // w = atan2(1, d sqrt(d² + 2)) / π, where d is height above the rim.
  // Crossing the bottom removes one full turn. The wall itself has no
  // reading, so fade off the guide before switching branches.
  const fieldGeometry={
    d:E.sub('height',1),
    aperture:E.div(E.atan2(1,E.mul('d',E.hypot('d',sqrt(2)))),PI),
    belowBase:E.ceil(clip(E.sub(-1,'height'))),
    screenY:E.sub(493,E.mul(138,'height')),
    readingOpacity:clip(E.mul(80,E.sub(E.abs(E.add('height',1)),.006)))
  };
  const winding=E.sub('aperture','belowBase');
  const onCurve=[E.add(759,E.mul(489,winding)),'screenY'];
  const showReading={opacity:'readingOpacity'};
  function field(k,settled=true){
    const base=-1, below=settled&&k===4;
    const claims=[
      copy('How does winding change as we move up?','중심에서 위로 올라가면 감김수는 어떻게 변할까?'),
      copy('At the center of the opening, winding is exactly 0.5','구멍 한가운데에서 감김수는 정확히 0.5입니다'),
      copy('Winding falls smoothly through the opening','구멍을 지날 때는 감김수가 연속으로 줄어듭니다'),
      copy('Just above the base, winding is close to 1','바닥 바로 위에서 감김수는 1에 가깝습니다'),
      copy('Crossing the base changes winding by exactly one','바닥을 통과할 때는 감김수가 1만큼 뜁니다')
    ];
    const lines=[
      copy('The curve sums the solid angles of all ten triangles along the central axis and divides by 4π.','중심축을 따라 각 높이에서 삼각형 10개의 입체각을 더하고 4π로 나누면 이 곡선을 얻습니다.'),
      copy('Here the five faces fill the lower hemisphere. The center of the opening lies off the original mesh.','이 상자에서는 입구에서 본 다섯 면이 아래쪽 반구를 채웁니다. 입구의 중심은 원래 메시 위에 있지 않습니다.'),
      copy('The winding number is harmonic away from the mesh. It varies smoothly through the open top.','감김수는 메시가 없는 영역에서 조화 함수입니다. 열린 입구를 통과할 때도 매끄럽게 변합니다.'),
      copy('The open circles show the limits as p approaches the base from either side.','두 빈 원은 점 p가 바닥의 양쪽에서 접근할 때의 극한을 나타냅니다.'),
      copy('Just below the base, winding turns negative. The two open circles are exactly one unit apart.','바닥 바로 아래에서는 감김수가 음수가 됩니다. 두 빈 원 사이의 간격은 정확히 1입니다.')
    ];
    const question=k<=2?claims[0]:k===3?
      copy('How does winding change as we move down?','아래로 내려가면 감김수는 어떻게 변할까?'):
      copy('What happens at the base?','상자 바닥에서는 어떻게 될까?');
    return [
      mast(7,copy('Winding on an open mesh','열린 메시의 감김수'),settled?claims[k]:question),
      label('section-label',206,243,copy('Vertical section','상자의 세로 단면'),ink),
      label('plot-label',740,243,copy('Winding along the axis','중심축을 따라 계산한 감김수'),ink),
      L('y-axis',[U,H(-1.55)],[U,H(1.62)],'#859CBF',2.2,{arrow:true}),
      M('y-name',U-27,H(1.53),'y',28,{fill:muted}),
      [-1,0,1].map(i=>[L('h-rule'+i,[176,H(i)],[1282,H(i)],rule,1.6,{dash:'6 8'}),
        M('height'+i,155,H(i),i===1?'+1':String(i),27,{align:'end',fill:muted})]),
      P('slice',[[U-138,H(1)],[U-138,H(-1)],[U+138,H(-1)],[U+138,H(1)]],blue,9),
      L('opening',[U-138,H(1)],[U+138,H(1)],'#8AA6E8',3,{dash:'7 9'}),
      T('gap',U-63,H(1)-28,copy('Rim','입구'),23,{align:'middle',fill:muted}),
      T('base',U-63,H(-1)+34,copy('Base','바닥'),23,{align:'middle',fill:blue}),
      [0,.5,1].map(i=>[L('w-axis'+i,[W(i),H(1.53)],[W(i),H(below&&i===.5?-1.04:-1.52)],i===.5?green:rule,i===.5?2.8:1.8,
        {dash:i===.5?'8 8':'none'}), M('w-value'+i,W(i),742,String(i),26,{fill:i===.5?green:muted,align:'middle'})]),
      M('w-name',1311,742,tex`w(${pp})`,29),
      P('inside-curve',traceField(-1+1e-6,1.53),blue,5.7),
      P('outside-curve',traceField(-1.52,-1-1e-6),blue,5.7),
      [-1,1].map(s=>ring('jump-'+s,[W(wind(base+s*1e-7)),H(base)],7,blue,3,{fill:paper})),
      below&&[
        L('jump-bar',[W(wind(base-1e-7)),H(base)+49],[W(wind(base+1e-7)),H(base)+49],green,3),
        [-1,1].map(s=>L('jump-end'+s,[W(wind(base+s*1e-7)),H(base)+41],[W(wind(base+s*1e-7)),H(base)+57],green,3)),
        M('jump-amt',W(.44),H(base)+78,tex`|\Delta w|=1`,29,{align:'middle',fill:green})
      ],
      L('height-guide',[U,0],[0,0],orange,2,{dash:'5 6',bind:{y1:'screenY',to:onCurve,...showReading}}),
      probe([U,0],29,-48).map(n=>({...n,bind:{y:n.id==='probe-p'?E.max(272,E.add('screenY',n.y)):'screenY'}})),
      C('read-dot',[0,0],9,orange,{stroke:white,strokeWidth:3,bind:{position:onCurve,...showReading}}),
      M('height-label',1320,393,'y=',30,{fill:muted}),
      numberText('height-value',1396,393,0,{size:30,precision:2,fill:muted,bind:{number:'height'}}),
      M('field-label',1320,475,'w=',34,{fill:orange,bind:showReading}),
      numberText('field-value',1396,475,0,{size:34,weight:640,precision:3,fill:orange,bind:{number:winding,...showReading}}),
      settled&&T('classify',1320,550,[copy('Inside','내부'),copy('Threshold','판정 경계'),copy('Outside','외부'),
        copy('Inside','내부'),copy('Outside','외부')][k],32,{weight:720,fill:ink}),
      foot(lines[settled?k:k<=2?0:3])
    ];
  }
  function measure(a,b,k,travelMs){
    const lead=310,duration=lead+travelMs+490;
    const during=t=>(lead+t*travelMs)/duration;
    const at=[.17,.39,.79].map(during).concat(1);
    const height=t=>a+(b-a)*Math.min(1,(duration*t-lead)/travelMs);
    // Compare the live square-aperture formula with the ten original
    // signed triangle angles, including a sample on each side of the base.
    return step(field(k),duration,{ease:'linear',params:{height:b},beats:[
      {at:during(0),nodes:field(k,false),params:{height:a}},
      {at:during(1),nodes:field(k,false),params:{height:b}}
    ],expect:[
      {target:'probe',at,equals:t=>[U,H(height(t))]},
      {target:'height-guide',anchor:'end',at,distanceTo:'read-dot',equals:0},
      {target:'read-dot',at,equals:t=>[W(wind(height(t))),H(height(t))],tolerance:.05},
      {target:'height-value',at,equals:height,tolerance:.00501},
      {target:'field-value',at,equals:t=>wind(height(t)),tolerance:.000501},
      ...(k===4?['read-dot','height-guide','field-value'].map(target=>({target,at:during(.5),visible:false})):[])
    ]});
  }
  slides.push({...scene('field',copy('Through an opening and through a wall','구멍을 지날 때와 바닥을 지날 때'),[
    step(field(0),0,{params:{height:0}}),measure(0,1,1,1380),measure(1,1.5,2,1170),
    measure(1.5,-.85,3,1900),measure(-.85,-1.15,4,1170)]),derive:fieldGeometry});

  // Compare signs from the open mesh to distances after closing it with a
  // planar cap. At y=1 use the two one-sided limits for the open mesh.
  const X=y=>124+y*324,Y=d=>485-d*142;
  function comparison(k) {
    const fixed=k===2;
    const axisCurve=(a,b,side)=>curveBetween(a,b,64,y=>[X(y),Y(fixed?repaired(y):side*unsigned(y))]);
    const eq=[
      tex`\widetilde d(${pp})=\begin{cases}-d(${pp},S)&w>\frac12\\[3pt]+d(${pp},S)&w<\frac12\end{cases}`,
      tex`d(${pp},S)=1,\qquad w(${pp})=\tfrac12`,
      tex`d_{\mathrm{SDF}}(0,y,0)=y-1`
    ];
    return [
      mast(8,copy('Sign and distance','부호와 거리'),[
        copy('Can we just put a sign on the original distance?','원래 메시까지의 거리에 부호만 붙이면 될까?'),
        copy('The sign flips one unit away from the nearest wall','입구에서 부호가 바뀌어도 벽까지는 1이 남습니다'),
        copy('Close the box and measure from the new surface','입구를 막은 뒤 새 표면까지 거리를 다시 잽니다')
      ][k]),
      label('distance-name',119,247,fixed?copy('Signed distance to the closed box','복구한 상자의 부호 거리'):copy('Signed distance to the original mesh','원래 메시까지의 거리에 부호를 붙인 값'),ink),
      [-1,0,1].map(i=>[L('dy'+i,[124,Y(i)],[772,Y(i)],rule,i===0?2.3:1.6,{dash:i?'5 7':'none'}),
        M('dy-value'+i,99,Y(i),i===1?'+1':String(i),26,{align:'end',fill:muted})]),
      [0,1,2].map(i=>[L('dx'+i,[X(i),Y(-1.23)],[X(i),Y(1.49)],i===1?green:rule,i===1?2.6:1.6,{dash:'6 8'}),
        M('dx-value'+i,X(i),701,String(i),27,{align:'middle',fill:muted})]),
      T('height-axis',788,702,copy('Height y','높이 y'),23,{fill:muted}),
      fixed?[
        P('lid-to-center',axisCurve(1,0,-1),blue,6),
        P('lid-to-outside',axisCurve(1,2,1),blue,6),
        C('probe',[X(0),Y(repaired(0))],11,orange,{stroke:white,strokeWidth:3})
      ]:[
        P('negative',axisCurve(0,1,-1),blue,6),
        P('positive',axisCurve(1,2,1),blue,6)
      ],
      [-1,1].map(i=>ring('limit'+i,[X(1),Y(fixed?0:i)],9,fixed?blue:orange,4,{fill:fixed?blue:paper})),
      k===1&&[L('sdf-gap',[X(1)+30,Y(1)+10],[X(1)+30,Y(-1)-10],orange,3.6,{dash:'5 9'}),
        M('sdf-jump',X(1)+59,Y(0)-27,tex`\Delta=2`,30,{fill:orange})],
      label('distance-condition',892,287,[copy('Distance d to the original mesh S','원래 메시 S까지의 최단거리 d'),copy('Center of the opening  ·  $y = 1$','윗면의 중심  ·  $y = 1$'),copy('Repair with a flat lid','평평한 윗면으로 구멍을 메운 경우')][k]),
      M('distance-eq',890,433,eq[k],39,{maxWidth:618,morph:false}),
      note('signed-note',892,632,[
        copy('Use a minus sign above 0.5 and a plus sign below.\nWhat happens when winding reaches 0.5?','감김수가 0.5보다 크면 음수, 작으면 양수입니다.\n감김수가 0.5인 높이에서 거리를 살펴봅시다.'),
        copy('The value tends to −1 below and +1 above.\nThat jump rules out a true SDF.','입구 바로 아래에서는 −1, 바로 위에서는 +1로\n다가갑니다. 값이 뛰므로 정확한 SDF가 아닙니다.'),
        copy('From height 0 to 2, the lid is a nearest face.\nThe distance now passes smoothly through zero.','높이 0에서 2까지는 새 윗면이 가장 가깝습니다.\n이제 거리는 입구에서 0을 지나 연속으로 변합니다.')
      ][k],{maxWidth:633}),
      foot(fixed?copy('Here we filled the hole with a plane. For complex meshes, winding can guide segmentation methods such as graph cuts.','여기서는 복구할 윗면을 평면으로 정했습니다. 더 복잡한 메시에서는 감김수를 그래프 컷 등의 영역 분할에 활용할 수 있습니다.'):
        copy('Start at the center and move up. Open circles mark the limits on either side of the opening.','그래프는 상자 중심에서 위로 움직인 경우입니다. 입구에서 양쪽으로 접근한 극한을 빈 원으로 표시했습니다.'))
    ];
  }
  slides.push(scene('distance',copy('A signed distance versus a repaired surface','부호를 붙인 거리와 복구한 표면의 SDF'),[0,1,2].map(k=>step(comparison(k),k?1280:0))));

  const closing=[
    coverModel(coverCam,{rays:true}),
    P('emblem',arc([103,94],20,.2,5.67),blue,5),C('emblem-p',[103,94],5,orange),
    T('chapter',144,94,'Generalized Winding Number',31,{weight:700,tracking:-.5,fill:blue}),
    heading('opener',79,264,copy('The center is inside.','중심은 안쪽입니다.'),62,{maxWidth:687}),
    M('conclusion',84,402,tex`w(${pp})=${color('\\tfrac56')}>\tfrac12\quad\Rightarrow\quad\widetilde d(${pp})=${color('-1')}`,50,{maxWidth:680}),
    note('summary',83,565,copy('Winding gives us a sign even with a face missing.\nFor a true SDF, choose a boundary first.\nThen measure the distance to that boundary.','한 면이 없어도 중심의 부호를 정할 수 있습니다.\n정확한 SDF가 필요하면 경계를 먼저 정하고\n그 경계까지의 거리를 계산합니다.'),{maxWidth:695,lineHeight:49,size:30}),
    T('qualification',83,726,copy('Mixed face orientations or overlapping shells may call for a different threshold.','면의 방향이 뒤섞이거나 여러 겹이 되면 0.5 기준을 다시 검토해야 합니다.'),23,{fill:muted,maxWidth:734}),
    L('foot-line',[82,790],[1518,790],rule,1.5),
    T('source',83,839,copy('Hwan Heo (2025)      ·      Jacobson, Kavan & Sorkine-Hornung (2013), Robust Inside-Outside Segmentation using Generalized Winding Numbers','원문   Hwan Heo  (2025)      ·      Jacobson, Kavan & Sorkine-Hornung  (2013),  Robust Inside-Outside Segmentation using Generalized Winding Numbers'),21,
      {fill:muted,tracking:0,maxWidth:1430})
  ];
  slides.push(scene('answer',copy('The center is inside','중심은 안쪽입니다'),[step(closing,0)]));

  // Each arrival starts from what the speaker just left on screen. Keep
  // chapter furniture out of camera moves and out of the continuity audit.
  const flat=nodes=>nodes.flat(Infinity).filter(Boolean);
  const furniture=new Set(['chapter','series','claim','drag','emblem','emblem-p','foot-line','foot-txt']);
  const layout=nodes=>flat(nodes).flatMap(n=>furniture.has(n.id)?group('mast',n,{fixed:true}):n);
  for(const s of slides)for(const f of s.steps)for(const pose of [f,...(f.beats??[])])pose.nodes=layout(pose.nodes);
  const start=i=>slides[i-1].steps[0],end=i=>slides[i-1].steps.at(-1);
  const get=(step,id)=>step.nodes.find(n=>n.id===id);
  const arrive=(i,duration,beats)=>slides[i-1].steps[0]=bridge(end(i-1),start(i),{duration,beats});
  const focus=(panel,id='probe',pt='p',r=10)=>C(id,project3d(panel,pt),r,orange,
    {pin:{view:panel.id,point:pt},stroke:white,strokeWidth:2});
  const still=(v,camera,objects)=>({...v,camera,objects,interactive:false});
  const keepObjects=(v,ids)=>flat(v.objects).filter(o=>ids.includes(o.id));
  const circleCam={yaw:0,pitch:0,target:O,distance:7,fov:28};
  const pinhole=(h,fov)=>h/2/Math.tan(fov*PI/360);

  // 1 → 2. Look directly into the opening. Trace its four projected edges
  // before removing depth. The upper rim now coincides with the square.
  const top=view('box',[70,192,686,580],
    {yaw:0,pitch:90,target:O,distance:1+pinhole(580,32)/side,fov:32},
    cube({wire:true}),copy('Looking down','위에서 본 입구'));
  const rim=square.map(([x,y])=>project3d(top,[x,1,-y]));
  rim.forEach((q,i)=>near(norm(sub(q,rays[i])),0));
  arrive(2,2040,[
    {at:.52,take:['mast','turn-rule'],nodes:[top,focus(top)]},
    {at:.74,take:['mast'],nodes:[{...top,opacity:.24},P('perimeter',rim,blue,5),focus(top)]}
  ]);

  // 2 → 3. Unroll the accumulated turn into its graph. Every point on
  // the straightened curve is still parameterised by the original walk.
  const graph=get(start(3),'arg-z');
  // Open the loop by reducing curvature. Straight interpolation of its
  // Cartesian points with the final graph would briefly self-intersect.
  const unroll=(q,at,ease,reverse=false)=>{
    const radius=115/q,mid=-.75*PI*q+.28*(1-q);
    const points=range(193).map(i=>{
      const a=mid+(turn(i/48)-PI)*q;
      return [radius*sin(a),radius*cos(a)];
    });
    const centre=[0,1].map(j=>{
      const vals=points.map(pt=>pt[j]);
      return (Math.min(...vals)+Math.max(...vals))/2;
    });
    const coords=points.map(pt=>add(sub(pt,centre),[411,606-124*q]));
    return {at,ease,keep:['mast',reverse?'derivation':'turn-rule'],nodes:[
      P('arg-z',coords,blue,5),C('a-dot4',coords.at(-1),8,blue,{follow:'arg-z'}),
      C('a-dot0',coords[0],7,blue)]};
  };
  arrive(3,2190,[
    {at:.19,keep:['mast','turn-rule','turn-result'],
      nodes:[sweep,unitTip,{...sweep,id:'arg-z'},C('a-dot4',sweep.points.at(-1),7,blue,{follow:'arg-z'})]},
    unroll(.79,.33,'in'),unroll(.55,.46,'linear'),unroll(.30,.59,'linear'),
    {at:.76,ease:'out',take:['mast','phase-name','phase-ref','arg-z','a-dot0','max-a','min-a'],
      keep:['turn-rule'],nodes:[C('a-dot4',graph.points.at(-1),7,blue,{follow:'arg-z'})]}
  ]);

  // Roll the graph back into a circle. Keep all four edges visible while
  // p crosses the right edge. The integral is undefined at the crossing,
  // so clear it first and wait to draw the two angles until p is outside.
  const cauchy=slides[2].steps;
  cauchy[3]=bridge(cauchy[2],cauchy[3],{duration:3980,beats:[
    ...[.30,.55,.79].map((q,i)=>unroll(q,.065+.065*i,['in','linear','linear'][i],true)),
    {at:.26,ease:'out',keep:['mast','derivation'],
      nodes:[{...sweep,id:'arg-z'},frameEdges(rays,0),...probe(piv).slice(0,2)]},
    {at:.45,nodes:layout(exterior(0)),timeline:{tracks:[
      {target:['arg-z','derivation'],to:225,label:'Clear the previous winding'},
      {target:'outside-info',from:75,to:375,label:'Keep the direction of travel'},
      {target:['probe','probe-halo'],from:135,to:600,label:'Move p outside the square'},
      {target:['outside-wedge','probe-p','ext-ray0','ext-ray1','ext-ray2','ext-ray3'],
        from:600,to:750,label:'Sight lines from p'}
    ]}},
    {at:.65,nodes:layout(exterior(1))},{at:.86,nodes:layout(exterior(2))}
  ],expect:[
    ...range(4).map(j=>({target:'ext-edge'+j,anchor:'end',at:[.26,.325,.39,.45],
      distanceTo:{target:'ext-edge'+((j+1)%4),anchor:'start'},equals:0})),
    {target:'probe',at:.26,equals:piv},{target:'probe',at:.45,equals:[713,483]},
    {target:'derivation',at:.36,visible:false}
  ]});

  // 3 → 4. Extend the arc to a whole circle, then turn the same circle
  // into a meridian. Its screen radius follows from the focal length.
  const globeView=get(start(4),'sphere-view');
  const front=still(globeView,circleCam,keepObjects(globeView,['longitude0','p']));
  const centre=project3d(front,'p'),r=norm(sub(project3d(front,[1,0,0]),centre));
  const meridian=P('positive-arc',arc(centre,r,3*PI/4,3*PI/4+tau,96),blue,4);
  arrive(4,2080,[
    {at:.39,keep:['ext-total'],take:['mast','projection-kind','projection-eq'],
      nodes:[meridian,...probe(centre)]},
    {at:.58,take:['mast','projection-kind','projection-eq','projection-note'],nodes:[front,meridian,focus(front)]}
  ]);

  // Halfway through the first beat the arc has grown from ¼ to ⅝ of
  // a turn. Both ends must still lie on the circle centered at p.
  start(4).expect=[
    ...['start','end'].map(anchor=>({
      target:'positive-arc',anchor,at:.195,distanceTo:'probe',equals:(165+r)/2
    })),
    {target:'ext-total',at:[.195,.39],contains:'=0'}
  ];

  // 4 → 5. Isolate the ray to a point on the right face. The camera faces
  // the plane through p, x and the normal, then the section takes over.
  const sphere=get(end(4),'sphere-view');
  const sectionCam={yaw:0,pitch:0,target:[.71,0,0],fov:30,distance:pinhole(500,30)*1.42/261};
  const section=view('sphere-view',[12,261,521,500],sectionCam,
    [ball('p',O,.066,'#FF5523'),rod('ray-x',O,[1.42,0,0],.008,'#93A4C2'),
     rod('section-edge',[1.42,-.615,0],[1.42,.615,0],.023,ink)],copy('Section through p, the ray and the normal','점 p와 시선, 법선을 지나는 단면'));
  const xWorld=[1.42,0,0];
  const closeup=still(sphere,sphere.camera,[...keepObjects(sphere,['p','source']),
    rod('ray-x',O,xWorld,.008,'#93A4C2'),rod('section-edge',[1.42,-.615,0],[1.42,.615,0],.023,ink)]);
  const sample=v=>({...focus(v,'sample-x',xWorld,8.5),fill:ink});
  arrive(5,2150,[
    {at:.26,keep:['mast','projection-eq'],nodes:[closeup,focus(closeup),sample(closeup)]},
    {at:.54,take:['mast','solid-density'],nodes:[section,focus(section),sample(section)]},
    {at:.74,take:['mast','solid-density','sample-x','surface-patch','line-of-sight','probe','x-label','probe-p']}
  ]);

  // 5 → 6. Rotate the section back into a plane and radially project its
  // barycentric lattice. The same triangle indices survive on the sphere.
  const planar=(i,s=1)=>mesh3d('area'+i,localise(sphereTriangle(triangles[i],13,true),centres[i]),
    {color:patchColors[i],position:times(centres[i],s),scale:s,morph:true});
  const one=get(start(6),'sphere-view');
  const face=still(one,{...one.camera,yaw:46,pitch:16,distance:8.4},[ball('p',O,.072,'#FF5523'),planar(0)]);
  const faceP=project3d(face,'p'),faceX=project3d(face,[1,0,0]);
  const diagonal=triangles[0].map(q=>project3d(face,q));
  arrive(6,2220,[
    {at:.27,keep:['mast','surface-patch','sample-x','line-of-sight','probe','solid-density'],
      nodes:[M('area-label',732,623,'dA',32)]},
    {at:.62,take:['mast'],nodes:[face,focus(face),C('sample-x',faceX,7,ink),
      L('line-of-sight',faceP,faceX,orange,2.5,{dash:'6 7'}),
      L('surface-patch',diagonal[2],diagonal[0],ink,4),M('solid-density',825,421,tex`\term{integral}{\Omega_f=\int_f}\term{solid}{d\Omega}`,48)]}
  ]);

  // 6 → 7. Pull all ten spherical triangles back to their source faces.
  // Keep the actual intersection with z=0 visible as the faces retire.
  const ten=get(end(6),'sphere-view');
  const flatSeams=seams.map(({face,position,flat},i)=>face<10&&
    mesh3d('seam'+i,flat,{position,morph:true,color:'#D9E9FF'}));
  const opened=still(ten,{...ten.camera,yaw:-18,pitch:38,distance:9.5},
    [ball('p',O,.072,'#FF5523'),range(10).map(i=>planar(i)),flatSeams]);
  const u3=[[-1,1,0],[-1,-1,0],[1,-1,0],[1,1,0]];
  const u2=u3.map(q=>project3d(opened,q));
  const axis=get(start(7),'inside-curve');
  const inkTrace=t=>[{...axis,draw:t},C('pen',axis.points.at(-1),7,blue,{follow:'inside-curve'})];
  const fieldStart=start(7);
  const plotBase=fieldStart.nodes.filter(n=>!['inside-curve','read-dot','height-guide','field-label','field-value','classify','height-label','height-value'].includes(n.id));
  const chart=axis.points.at(-1);
  const pen=C('pen',chart,7,blue,{follow:'inside-curve'});
  arrive(7,3180,[
    {at:.35,keep:['mast','count-eq'],nodes:[opened],
      timeline:{cues:{unfold:165,box:1010},tracks:[
        {target:'sphere-view',channel:'camera',label:'Camera',from:0,to:1080,ease:[.22,.18,.54,1]},
        {target:'sphere-view',channel:'morph',label:'Sphere to plane',from:'unfold',to:'box',ease:[.34,0,.58,1]},
        {target:'count-note',label:'Explanation',to:390}
      ]}},
    {at:.54,keep:['count-eq'],nodes:[{...opened,opacity:.36},P('slice',u2,blue,8),focus(opened)],
      timeline:{cues:{section:145},tracks:[
        {target:'sphere-view',channel:'opacity',label:'Face opacity',from:65},
        {target:'slice',label:'Section line',from:'section',to:560},
        {target:'probe',label:'Center',from:'section+90'}
      ]}},
    {at:.75,nodes:[...plotBase,...inkTrace(0)],
      timeline:{cues:{axes:270},tracks:[
        {target:'slice',label:'Align section',from:0,to:630,ease:[.37,0,.27,1]},
        {target:'probe',label:'Center',from:0,to:630,ease:[.37,0,.27,1]},
        {target:['w-axis0','w-axis0.5','w-axis1'],label:'Ticks',from:'axes',to:545,stagger:50}
      ]}},
    {at:.92,nodes:[...plotBase,axis,pen],
      timeline:{cues:{trace:20},tracks:[
        {target:'inside-curve',channel:'draw',label:'Winding curve',from:'trace',to:516,ease:[.22,.07,.55,1]}
      ]}}
  ]);
  // 7 → 8. Only the height of the aperture carries over. Two different
  // functions are measured there, so the traces never morph into each other.
  const heightMark=[W(.5),H(1)];
  const threshold=M('threshold',1106,301,tex`w=\tfrac12`,35,{fill:green});
  const atHole=ring('aperture',heightMark,12,orange,4);
  const apertureY=M('threshold-y',heightMark[0]-26,heightMark[1]-37,'y=1',32,{fill:green,align:'end'});
  const heightAxis=L('height-axis-guide',[W(.5),H(0)],[W(.5),H(1.53)],green,3,{dash:'6 8'});
  const limitX=X(1);
  const throughHole=L('height-axis-guide',[limitX,Y(-1.23)],[limitX,Y(1.49)],green,3,{dash:'6 8'});
  arrive(8,2390,[
    {at:.26,keep:['mast','slice','opening','gap','inside-curve','w-axis0.5','h-rule1','height1','w-value0.5'],
      nodes:[atHole,apertureY,threshold,heightAxis]},
    {at:.46,take:['mast','distance-eq','distance-condition'],
      nodes:[ring('aperture',[X(1),H(1)],12,orange,4),
        M('threshold-y',X(1)-25,H(1)-37,'y=1',32,{fill:green,align:'end'}),
        L('height-axis-guide',[limitX,H(0)],[limitX,H(1.53)],green,3,{dash:'6 8'}),
        P('slice',get(end(7),'slice').points.map(pt=>add(pt,[limitX-U,0])),blue,9),
        L('opening',[limitX-138,H(1)],[limitX+138,H(1)],'#8AA6E8',3,{dash:'7 9'})]},
    {at:.72,take:['mast','dx-value1','dy0','distance-eq','distance-condition','signed-note'],
      nodes:[throughHole,ring('aperture',[limitX,Y(0)],12,orange,4),
        ring('limit-1',[limitX,Y(0)],9,orange,4,{fill:paper}),ring('limit1',[limitX,Y(0)],9,orange,4,{fill:paper})]}
  ]);

  // The two limits belong to the open mesh. Clear both branches before
  // joining their markers at the new lid. Measure outwards from that zero
  // in both directions, taking the orange point back to the box center.
  const distanceSteps=slides[7].steps,closed=distanceSteps[2];
  const axisMarks=['chapter','series','claim','emblem','emblem-p','foot-line','height-axis',
    ...[-1,0,1].flatMap(i=>['dy'+i,'dy-value'+i]),
    ...[0,1,2].flatMap(i=>['dx'+i,'dx-value'+i])];
  const lidMarks=[...axisMarks,'distance-name','distance-condition','limit-1','limit1'];
  const lidTrace=draw=>[
    ...['lid-to-center','lid-to-outside'].map(id=>({...get(closed,id),draw})),
    {...get(closed,'probe'),follow:'lid-to-center'}
  ];
  distanceSteps[2]=bridge(distanceSteps[1],closed,{duration:2610,beats:[
    {at:.19,take:axisMarks,keep:['limit-1','limit1']},
    {at:.43,take:lidMarks,nodes:lidTrace(0)},
    {at:.80,take:lidMarks,nodes:lidTrace(1),ease:'linear'}
  ],expect:[
    {target:'probe',at:[.45,.55,.73,.8,1],distanceTo:{target:'lid-to-center',anchor:'end'},equals:0},
    {target:'probe',at:[.43,.615,.8],equals:t=>[X(1-(t-.43)/.37),Y(-(t-.43)/.37)]},
    {target:'distance-eq',afterDraw:'lid-to-center',contains:'=y-1'},
    {target:'signed-note',afterDraw:'lid-to-outside'}
  ]});

  // 8 → 9. Single out y=0, then take p back to the opening shot.
  const answer=get(start(9),'box');
  // Leave the 3D center empty until the graph's own point arrives there.
  const returnBox=still(answer,{...coverCam,yaw:0,pitch:82,distance:9.1},
    cube({wire:true}).filter(o=>o.id!=='p'));
  const onCenter=focus(returnBox,'probe',O);
  const centreDot=get(end(8),'probe');
  const closeGraph=['lid-to-center','lid-to-outside','dx0','dx-value0','dy-1','dy-value-1','dy0','dx1','distance-name'];
  const origin=M('centre-value',346,718,tex`y=0,\quad d_{\mathrm{SDF}}=-1`,34,{fill:orange});
  arrive(9,2910,[
    {at:.24,keep:[...closeGraph,'mast','distance-eq'],
      camera2d:{center:[468,493],zoom:1.08,anchor:[490,493]},nodes:[centreDot,origin]},
    {at:.49,keep:closeGraph,nodes:[returnBox,centreDot,origin]},
    {at:.73,nodes:[returnBox,onCenter]},
    {at:.83,nodes:[returnBox,onCenter,M('conclusion',84,402,tex`w(${pp})=\tfrac56`,50)]}
  ]);
  start(9).expect=[
    {target:'probe',at:[.73,.83],equals:project3d(returnBox,O)},
    {target:'conclusion',at:.72,visible:false}
  ];
  // The camera settles before the lid disappears. Each disappearance is
  // registered on the same twelve-slot tally before the equation changes.
  const whole=slides[5].steps[1],openTally=slides[5].steps[2];
  Object.assign(whole,{duration:3270,timeline:{
    cues:{inspect:820,surface:1820,total:2170},tracks:[
      {target:'sphere-view',channel:'camera',to:'inspect',label:'Find the lid'},
      {target:'sphere-view',channel:'objects',from:'inspect',to:'surface',label:'Complete sphere'},
      {target:range(11).map(i=>'count-box'+(1+i)),from:'inspect+80',to:'inspect+350',stagger:84,label:'Count triangles'},
      {target:'count-eq',from:'surface',to:'total+380',label:'Solid angle'},
      {target:'count-label',from:'surface',to:'total+190',label:'Read the tally'},
      {target:'count-note',from:'total+80',to:'end-20',label:'Coverage'},
      {target:'claim',to:620,label:'Predict the loss'}
    ]}});
  // Retire the full-sphere reading before the lid leaves the tally. A
  // digit morph from 12 to 10 would transiently look like a single face.
  const inspectLid=whole.nodes.filter(n=>!['count-label','count-eq','count-note'].includes(n.id))
    .map(n=>n.id==='sphere-view'?{...n,camera:get(openTally,'sphere-view').camera}:n);
  Object.assign(openTally,{duration:3120,beats:[{at:820/3120,nodes:inspectLid}],timeline:{
    cues:{surface:660,total:990},tracks:[
      {target:'sphere-view',channel:'objects',to:'surface',label:'Remove the lid'},
      {target:['count-box10','count-box11'],from:80,to:350,stagger:265,label:'Remove two triangles'},
      {target:'count-label',from:'surface',to:'total+80',label:'Read the tally'},
      {target:'count-eq',from:'total',to:1480,label:'Solid angle'},
      {target:'claim',from:1460,to:2180,label:'Answer after counting'},
      {target:'count-note',from:1650,to:'end',label:'Classification'}
    ]},expect:[
      {target:'count-eq',at:[.31,.47],visible:false},
      {target:'count-eq',contains:tex`=\frac56`,after:'count-label'},
      {target:'claim',after:'count-eq'},{target:'count-note',after:'count-eq'}
    ]});
  return {title:copy('Generalized winding numbers · Inside an open box','Generalized Winding Number — 한 면이 빠진 상자의 안팎'),appearance,inlineMath:true,lang:'en',languages:['en','ko'],theme,scenes:slides};
}
