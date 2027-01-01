// f(x,z) is plotted using y = .17 f(x,z) - .78. The vertical scale is compressed.
// Straight segments connect discrete iterates. Drag the graph to inspect the path.
// Additional paints for diagrams, ordered light then dark.
const appearance={
  '#ffb050':'accent2',
  '#acc7de':['#46669d','#acc7de'],
  '#a1b4be':'muted',
  '#ffe7bd':['#995127','#ffe7bd']
};
export default ({text,line,math,tex,circle,numberText,group,view3d,surface3d,sphere3d,rod3d})=>{
  const L=(ko,en)=>({ko,en}), N=8, start=[-2.6,1.25], rate=.22;
  const T=(id,x,y,value,size,opts={})=>text(id,x,y,value,{size,...opts});
  const A=(id,x,y,value,size,opts={})=>math(id,x,y,value,{size,...opts});
  const ink='#f4f4ec',sea='#61dccb',muted='#a1b4be',gold='#ffb050';
  const f=([x,z])=>(x*x+8*z*z)/2;
  const pos=(p,h=0)=>[p[0],.17*f(p)-.78+h,p[1]];
  const curve=surface3d('loss',(u,v)=>pos([(u-.5)*5.9,(v-.5)*3.2]),{
    uSteps:48,vSteps:32,grid:16,colorAt:(u,v,p)=>{
      const k=Math.min(1,Math.max(0,(p[1]+.78)/2.2));
      return '#'+[0,1,2].map(i=>Math.round([39,174,159][i]*(1-k)+[71,85,169][i]*k).toString(16).padStart(2,'0')).join('');
    }
  });
  const run=eta=>Array.from({length:N+1},(_,i)=>start.map((x,j)=>x*(1-(j?8:1)*eta)**i));
  const trace=run(rate), controlled=run(.125);
  if(trace.some((p,i)=>i>0&&f(p)>=f(trace[i-1])))throw Error('Expected a falling loss');
  if(Math.abs(trace[1][1]+.95)>1e-9||controlled[1][1]!==0||f(trace[N])>=f(controlled[N]))
    throw Error('Check the sign change and the fixed-budget comparison');
  const title=L('경사 하강법은 왜 지그재그로 움직일까?', 'Why does gradient descent zigzag?');
  const copy=[
    [L('내려가는데,\n왜 지그재그일까?', 'Why does descent\nzigzag?'),
     L('같은 학습률로 두 축을 갱신합니다.\nz 방향의 곡률은 x 방향의 8배입니다.', 'One learning rate, two axes.\nCurvature is eight times higher along z.')],
    [L('첫걸음에 골짜기를\n건너뜁니다.', 'The first step\ncrosses the valley.'),
     L('x는 음수로 남습니다.\nz는 양수에서 음수로 바뀝니다.', 'The x coordinate stays negative.\nThe z coordinate changes sign.')],
    [L('방향은 바뀌고,\n오차는 줄어듭니다.', 'The sign flips.\nThe error shrinks.'),
     L('z가 매번 반대편에 도착합니다.\n거리는 이전의 76%로 줄어듭니다.', 'Each step lands on the opposite side.\nThe distance in z shrinks to 76%.')],
    [L('지그재그가 사라지면?', 'What if we remove\nthe zigzag?'),
     L('같은 출발점에서 다시 시작합니다.\n이번에는 z가 한 번에 0에 닿습니다.', 'Restart at the same point.\nNow z reaches zero in one step.')],
    [L('진동해도\n수렴할 수 있습니다.', 'It can oscillate\nand still converge.'),
     L('계수가 음수이면 반대편으로 넘어가고,\n절댓값이 1보다 작으면 0에 가까워집니다.', 'A negative multiplier flips the sign.\nA magnitude below one shrinks each step.')],
    [L('여덟 걸음 뒤에는\n어느 쪽이 더 낮을까?', 'Which run wins\nafter eight steps?'),
     L('학습률이 작으면 z는 바로 0이 되지만\nx는 더 천천히 줄어듭니다.', 'The smaller step puts z at zero at once.\nBut it takes longer to shrink x.')]
  ];
  const gain=v=>tex`{\color{#ffb050}\term{gain}{${v}}}`;
  // The two identities stay on screen as the learning rate changes.
  // Only their coefficients need to move.
  const update=(x,z)=>tex`\begin{aligned}
    x_{k+1}&=\term{xGain}{${x}}\,x_k\\
    z_{k+1}&=${gain(z)}\,z_k
  \end{aligned}`;
  const high=update('0.78','-0.76');
  const eq=[
    [tex`f(x,z)=\tfrac{1}{2}(x^2+8z^2)`,tex`\nabla f=(x,\,8z)`],
    [tex`\eta=0.22`,high],
    [tex`1-8\eta=-0.76`,high],
    [tex`\eta=\tfrac18`,update('0.875','0')],
    [tex`-1<1-8\eta<0`,tex`\frac18<\eta<\frac14`],
    [tex`f_8(0.22)\approx ${f(trace[N]).toFixed(3)}`,tex`f_8(0.125)\approx ${f(controlled[N]).toFixed(3)}`]
  ];
  const prior='#acc7de';
  function chart(i,points,compare){
    // Both runs use the same zero line and vertical scale. Connect successive
    // iterates one segment at a time. The head follows the moving 3D point.
    const second=points===controlled, firstStep=compare?N:i;
    const xy=(path,j)=>[727+74*j,839-30*path[j][1]];
    const path=(samples,n,id,c)=>Array.from({length:N},(_,j)=>{
      const a=xy(samples,Math.min(j,n)),b=xy(samples,Math.min(j+1,n));
      return [line(id+'-edge'+j,...a,...b,{stroke:c,strokeWidth:3.3,opacity:j<n?1:0}),
        circle(id+'-sample'+j,...b,4.6,{fill:c,opacity:j<n?1:0})];
    });
    return [
      line('zero',702,839,1345,839,{stroke:muted,dash:'5 7',strokeWidth:1.6}),
      A('origin',683,838,tex`0`,21,{fill:muted,align:'end'}),
      group('samples',[
        path(trace,firstStep,'first',compare?prior:gold),
        circle('z-head',...xy(trace,firstStep),7.5,{fill:compare?prior:gold,stroke:'$bg',strokeWidth:2.8}),
        compare&&path(controlled,i,'second',gold),
        compare&&circle('control-head',...xy(controlled,i),7.5,{fill:gold,stroke:'$bg',strokeWidth:2.8}),
        numberText(second?'control-z':'z-value',434,832,points[i][1],{
          prefix:'$z =$ ',fill:compare&&!second?prior:gold,precision:3,size:27,font:'mono'})
      ]),
      T('steps',1510,839,L('반복 횟수','Iteration'),22,{align:'end',fill:muted})
    ];
  }
  function graph(i,cam,compare){
    const points=compare?controlled:trace;
    const objects=[curve,
      sphere3d('min',[0,-.728,0],.075,{color:'#ffffff'}),
      sphere3d('current',pos(trace[compare?N:i],.19),.125,{color:compare?prior:gold})];
    // Keep the high-rate path in place and draw the controlled run over it.
    // The old line keeps its IDs, including while the camera returns overhead.
    // Start a second marker at k=0. Never fly the completed iterate back
    // up the valley or draw a fictitious segment between the two runs.
    if(compare)objects.push(sphere3d('control-current',pos(controlled[i],.19),.125,{color:gold}));
    if(compare)for(let j=1;j<=N;j++){
      const a=pos(trace[j-1],.135),b=pos(trace[j],.135);
      objects.push(rod3d('segment'+j,a,b,.019,{color:prior}),
        sphere3d('sample'+j,a,.048,{color:prior}));
    }
    for(let j=1;j<=N;j++){
      const a=pos(points[j-1],.135),b=pos(points[j],.135);
      const rod=rod3d((compare?'control':'segment')+j,a,b,.023,{color:gold});
      if(j>i){rod.scale=[.00001,.00001,.00001];rod.position=a}
      objects.push(rod,sphere3d((compare?'marker':'sample')+j,a,j<=i?.063:.00001,{color:'#ffe7bd'}));
    }
    return view3d('graph',613,123,957,638,{objects,interactive:true,
      label:'3D quadratic objective and gradient descent iterates',camera:cam});
  }
  const diagonal={yaw:-32,pitch:58,distance:10.5,fov:35,target:[0,.35,0]};
  const above={yaw:0,pitch:83,distance:8.4,fov:35,target:[0,.05,0]};
  function drawing(s,i,points=trace,cam=s===0?diagonal:above){
    const [claim,explain]=i===0&&s===1
      ?[L('어느 좌표의\n부호가 바뀔까?', 'Which coordinate\nwill change sign?'),
        L('아직 출발점입니다. 두 식에서\n각 좌표에 곱하는 수를 비교해 보세요.', 'Start at the orange point.\nCompare the two multipliers below.')]
      :i===0&&s===3
        ?[copy[s][0],L('같은 출발점에서 다시 시작합니다.\n이번에는 z가 어디에 도착할까요?', 'Restart at the same point.\nWhere will the first step put z?')]
        :copy[s];
    return [
      graph(i,cam,s>=3),
      T('chapter',80,66,'OPTIMIZATION     /     GRADIENT DESCENT',21,{font:'mono',fill:sea,tracking:1.4}),
      T('mode',1510,66,s===3||s===5?L('$\\eta=0.125$    /    이전 경로  0.22','$\\eta=0.125$    /    PREVIOUS  0.22'):'$\\eta=0.22$',20,{font:'mono',align:'end',fill:muted}),
      line('top',80,108,1520,108,{stroke:'$line',strokeWidth:1.5}),
      T('claim',79,244,claim,58,{weight:720,lineHeight:79,maxWidth:550,tracking:-2}),
      T('explain',82,413,explain,27,{fill:muted,lineHeight:43,maxWidth:530}),
      A('equation',83,532,eq[s][0],s===5?44:40,{morph:false,fill:s===5?'#acc7de':ink,maxWidth:508}),
      A('update',83,654,s===3&&i===0?update('0.875','(1-8\\eta)'):eq[s][1],
        s===4?53:40,{morph:s===1||s===4||s===5?false:true,fill:s===4?prior:s===5?gold:ink,maxWidth:518}),
      line('bottom',80,777,1520,777,{stroke:'$line',strokeWidth:1.5}),
      A('readout',80,831,tex`k=${i}\qquad f=${f(points[i]).toFixed(3)}`,29,{fill:s===4?prior:gold,morph:false}),
      ...chart(i,points,s>=3)
    ];
  }
  function view(s,i,cam){
    const change=s===3||s===5;
    const verify=s===1?[{target:'update',contains:'-0.76'}]:
      s===3?[{target:'control-z',equals:1.25},{target:'control-head',equals:[727,801.5]},
        {target:'z-head',at:[.2,.48,.78,1],equals:[1319,839-30*1.25*(-.76)**8]}]:
      s===4?[{target:'update',contains:tex`\frac18<\eta<\frac14`}]:
      s===5?[{target:'equation',contains:'0.141'},{target:'update',contains:'0.399'}]:[{target:'readout',contains:'0.141'}];
    return {nodes:drawing(s,i,change?controlled:trace,cam),duration:2140,expect:verify,
      timeline:{cues:{tilt:100,settle:1390,read:1660},tracks:[
        {target:'graph',channel:'camera',label:'View',from:'tilt',to:'settle',ease:[.38,0,.25,1]},
        {target:'claim',to:840,label:'Question'},
        {target:['equation','update'],from:640,to:1380,stagger:190,label:'Derivation'},
        {target:'explain',from:'settle',to:'end',label:'Interpretation'},
        ...(s===3?[{target:'graph',channel:'objects',objects:'control-current',from:870,to:'read',label:'Same start'},
          {target:'control-head',from:870,to:'read',label:'Start at k = 0'}]:[]),
        ...(s>=3?[{target:change?'z-value':'control-z',from:560,to:880,label:'Release reading'},
          {target:change?'control-z':'z-value',from:940,to:'read',label:'Selected coordinate'},
          {target:'readout',from:740,to:'read',label:'Selected loss'}]:[])
      ]}};
  }
  function walk(s,points,from){
    // The first signed crossing deserves a full beat. The shorter later
    // beats still leave the old loss on screen until the next point lands.
    const first=1030,pace=520,total=first+pace*(N-from-1);
    const move=j=>{
      const ms=j===from+1?first:pace;
      return {nodes:drawing(s,j,points),timeline:{tracks:[
        {target:'graph',channel:'objects',to:ms-78,label:'Move iterate'},
        {target:'$samples',to:ms-78,label:'Plot the same z'},
        {target:'readout',from:ms-118,label:'Update loss'},
        ...(j===from+1?[{target:'explain',from:ms*.46,label:'Interpret the sign'}]:[])
      ]}};
    };
    return {...move(N),duration:total,beats:
      Array.from({length:N-from-1},(_,j)=>({at:(first+j*pace)/total,...move(from+j+1)})),
      expect:[{target:'readout',contains:s===2?'0.141':'0.399'},
        {target:s===2?'z-value':'control-z',equals:s===2?.139:0,tolerance:.0005}]};
  }
  const scene=(id,s,steps)=>({id,title:s?copy[s][0]:title,bare:true,steps});
  return {title,appearance,inlineMath:true,lang:'en',languages:['en','ko'],theme:{bg:'#09131a',ink,accent:sea,line:'#334652'},scenes:[
    scene('valley',0,[{nodes:drawing(0,0),expect:[{target:'readout',contains:'9.630'}]}]),
    scene('cross',1,[view(1,0,above),{duration:1730,nodes:drawing(1,1),expect:[
        {target:'readout',contains:'5.666'},{target:'z-value',equals:-.95}],timeline:{
        cues:{cross:650,land:1080},tracks:[{target:'graph',channel:'objects',to:'land',label:'First update'},
          {target:'$samples',to:'land',label:'Cross zero'},
          {target:'claim',from:'cross',to:1530,label:'Name the crossing'},
          {target:'explain',from:'land',label:'Read the sign'},
          {target:'readout',from:'land-55',to:1310,label:'Loss after landing'}]}}]),
    scene('oscillate',2,[walk(2,trace,1),view(2,N,diagonal)]),
    scene('compare',3,[view(3,0,above),walk(3,controlled,0)]),
    scene('range',4,[view(4,N,diagonal),view(5,N,above)])
  ]};
};
