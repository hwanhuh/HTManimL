// Adapted from Hwan Heo's Faster Inference, Fewer Bytes, slides 9–16.
// The opening is a count of logical transfers of one S-byte activation.
// The closing numbers are measurements of the whole conference workload.
export default function({rect,line,text,math,tex,polyline,circle,link}){
  const L=(en,ko)=>({en,ko}),ink='$ink',tint='$surface',weak='$muted',hair='$line';
  const teal='$accent',blue='#3d74b5',gold='#c78232',face='#17745e',snow='#fffefd';
  const appearance={'$accent':['#08715b','#63e3bf'],[blue]:['#2f649e','#8dc4ff'],
    [gold]:['#a14c0e','#ffbb75'],[face]:['#08715b','#166454'],[snow]:['#ffffff','#edfff9']};
  const label=(id,x,y,value,size=26,fill=ink,more={})=>
    text(id,x,y,value,{size,align:'middle',fill,weight:580,...more});
  const cap=(id,x,y,value,fill=weak,more={})=>label(id,x,y,value,21,fill,{tracking:1.25,weight:730,...more});
  const eq=(id,x,y,value,size=40,fill=ink,more={})=>math(id,x,y,value,{size,align:'middle',fill,...more});
  const box=(id,x,y,w,h,fill=tint,stroke='none',more={})=>
    rect(id,x-w/2,y-h/2,w,h,{fill,rx:9,stroke,strokeWidth:2,...more});
  const arrow=(id,a,b,color=weak,more={})=>line(id,...a,...b,{stroke:color,strokeWidth:2.7,arrow:true,...more});
  const row=(n,f)=>Array.from({length:n},(_,i)=>f(i));
  const phase=(at,nodes,options={})=>({at,nodes,...options});
  const heading=L('What if we fused the operations?','연산을 하나로 합치면 어떨까?');
  const section='KERNEL FUSION',path='Q/K FAST PATH';
  const intro=[cap('intro-tag',800,245,section,teal,{tracking:3}),
    label('question',800,374,heading,75,ink,{weight:750,tracking:-2.5,maxWidth:1410}),
    eq('formula',800,552,tex`y=(x\times s+b)\times g`,77,teal)];
  const toyOps=[tex`\times s`,'+b',tex`\times g`];
  const count=L('Count only reads and writes of the activation. The scale, bias and gate are scalars.',
    '활성값의 읽기와 쓰기만 셉니다. 배율, 편향, 게이트는 스칼라입니다.');
  function memory(id,x,y,w){
    return [box(id,x,y,w,59,tint,hair),cap(id+'-name',x,y,'GLOBAL MEMORY',weak,{tracking:2.4})];
  }
  // The same six paths remain on screen during all three eager operations.
  // When fusion removes two round trips, only the input and output survive.
  function toy(hot=-1,fused=false,progress=-1,showCost=hot===2&&progress===1){
    const x=[243,558,873],y=455;
    const call=['t1 = x * s','t2 = t1 + b','y  = t2 * g'];
    const active=i=>hot===i||fused;
    const op=(i,symbol)=>active(i)?tex`{\color{#3d74b5}{${symbol}}}`:symbol;
    const expression=tex`y=(x\mathbin{${op(0,'\\times')}}s\mathbin{${op(1,'+')}}b)\mathbin{${op(2,'\\times')}}g`;
    const flow=(id,pts,f)=>[polyline(id,pts,{stroke:gold,strokeWidth:3.4,draw:f,fill:'none'}),
      circle(id+'-datum',0,0,8.5,{fill:gold,stroke:'$bg',strokeWidth:2,follow:id})];
    const color=i=>active(i)?teal:weak;
    return [
      eq('formula',558,253,expression,53,ink),
      line('divide',1060,231,1060,740,{stroke:hair,strokeWidth:2}),
      cap('eager-name',1120,280,'EAGER',fused?weak:teal,{align:'start'}),
      row(3,i=>label('call-'+i,1120,345+i*55,call[i],29,hot===i&&!fused?teal:weak,
        {align:'start',weight:hot===i?750:510,font:'mono'})),
      line('code-rule',1120,518,1510,518,{stroke:hair,strokeWidth:2}),
      cap('fusion-name',1120,570,'FUSED',fused?teal:weak,{align:'start'}),
      label('fused-call',1120,636,'y = fused(x, s, b, g)',26,fused?teal:weak,{font:'mono',align:'start'}),
      memory('memory',558,709,924),
      fused&&box('envelope',558,y,925,154,'none',teal),
      row(3,i=>{
        const X=x[i],on=active(i),launch=fused?558:X;
        return [
          (!fused||i===1)&&[
            cap('launch-'+i,launch,328,fused?'1 LAUNCH':'LAUNCH '+(i+1),color(i)),
            arrow('dispatch-'+i,[launch,351],[launch,fused?372:395],color(i))],
          box('op-'+i,X,y,224,96,on?face:tint,on?'none':hair),
          eq('op-math-'+i,X,y,toyOps[i],45,on?snow:ink),
          (!fused||!i)&&[arrow('load-'+i,[X-48,674],[X-48,513],on?blue:hair),
            label('read-'+i,X-83,594,L('read','읽기'),20,on?blue:weak)],
          (!fused||i===2)&&[arrow('store-'+i,[X+48,513],[X+48,674],on?gold:hair),
            label('write-'+i,X+88,594,L('write','쓰기'),20,on?gold:weak)],
          fused&&i<2&&arrow('bypass-'+i,[X+119,y],[x[i+1]-119,y],teal),
          progress>=0&&hot===i&&!fused&&flow('trace-'+i,[[X-48,673],[X-48,488],[X+48,488],[X+48,673]],progress)
        ];
      }),
      // Label the payload between each store and the next load. When the
      // kernels merge, those same two payloads travel up to the bypasses.
      (showCost||fused)&&row(2,i=>{
        const a=x[i]+48,b=x[i+1]-48;
        return [!fused&&polyline('round-'+i,[[a+10,632],[a+10,652],[b-10,652],[b-10,632]],
          {stroke:gold,strokeWidth:2.5,fill:'none'}),
          eq('intermediate-'+i,(a+b)/2,fused?418:625,tex`t_{${i+1}}`,32,fused?teal:gold)];
      }),
      fused&&[label('register',558,594,L('Keep both intermediates in registers.','두 중간값을 레지스터에 보관합니다.'),26,teal),
        progress>=0&&flow('fused-flow',[
          [195,674],[195,488],[343,488],[371,455],[430,455],[458,488],
          [658,488],[686,455],[745,455],[773,488],[921,488],[921,674]
        ],progress)],
      // These count different executions. Swap whole equations so a scrub
      // can never leave the shared symbols behind as "S + S = S".
      (fused?progress<0:showCost)&&eq(fused?'fused-ledger':'ledger',558,778,fused?tex`S+S=2S`:tex`3(S+S)=6S`,36,teal)
    ];
  }
  const toyTitle=L('Three operations, three kernels','연산 세 개, 커널 세 개');
  const fusedTitle=L('Three operations, one kernel','연산 세 개, 커널 한 개');
  const eSub=L('Each kernel reads and writes the entire $S$-byte activation.','커널마다 $S$바이트인 활성값 전체를 읽고 씁니다.');
  const fSub=L('Which values still have to cross the global memory boundary?','어떤 값이 여전히 전역 메모리를 오갈까요?');
  const eager={title:toyTitle,subtitle:eSub,caption:count};
  const fused={title:fusedTitle,subtitle:fSub,caption:L('The arithmetic stays the same. Two round trips disappear.',
    '계산은 그대로 두고 전역 메모리 왕복 두 번을 없앴습니다.')};
  const operations=[
    L('Read $x$, multiply by $s$, then write $t_1$ back to memory.',
      '$x$를 읽고 $s$를 곱한 다음 $t_1$을 메모리에 씁니다.'),
    L('Read back $t_1$, add the bias $b$, then write $t_2$.',
      '메모리에서 $t_1$을 읽고 편향 $b$를 더한 다음 $t_2$를 씁니다.'),
    L('If $t_1$ and $t_2$ stay inside one kernel, how many of these six transfers remain?',
      '$t_1$과 $t_2$를 커널 안에 두면 여섯 번의 전송 중 몇 번이 남을까요?')
  ];
  const explain=[
    {title:heading,bare:true,steps:[{nodes:intro}]},
    {...eager,eyebrow:section,steps:[{duration:1750,nodes:toy(),timeline:{tracks:[
        {target:'formula',to:1470,label:'Keep the expression'},
        {target:['@title','@subtitle'],from:130,to:1200,label:'Count the launches'}
      ]}},
      ...operations.map((caption,i)=>({
        duration:i===2?2670:1750,caption,captionAt:i===2?.87:.78,beats:[phase(.28,toy(i,false,0))],
        nodes:toy(i,false,1),timeline:{tracks:[
          {target:'trace-'+i,channel:'draw',ease:'linear',to:1260,label:'Read and write '+(i+1)},
          ...(i===2?[{target:['round-0','round-1','intermediate-0','intermediate-1'],from:1260,to:1570,label:'Locate both temporary values'},
            {target:'ledger',from:1540,to:1830,label:'Count the three completed round trips'}]:[])
        ]},expect:[
          {target:'trace-'+i,anchor:'end',distanceTo:'trace-'+i+'-datum',equals:0,at:[.39,.56,.76]},
          ...(i===2?[{target:'ledger',contains:'6S',afterDraw:'trace-2'},{target:'@caption',after:'ledger'}]:[])
        ]
      }))]},
    {...fused,eyebrow:section,steps:[{
      duration:3800,expect:[{target:'fused-ledger',afterDraw:'fused-flow'},
        {target:'intermediate-0',at:.53,contains:'t_{1}'},{target:'intermediate-1',at:.53,contains:'t_{2}'},
        {target:'fused-flow',anchor:'end',distanceTo:'fused-flow-datum',equals:0,at:[.59,.69,.8]}],beats:[
        phase(.12,toy(-1,false,-1,true),{...eager,caption:''}),
        phase(.53,toy(-1,true,0),{...fused,caption:'',timeline:{tracks:[
          {target:'ledger',to:365,label:'Clear the three-kernel cost'},
          {target:['round-0','round-1'],to:290},
          {target:['intermediate-0','intermediate-1'],from:80,to:1080,stagger:155,label:'Move each intermediate inside the kernel'},
          {target:['store-0','load-1','store-1','load-2','write-0','read-1','write-1','read-2'],to:730,label:'Remove two round trips'},
          {target:'register',from:1220,to:1550},
          {target:'envelope',from:320,to:1120,label:'One kernel boundary'},
          {target:['bypass-0','bypass-1'],from:700,to:1320,stagger:145,label:'Stay in registers'}
        ]}}),
        phase(.86,toy(-1,true,1),{...fused,caption:'',timeline:{tracks:[
          {target:'fused-flow',channel:'draw',ease:'linear',label:'One input and one output'}
        ]}})
      ],nodes:toy(-1,true)
    }]}
  ];
  // Retain the surrounding operators when the highlighted kernel opens up.
  const strip=(y=295)=>[
    box('projection',315,y,364,86,tint,hair),label('project-name',315,y,'QKV projection',29),
    box('envelope',800,y,390,86,face),label('transform-name',800,y,'Q/K norm + RoPE',29,snow),
    box('attention',1285,y,364,86,tint,hair),label('attention-name',1285,y,'Attention',29),
    arrow('to-norm',[508,y],[593,y]),arrow('to-attn',[1007,y],[1092,y])
  ];
  const inModel=[strip(402),
    label('profile',800,593,L('Profiling a sparse 3D DiT revealed the next opportunity.',
      'Sparse 3D DiT를 프로파일링하니 다음 최적화 대상이 보였습니다.'),37),
    label('profile-hint',800,665,L('Between projection and attention, two vectors take the same path.',
      'Projection과 attention 사이에서 두 벡터가 같은 연산을 거칩니다.'),29,weak)];
  const names=['Q','K','V'];
  const outputs=(focus=false)=>names.map((name,i)=>{
    const x=1320,y=381+i*130,c=focus&&i<2;
    return [
      box('vec-'+i,x,y,308,88,c?face:tint,c?'none':hair),
      eq('letter-'+i,x,y,name,47,c?snow:ink),
      link('project-'+i,'projection','vec-'+i,{gap:12,arrow:true,bend:'x',stroke:c?teal:weak,strokeWidth:2.7})
    ];
  });
  function attention(focus){
    return [eq('score',800,281,focus?
      tex`\operatorname{Attention}(Q,K,V)=\operatorname{softmax}\left(\frac{\color{#3d74b5}{QK^\top}}{\sqrt D}\right)V`:
      tex`\operatorname{Attention}(Q,K,V)=\operatorname{softmax}\left(\frac{QK^\top}{\sqrt D}\right)V`,44),
      box('features',240,511,288,96,tint,hair),
      eq('features-eq',240,511,tex`X=[f_1;\ldots;f_T]`,33),
      box('projection',733,511,374,96,face),label('project-name',733,511,'QKV projection',30,snow),
      arrow('project-in',[400,511],[532,511]),outputs(focus),
      eq('weights',523,673,tex`Q=XW_Q,\qquad K=XW_K,\qquad V=XW_V`,34,weak)];
  }
  const transforms=[tex`\rho(u)`,tex`\gamma\odot u\,\rho(u)`,tex`R(p)\widehat u`];
  const opNames=['RMS coefficient','Normalization','3D RoPE'];
  const detail=[
    tex`\rho(u)=\left[\frac{\max(\sum_j u_j^2,\epsilon)}{D}\right]^{-1/2}`,
    tex`\widehat u=\gamma\odot u\,\rho(u)`,tex`u'=R(p)\widehat u`];
  function pipeline(){
    return [
      row(2,i=>[box('vec-'+i,175,365+i*159,175,94,face),eq('letter-'+i,175,365+i*159,names[i],47,snow),
        link('branch-'+i,'vec-'+i,'stage-0',{bend:'x',stroke:teal,strokeWidth:3,arrow:true,gap:12})]),
      eq('domain',175,669,tex`u\in\{q,k\}`,31,weak),eq('dim',175,721,'D=128',30,weak),
      row(3,i=>{
        const x=504+418*i;
        return [cap('op-name-'+i,x,328,opNames[i],teal),
          box('stage-'+i,x,445,322,108,tint,hair),eq('stage-math-'+i,x,445,transforms[i],39),
          i<2&&arrow('next-'+i,[x+171,445],[x+247,445],weak),
          eq('definition-'+i,x,663,detail[i],32,ink,{maxWidth:390}),
          label('explain-'+i,x,763,[L('Inverse RMS','RMS의 역수'),L('Learned gain','학습한 배율'),L('Rotate by position','위치에 따른 회전')][i],24,weak)];
      })];
  }
  // Times are local to the segment after Q and K have reached the left.
  // Each definition travels with its operation and its incoming edge.
  const stageTracks=row(3,i=>[{
    target:['op-name-'+i,'stage-'+i,'stage-math-'+i,
      ...(i?['next-'+(i-1)]:['branch-0','branch-1','domain','dim'])],
    from:470*i,to:710+470*i,label:opNames[i]
  },{target:['definition-'+i,'explain-'+i],from:335+470*i,to:825+470*i,label:'Define '+opNames[i]}]).flat();
  const qkCaption=L('If all three stages share one launch, must the input be read just once?',
    '세 단계를 한 번에 실행하면 입력도 꼭 한 번만 읽게 될까요?');
  function qk(one){
    return [strip(277),one&&box('registers',800,515,1230,153,'none',teal),
      memory('qk-memory',800,744,1250),
      row(3,i=>{
        const x=365+435*i;
        return [(!one||i===1)&&[
          link('split-'+i,'envelope','op-name-'+i,{sourceSide:'bottom',sourceAt:.2+.3*i,
            targetSide:'top',gap:6,bend:'y',stroke:teal,strokeWidth:2.7}),
          cap('op-name-'+i,x,383,one?'1 LAUNCH':opNames[i],teal),
          arrow('send-'+i,[x,406],[x,one?430:450],teal)],
          box('stage-'+i,x,515,333,102,tint,hair),eq('stage-math-'+i,x,515,transforms[i],40,ink),
          one&&i<2&&arrow('next-'+i,[x+177,515],[x+257,515],teal),
          (!one||i===0)&&[arrow('q-load-'+i,[x-65,706],[x-65,577],blue),
            label('q-loader-'+i,x-111,640,L('load','읽기'),22,blue)],
          (!one||i===2)&&[arrow('q-store-'+i,[x+65,577],[x+65,706],gold),
            label('q-writer-'+i,x+111,640,L('store','쓰기'),22,gold)]];
      }),
      one&&[arrow('q-reload',[430,706],[430,602],blue,{dash:'7 6'}),
        label('reload-note',453,644,L('may reload','다시 읽을 수 있음'),22,blue,{align:'start'}),
        eq('warning',886,654,tex`\text{one launch}\ \not\Rightarrow\ \text{one load}`,36,teal)]
    ];
  }
  const bench=[9.250,7.184],launchCounts=[31922,10252];
  const elapsed=bench[0]-bench[1],saved=(100*elapsed/bench[0]).toFixed(1);
  const barWidth=i=>835*bench[i]/bench[0];
  // Only the outline travels. Its width has no time units. Give it a
  // second, equally long track before drawing either measured quantity.
  const rail=(id,y)=>box(id,823.5,y,835,68,'none',id==='registers'?weak:teal,{rx:5});
  const engine=(i,y)=>label('engine-'+i,354,y,['PyTorch','Naive CUDA'][i],31,ink,{align:'end'});
  const rails=[rail('registers',321),rail('fused-track',476)];
  const results=visible=>[
    rails,
    row(2,i=>{
      const y=321+i*155,w=(!i||visible)?barWidth(i):1;
      return [engine(i,y),
        rect('runtime-'+i,406,y-34,w,68,{fill:i?teal:weak,rx:5}),
        (!i||visible)&&label('latency-'+i,1270,y,bench[i].toFixed(3)+' s',33,i?teal:ink,
          {align:'start',font:'mono',weight:640,delay:.75,span:.25})];
    }),
    visible&&[
      polyline('saved-span',[[406+barWidth(1),521],[406+barWidth(1),539],[1241,539],[1241,521]],
        {fill:'none',stroke:teal,strokeWidth:3}),
      eq('elapsed',810,565,tex`${bench[0].toFixed(3)}-${bench[1].toFixed(3)}=${elapsed.toFixed(3)}\ \mathrm{s}`,36,teal),
      label('time-percent',406+(835+barWidth(1))/2,571,'−'+saved+'%',30,teal,{weight:730}),
      line('rule',92,613,1508,613,{stroke:hair,strokeWidth:2}),
      cap('launches',800,660,L('TOTAL KERNEL LAUNCHES','전체 커널 실행 횟수'),weak),
      eq('totals',800,734,launchCounts.map(n=>n.toLocaleString('en-US').replace(',','{,}')).join(tex`\ \longrightarrow\ `),61,teal)]
  ];
  return {title:L('Kernel fusion in a 3D DiT','3D DiT의 커널 퓨전'),appearance,lang:'en',languages:['en','ko'],inlineMath:true,
    scenes:[...explain,
      {title:L('Where does this fit in a DiT?','DiT에서는 어디에 쓸 수 있을까?'),eyebrow:path,
        steps:[{duration:2050,nodes:inModel,timeline:{tracks:[
          {target:['@title','@eyebrow'],to:1140,label:'Find the same pattern in a DiT'},
          {target:['envelope','transform-name'],to:1490,label:'Focus on Q and K'},
          {target:['profile','profile-hint'],from:880,to:1900,stagger:130,label:'Read the profile'}
        ]}}]},
      {title:L('Why Q and K?','왜 Q와 K일까?'),eyebrow:path,
        subtitle:L('The dot product sets the attention score.','두 벡터의 내적이 attention 점수를 결정합니다.'),
        steps:[{duration:2050,nodes:attention(false),timeline:{tracks:[
          {target:['@title','@subtitle'],to:1250,label:'Choose the operands'},
          {target:'score',from:410,to:1590,label:'Read the score'},
          {target:['projection','project-name'],to:1490,label:'Open the projection'}
        ]}},
          {duration:1250,nodes:attention(true),caption:L('Q and K decide where to look. V carries the information to retrieve.',
            'Q와 K로 어디를 볼지 정합니다. V에는 가져올 정보가 담겨 있습니다.')}]},
      {title:L('Inside the Q/K path','Q와 K가 거치는 연산'),eyebrow:path,
        subtitle:L('Both vectors pass through normalization and a position-dependent rotation.',
          '두 벡터 모두 정규화한 다음 위치에 따라 회전합니다.'),
        steps:[{duration:3400,captionAt:.91,beats:[phase(.455,[row(2,i=>[box('vec-'+i,175,365+i*159,175,94,face),
          eq('letter-'+i,175,365+i*159,names[i],47,snow)])],{timeline:{tracks:[
            {target:['vec-0','letter-0','vec-1','letter-1'],label:'Carry Q and K into the pipeline'}
          ]}})],
          nodes:pipeline(),timeline:{tracks:stageTracks},
          expect:[{target:'definition-0',after:'stage-0'},{target:'definition-1',after:'definition-0'},
            {target:'definition-2',after:'definition-1'},{target:'@caption',after:'definition-2'}],
          caption:L('Compute the inverse RMS, apply the learned gain, then rotate the normalized vector.',
            'RMS의 역수를 구하고 학습한 배율을 적용한 다음 정규화된 벡터를 회전합니다.')}]},
      {title:L('Three stages, three memory boundaries','단계마다 반복되는 메모리 접근'),eyebrow:path,
        subtitle:L('Eager execution stores each result for the next kernel.','Eager 모드에서는 다음 커널을 위해 중간 결과를 저장합니다.'),
        steps:[{duration:2160,captionAt:.84,caption:qkCaption,nodes:qk(false),timeline:{tracks:[
          {target:['projection','project-name','to-norm','envelope','transform-name','to-attn','attention','attention-name'],
            from:470,to:1060,label:'Locate the Q/K block'},
          {target:'qk-memory',from:780,to:1290,label:'Global memory'},
          {target:'qk-memory-name',from:870,to:1320,label:'Global memory label'},
          ...row(3,i=>({target:['split-'+i,'send-'+i,'q-load-'+i,'q-loader-'+i,'q-store-'+i,'q-writer-'+i],
            from:1000+235*i,to:1600+235*i,label:opNames[i]+' transfers'}))
        ]}}]},
      {title:L('Three stages, one kernel','세 연산을 하나의 커널로'),eyebrow:path,
        subtitle:L('Fuse the normalization and rotation. The input may still be read more than once.',
          '정규화와 회전을 합쳐도 입력을 여러 번 읽을 수 있습니다.'),
        steps:[{duration:2340,nodes:qk(true),timeline:{
          cues:{join:590,local:1270,read:1650},tracks:[
            {target:['q-store-0','q-writer-0','q-load-1','q-loader-1','q-store-1','q-writer-1','q-load-2','q-loader-2'],
              from:100,to:'join+250',label:'Remove the two intermediate round trips'},
            {target:['split-0','split-2','op-name-0','op-name-2','send-0','send-2'],to:'join',label:'Retire the outer launches'},
            {target:['op-name-1','send-1','registers'],from:350,to:'local',label:'Enclose all three stages'},
            {target:['next-0','next-1'],from:'join+110',to:'local+160',label:'Pass the intermediates directly'},
            {target:['q-reload','reload-note'],from:'local+80',to:1760,label:'An input can be loaded again'},
            {target:'warning',from:1780,to:2190,label:'Distinguish launches from loads'},
            {target:'@subtitle',from:1730,to:2310}
          ]},expect:[{target:'warning',at:.62,visible:false},{target:'warning',after:'q-reload'},
            {target:'registers',at:.62},{target:'q-load-0'},{target:'q-store-2'}]}]},
      {title:L('The first fused baseline','첫 번째 퓨전 결과'),eyebrow:'END-TO-END  /  SPARSE 3D DiT',
        subtitle:L('Measured inference time after fusing several operations across the model.',
          '모델 전반에서 여러 연산을 합친 뒤 전체 추론 시간을 측정했습니다.'),
        steps:[{duration:3100,captionAt:.88,
          caption:L('How much time did the whole model save? The transfer count alone cannot tell us.',
            '모델 전체에서 몇 초를 줄였을까요? 전송 횟수만으로는 알 수 없습니다.'),beats:[
          phase(.4,[rail('registers',321),rail('fused-track',321)],{timeline:{tracks:[
            {target:['warning','q-reload','reload-note'],to:240},
            {target:'registers',from:175,to:1200,label:'Keep the enclosing stroke'},
            {target:'fused-track',from:1170,to:1240,label:'Copy the outline at rest'}
          ]}}),
          phase(.68,[rails,engine(0,321),engine(1,476),rect('runtime-0',406,287,1,68,{fill:weak,rx:5})],{timeline:{tracks:[
            {target:'fused-track',to:730,label:'Separate two equal tracks'},
            {target:['engine-0','engine-1'],from:245,to:700,stagger:125,label:'Name the two runs'}
          ]}})
        ],timeline:{tracks:[
          {target:'runtime-0',to:740,label:'Fill the measured baseline'},
          {target:'latency-0',from:690,to:980,label:'Read the time in seconds'}
        ]},nodes:results(false),expect:[
          {target:'registers',at:[.25,.5,.68]}, {target:'latency-0',equals:'9.250 s'},
          {target:'engine-1',at:.68,equals:'Naive CUDA'}
        ]},
          {duration:3060,timeline:{tracks:[
            {target:'runtime-1',to:1380,label:'Time for fused CUDA'},
            {target:'latency-1',from:1380,to:1690,label:'Read the measured time'},
            {target:'saved-span',from:1660,to:1950,label:'Measure the gap between the bars'},
            {target:'elapsed',from:1870,to:2220,label:'Subtract the measured times'},
            {target:'time-percent',from:2160,to:2410,label:'Divide by the PyTorch baseline'},
            {target:['rule','launches','totals'],from:2350,to:2600,stagger:105,label:'Compare launch counts separately'}
          ]},nodes:results(true),captionAt:.92,expect:[{target:'latency-1',equals:'7.184 s'},
            {target:'elapsed',contains:'2.066',after:'latency-1'},{target:'time-percent',equals:'−22.3%',after:'elapsed'},
            {target:'totals',after:'time-percent'},{target:'@caption',after:'totals'}],
          caption:L(`Inference took ${saved}% less time on the conference workload.`,
            `발표에서 측정한 전체 추론 시간이 ${saved}% 줄었습니다.`)}]}
    ]};
}
