// One nonzero row. A "transfer" here counts the bytes of a full FP32
// vector read or write, independently of cache hits and transaction size.
// Additional paints for diagrams, ordered light then dark.
const appearance={
  '$accent':['#16744d','#90e5ad'],
  '#71d9c9':['#06766f','#71d9c9'],
  '#6be0d6':['#137f74','#6be0d6'],
  '#72decb':['#10796f','#72decb'],
  '#24372b':['#e4f4ea','#1b352c'],
  '#253d30':['#dff2e6','#1e392d'],
  '#304d51':['#c6dadb','#315454'],
  '#245251':['#b8ddd8','#245251'],
  '#487278':['#739693','#64898a'],
  '#7caaac':['#477676','#89b6b5']
};
export default function ({rect, text, numberText, math:equation, tex, line, circle, path, polyline, link}) {
  const L = (en,ko) => ({en,ko});
  const seq = (n,f) => Array.from({length:n},(_,i)=>f(i));
  const ink='#f5f3e7', muted='#a4b4b7', hair='#31434b', paper='#091418',
        green='#c7f782', cyan='#6be0d6', coral='#ff957d', quiet='#16282e';
  const theme={bg:paper, ink, muted, line:hair, accent:green, accent2:coral, surface:quiet};
  const T=(id,x,y,value,size,fill=ink,opt={})=>text(id,x,y,value,{size,fill,...opt});
  const M=(id,x,y,value,size=20,fill=muted,opt={})=>T(id,x,y,value,size,fill,{font:'mono',weight:500,tracking:0.8,...opt});
  const rule=(id,x,y,u,v,stroke=hair,opt={})=>line(id,x,y,u,v,{stroke,strokeWidth:2,...opt});
  const middle={align:'middle'},end={align:'end'};
  const chip=(id,x,y,w,h,fill,opts={})=>rect(id,x,y,w,h,{rx:3,fill,...opts});
  const D=128, lanes=32, bytes=4*D;
  const lane=9, sample=lane+3*lanes;
  // Keep the very same cell outlined as the 32 × 4 drawing changes scale.
  const witness=(x,y,w,h,dx,dy)=>rect('focus',x+lane*w/lanes-2,y+3*h/4-2,
    w/lanes-dx+4,h/4-dy+4,{fill:'none',stroke:ink,strokeWidth:3});
  // A single logical row is shown as four bands of 32 values. Folding the
  // bands into an axonometric plane for the opening preserves all cell IDs.
  function tile(id,x,y,ux,uy,vx,vy,color,opts) {
    const p=(u,v)=>[x+ux*u+vx*v,y+uy*u+vy*v].map(n=>Math.round(n*10)/10).join(' ');
    return path(id,'M'+p(0,0)+' L'+p(1,0)+' L'+p(1,1)+' L'+p(0,1)+' Z',{fill:color,stroke:'none',...opts});
  }
  const heroTitle = L('One kernel. Two reads.','커널은 하나, 읽기는 두 번.');
  const hero = () => {
    const P=(u,v,h)=>[966+16*u-46*v,112+3.35*u+20.6*v+207*h];
    const prism = (key,h) => {
      const palette=h===2?['#33716f','#419d94','#71d9c9']:h===1?['#245251','#366f6a','#54a39a']:['#304d51','#487278','#7caaac'];
      return [
        seq(D,i=>{
          const u=i%32,v=Math.floor(i/32),[x,y]=P(u,v,h);
          const color= i%lanes===9 ? green : palette[((u*11+v*7+i*i)%13+13)%3];
          return tile(key+'-'+i,x,y,14.75,3.09,-41.4,18.54,color,{opacity:i%lanes===9?1:.86,delay:(u+v)*.01});
        }),
        seq(4,i=>{
          const [x,y]=P(9.5,i+.5,h);
          return h===0 ? circle('cap-'+i,x,y,3.3, {fill:paper}) : [
            rule('trace-'+h+'-'+i,x,y,x,y-207,green,{strokeWidth:1.7,dash:'4 5',opacity:.72}),
            circle('cap-'+h+'-'+i,x,y,4,{fill:green,stroke:paper,strokeWidth:1.5})
          ];
        })
      ];
    };
    return [
      seq(5,i=>{const [x,y]=P(8*i,0,0);return rule('guide-'+i,x,y-38,x,y+422,hair,{dash:'2 7',strokeWidth:1.4})}),
      prism('source',2),prism('read-again',1),prism('read',0),
      M('mast',86,100,'GPU    /    MEMORY TRAFFIC',20,cyan,{tracking:2.5}),
      T('hero-1',80,288,L('One kernel.','커널은 하나,'),105,ink,{weight:700,tracking:-4,maxWidth:675}),
      T('hero-2',80,422,L('Two reads.','읽기는 두 번.'),105,green,{weight:700,tracking:-4,maxWidth:675}),
      T('hero-desc',88,552,L('Where should a warp keep the input','배율을 계산하는 동안 입력을'),34,muted),
      T('hero-desc2',88,601,L('while it computes the scale?','어디에 보관해야 할까요?'),34,muted),
      rule('ruler',86,778,1514,778),
      M('fig',86,826,'RMS NORMALIZATION',20,ink),M('fig2',1514,826,'128 × FP32    /    512 B',20,muted,end),
      [L('READ  02','읽기  02'),L('READ  01','읽기  01'),L('INPUT  x','입력  x')].map((label,i)=>[
        rule('rail'+i,1370,145+i*207,1511,145+i*207,i===2?cyan:hair),
        M('rail-label'+i,1510,121+i*207,label,19,i===2?cyan:ink,end)
      ])
    ];
  };
  const values=(x,y,w,h,focus=false)=>seq(D,i=>{
    const col=i%lanes,row=Math.floor(i/lanes),dx=w/lanes,dy=h/4;
    const hot=col===9;
    const hue=['#286765','#35948b','#54baaa','#72decb'][(i*7+row)%4];
    return tile('source-'+i,x+dx*col,y+dy*row,dx-4,0,0,dy-5,hot?green:hue,{
      opacity:focus==='used'?.035:(!focus||hot?1:.23),group:'row',delay:0,span:.82
    });
  });
  // Follow the bottom entry in lane 9 from the diagram to its own factor.
  // Reading x for a reduction does not make the original input redundant.
  const factor=L('Why read the same row twice?', '같은 행을 왜 두 번 읽을까?');
  function math(step) {
    const i=step?String(sample):'i';
    const cx=88+(sample%lanes+.5)*792/lanes-2;
    return [
      M('row-label',88,290,'x   /   128 × FP32',22,cyan),
      equation('row-bytes',880,290,tex`128\times4\,\mathrm{B}=512\,\mathrm{B}`,{size:29,fill:muted,...end}),
      values(88,349,792,237,step===1),
      rule('math-spine',948,280,948,565),
      M('a-title',1012,290,L('01   REDUCE','01   축약'),21,cyan),
      equation('a',1012,370,tex`r=1/\mathrm{RMS}(x)`,{size:47,fill:ink}),
      equation('a-def',1014,454,tex`\mathrm{RMS}(x)=\sqrt{\tfrac{1}{128}\sum_i x_i^2}`,{size:33,fill:muted}),
      rule('math-half',1012,517,1512,517),
      M('b-title',1012,556,L('02   SCALE','02   배율 적용'),21,step?green:muted),
      equation('b',1012,691,tex`\term{out}{y_{${i}}}=\term{scale}{r}\cdot\term{input}{x_{${i}}}`,
        {size:55,fill:step?green:muted,opacity:step?1:.62}),
      circle('watch',cx,586,4,{fill:green,opacity:step?1:0}),
      link('return','watch','b',{sourceSide:'bottom',targetSide:'top',targetTerm:'input',
        bend:'y',bendAt:.33,gap:10,stroke:green,strokeWidth:2.5,arrow:true,draw:step,fill:'none'}),
      circle('readback',0,0,6,{follow:'return',fill:green,opacity:step?1:0}),
      step?[
        witness(88,349,792,237,4,5),
        equation('selected',cx,676,tex`x_{105}`,{size:42,fill:green,...middle}),
        T('return-label',400,678,L('The original input','처음 읽은 입력값'),26,muted)
      ]:[]
    ];
  }

  // Each slot in the trace is a logical transfer. Retain its identity from
  // the first implementation through the optimized one and the final ledger.
  const ops=[
    ['read',L('READ  x','읽기  x'),cyan],
    ['write-z',L('WRITE  z','쓰기  z'),coral],
    ['read-z',L('READ  z','읽기  z'),cyan],
    ['read-again',L('READ  x','읽기  x'),cyan],
    ['write-y',L('WRITE  y','쓰기  y'),coral]
  ];
  function memoryBlock(id,x,y,w,h,color,opacity=1){
    // The first x read is the original surface folded into a compact band.
    // The same 128 cells unfold again when we inspect the warp.
    if(id==='read')return seq(D,i=>{
      const u=i%lanes,v=Math.floor(i/lanes),dx=w/lanes,dy=h/4;
      return tile('source-'+i,x+dx*u,y+dy*v,dx-(u%2?2:0),0,0,dy,color,
        {opacity,group:'row',delay:0,span:.78});
    });
    return seq(16,i=>chip(id+'-stripe-'+i,x+i*w/16,y,w/16-2,h,color,{
      opacity,delay:.009*i,span:.81,
      ...((id==='write-z'||id==='read-z')?{exitTo:'op1'}:{})
    }));
  }
  const transfers=[[0,1],[0,1,2],[0,1,2,3,4],[0,3,4],[0,4]];
  const traffic=phase=>transfers[phase].length*bytes;
  if(traffic(2)!==2560||traffic(3)!==1536||traffic(4)!==1024)
    throw Error('Unexpected RMS normalization traffic');
  function trace(phase,prepareReuse=false) {
    const fused=phase>=3, reuse=phase===4;
    const slots = fused?transfers[phase]:transfers[2];
    const count = transfers[phase].length;
    const positions = fused ? [189,0,0,832,1080] : [189,425,661,897,1133];
    const current = phase<3 ? [0,1,2][phase] : -1;
    const centers = fused ? [261,625,991] : [307,661,1015];
    const colors = phase<3 ? [0,1,2].map(k=>k===current?green:k<current?ink:muted):[ink,ink,green];
    const width=207;
    const kernel = (k,formula) => {
      const x=centers[k],w=fused?291:[440,207,440][k];
      return [
        chip('op'+k,x-w/2,305,w,107,fused?quiet:k===current?'#24372b':quiet,
          {stroke:fused?quiet:k===current?green:hair,strokeWidth:1.5,opacity:!fused&&k>current?.4:1}),
        equation('math'+k,x,k===1?334:357,formula,{...middle,size:34,fill:colors[k],maxWidth:w-18}),
        k===1?equation('mean',x,383,tex`\mu=\operatorname{mean}(z)`,{size:23,fill:muted,...middle}):[],
        fused?[]:M('launch'+k,x,270,'KERNEL 0'+(k+1),18,colors[k],middle)
      ];
    };
    return [
      // The outline around z expands to enclose the computation that
      // replaces its two trips. Its area has no numerical meaning.
      phase===2 ? chip('enclosure',positions[1]-115,587,positions[2]-positions[1]+230,121,'none',
        {stroke:green,strokeWidth:2}) : fused ? [
        chip('enclosure',86,292,1151,133,quiet,{stroke:green,strokeWidth:2}),
        M('launch0',86,256,L('ONE KERNEL','커널 하나'),19,green)
      ]:[],
      kernel(0,tex`z_i = x_i^2`),kernel(1,tex`r = 1 / \sqrt{\mu}`),kernel(2,tex`y_i = r \cdot \term{original}{x_i}`),
      fused ? [rule('chain-a',425,357,483,357,cyan,{arrow:true}),rule('chain-b',781,357,839,357,cyan,{arrow:true})] : [],
      reuse||prepareReuse ? [
        circle('bypass-port',189,521,4,{fill:green}),
        link('reuse','bypass-port','math2',{sourceSide:'right',targetSide:'bottom',targetTerm:'original',bend:'x',bendAt:1,gap:9,fill:'none',stroke:green,strokeWidth:3,arrow:true,draw:reuse?1:0}),
        reuse&&T('preserve',606,488,L('Keep x in registers','x를 레지스터에 유지'),24,green,middle)
      ] : [],
      rule('mem-edge',85,570,1238,570),
      M('global',86,748,L('GLOBAL MEMORY   /   ROW TRAFFIC','전역 메모리   /   한 행의 데이터 이동량'),19,muted),
      slots.map((op,index)=>{
        const [id,label,color]=ops[op];
        const active=index<count,x=positions[op],read=id.startsWith('read');
        const opacity=!active?.12:phase<2&&[0,0,1,2,2][op]!==current?.57:1;
        return [
          memoryBlock(id,x-width/2,599,width,54,color,opacity),
          op===0&&witness(x-width/2,599,width,54,2,0),
          M('label-'+id,x,684,label,20,color,{...middle,opacity:Math.max(.34,opacity)}),
          polyline('arrow-'+id,[[x,read?560:438],[x,read?438:560]],{fill:'none',stroke:color,arrow:true,strokeWidth:3,opacity,draw:active?1:0})
        ];
      }),
      phase===3&&[
        polyline('twice',[[positions[0],705],[positions[0],719],[positions[3],719],[positions[3],705]],
          {stroke:green,strokeWidth:3,fill:'none'}),
        T('same-input',(positions[0]+positions[3])/2,688,L('Same input','같은 입력'),25,green,middle)
      ],
      rule('metric-edge',1283,257,1283,740),
      M('count-key',1324,319,L('ROW MOVES','행 전송 횟수'),18,muted),
      numberText('count',1320,406,count,{group:'ledger',size:94,fill:green,weight:600}),
      M('bytes-key',1324,571,L('PER ROW','한 행 기준'),18,muted),
      numberText('bytes',1322,641,bytes*count,{group:'ledger',increment:bytes,suffix:' B',size:38,fill:ink,weight:600,maxWidth:204})
    ];
  }
  const registerTitle = L('Can we keep $x$ until $r$ is ready?','배율이 나올 때까지 $x$를 보관할 수 있을까?');
  // Each lane contributes one partial sum. Pairwise grouping here depicts
  // the dependency tree, not an instruction-by-instruction warp schedule.
  function reduceTree(x,y,width) {
    const px=(i,level)=>x+width*(i+.5)*2**level/lanes-2;
    const py=level=>y+level*35;
    return [
      seq(6,level=>seq(lanes/2**level,i=>{
        const X=px(i,level),Y=py(level);
        const picked=i===Math.floor(lane/2**level);
        return [
          level===5?[]:rule('edge-'+level+'-'+i,X,Y,px(Math.floor(i/2),level+1),py(level+1),picked?green:'#498b83',
            {strokeWidth:picked?3:1.6,group:'reduce'+level}),
          circle('sum-'+level+'-'+i,X,Y,level===5||picked&&level===0?7:4.3,{fill:picked?green:cyan,group:'reduce'+level})
        ];
      })),
      equation('r-value',px(0,5),y+238,tex`1/\sqrt{\textstyle\sum_i x_i^2/128}=\term{scale}{r}`,{size:33,fill:green,...middle})
    ];
  }
  function register(use,land=false) {
    const x=88,y=348,w=790,h=270;
    const picked=i=>tex`x_{${lane+lanes*i}}`;
    return [
      M('row-label',x,261,use?L('REDUCE 32 PARTIAL SUMS','부분합 32개를 하나로'):L('ONE WARP   /   32 LANES','1 WARP   /   32 LANES'),20,cyan),
      values(x,y,w,h,use?'used':true),
      !use&&witness(x,y,w,h,4,5),
      use?reduceTree(x,y+15,w):[],
      [0,4,lane,12,16,20,24,28,31].map(i=>use&&i===lane?
        equation('partial-label',x+(i+.5)*w/lanes-2,y-33,tex`\term{partial}{s_{${lane}}}`,
          {size:32,fill:green,...middle,termFrom:{partial:{math:'sum-9',term:'partial'}}}):
        M('lane-'+i,x+(i+.5)*w/lanes-2,y-36,String(i),20,i===lane?green:muted,middle)),
      M('lane-title',1012,261,L('LANE 09   /   REGISTERS','LANE 09   /   레지스터'),19,green),
      seq(4,i=>{
        const yc=y+(i+.5)*h/4-2.5,center=x+(lane+.5)*w/32-2;
        return [
          use?[]:polyline('pointer-'+i,[[center+12,yc],[997,yc]],{stroke:green,strokeWidth:1.8,arrow:true,draw:land?0:1}),
          use?[]:circle('packet-'+i,center+12,yc,6,{follow:'pointer-'+i,fill:green,opacity:land?1:0}),
          chip('register-'+i,1012,yc-25,124,50,'#253d30',{stroke:green,strokeWidth:1.4,delay:i*.08,exitTo:'math2'}),
          equation('value-'+i,1074,yc,picked(i),{size:30,fill:green,...middle,delay:i*.08,exitTo:'math2'}),
          use?[
            equation('coefficient-'+i,999,yc,tex`\term{factor}{r}\,\times`,{size:33,fill:green,...end}),
            link('fan-'+i,'r-value','coefficient-'+i,{sourceTerm:'scale',targetTerm:'factor',
              sourceSide:'right',targetSide:'left',bend:'x',bendAt:.82,
              stroke:green,strokeWidth:2,arrow:true,fill:'none',gap:9})
          ]:[],
          rule('use-'+i,1145,yc,1211,yc,use?green:cyan,{arrow:true}),
          equation((use?'scaled-':'square-')+i,1240,yc,
            use?tex`y_{${lane+lanes*i}}`:tex`${picked(i)}^2`,
            {size:34,fill:use?green:cyan})
        ];
      }),
      rule('lane-rule',88,653,1510,653),
      T('which-op',88,714,use?L('The same scale reaches all four inputs.','원래 입력 네 개에 같은 배율을 곱합니다.'):
        L('Each lane contributes one partial sum.','각 lane에서 제곱합 하나를 구합니다.'),30,ink,{maxWidth:739}),
      equation(use?'finish-9':'sum-9',1496,714,
        use?tex`y_{${sample}} = r\cdot x_{${sample}}`:tex`\term{partial}{s_{${lane}}}=${seq(4,i=>picked(i)+'^2').join('+')}`,
        {size:36,fill:use?green:cyan,...end}),
    ];
  }
  const finalTitle=L('What does register reuse save?', '레지스터 재사용으로 얼마나 줄었을까?');
  function totals(combined){
    const rows=[
      [L('Separate','커널 세 개'),transfers[2]],
      [L('Fused','커널 하나'),transfers[3]],
      [L('Fused + reuse','커널 하나 + 재사용'),transfers[4]]
    ];
    const base=rows[combined?0:1][1], kept=rows[2][1];
    const removed=base.filter(id=>!kept.includes(id)),n=removed.length;
    // Compare the same transfers in both implementations. The eliminated
    // entries are contiguous here, between the input read and output write.
    const start=base.indexOf(removed[0]),y=combined?354:473;
    if(!removed.every((id,k)=>base[start+k]===id))throw Error('Noncontiguous removed transfers');
    return [
      M('sum-caption',87,266,L('ROW TRANSFERS   /   512 B EACH','행 전송량   /   한 번에 512 B'),19,muted),
      [[cyan,L('Read','읽기')],[coral,L('Write','쓰기')]].map(([color,label],i)=>[
        chip('key-'+i,864+122*i,256,18,18,color),T('leg-'+i,894+122*i,266,label,21,ink)
      ]),
      rows.map(([label,ids],row)=>{
        const y=354+119*row;
        return [
          T('sum-label'+row,86,y,label,26,row===2?green:ink,{weight:600,maxWidth:241}),
          ids.map((id,k)=>memoryBlock((row===2?'':'past'+row+'-')+ops[id][0],340+k*122,y-26,114,52,ops[id][2],row===2?1:.76)),
          M('count-'+row,356+122*ids.length,y,(bytes*ids.length).toLocaleString('en-US')+' B',23,row===2?green:ink),
          rule('sum-rule'+row,86,y+61,1080,y+61)
        ];
      }),
      chip(combined?'removed-all':'removed-read',340+122*start-4,y-34,122*n,68,'none',{stroke:green,strokeWidth:3}),
      M('comparison',1135,266,combined?L('BOTH CHANGES','두 개선을 합치면'):L('REUSE ALONE','재사용 효과만 보면'),19,muted),
      equation('difference',1325,367,tex`\term{start}{${base.length}}-\term{end}{${kept.length}}=\term{saved}{${n}}`,
        {size:46,fill:ink,...middle}),
      equation(combined?'fraction':'per-move',1325,445,
        combined?tex`${n}\,/\,${base.length}`:tex`${n}\times ${bytes}\,\mathrm{B}`,{size:34,fill:muted,...middle}),
      combined?T('saving',1325,531,'−'+Math.round(100*n/base.length)+'%',78,green,{weight:650,tracking:-4,maxWidth:342,...middle}):
        T('avoided',1325,531,'−'+(n*bytes)+' B',71,green,{weight:650,tracking:-3,maxWidth:344,...middle}),
      T('saving-caption',1325,612,combined?L('vs. three kernels','커널 세 개 대비'):L('vs. fusion alone','커널만 합쳤을 때 대비'),25,muted,middle),
      T('cut',86,730,combined?
        L('Five transfers become two. That saves three rows of traffic.','다섯 번에서 두 번으로 줄었습니다. 세 행 분량을 아꼈습니다.'):
        L('Register reuse removes the second read of $x$.','원래 입력을 레지스터에 남겨 두면 $x$를 다시 읽지 않습니다.'),
        38,ink,{weight:600,tracking:-.8,maxWidth:1430})
    ];
  }
  const step=(nodes,caption,duration=1050)=>({nodes,caption,duration,captionAt:.73});
  const arrive=register(false,true).flat(Infinity).filter(n=>n&&/^(focus|row-label|source-|lane-|pointer-|packet-)/.test(n.id));
  const load=seq(4,i=>[
    {target:'pointer-'+i,channel:'draw',label:'x'+(9+i*32),from:70*i,to:490+70*i},
    {target:'packet-'+i,from:360+70*i,to:530+70*i},
    {target:['register-'+i,'value-'+i],from:365+70*i,to:600+70*i},
    {target:['use-'+i,'square-'+i],from:620+70*i,to:920+70*i}
  ]).flat();
  const ledger=(from,to)=>({target:'$ledger',label:'Rows × 512 B',from,to});
  const ledgerCheck=(at,n)=>[{target:'count',at,equals:n},{target:'bytes',at,equals:512*n}];
  const totalsCheck=k=>ledgerCheck(1,transfers[k].length);
  const accumulate=(phase,caption,duration)=>({...step(trace(phase),caption,duration),captionAt:.81,
    expect:totalsCheck(phase),
    timeline:{tracks:[
      {target:'math'+phase,from:0,to:400,label:'Activate the next operation'},
      {target:phase===1?'arrow-read-z':'arrow-read-again',from:70,to:530,label:'Read input'},
      ...(phase===2?[{target:'arrow-write-y',from:650,to:1130,label:'Write output'}]:[]),
      ...(phase===2?[{target:'enclosure',from:1080,to:1460,label:'Which transfers belong to z?'}]:[]),
      ledger(phase===2?400:440,duration-160)]}});

  return {
    title:heroTitle, inlineMath:true, appearance,lang:'en',languages:['en','ko'],theme,
    scenes:[
      {id:'two-reads',title:heroTitle,bare:true,steps:[{nodes:hero()}]},
      {id:'normalization',eyebrow:'02    /    RMS NORMALIZATION',title:factor,
        subtitle:L('Start with a nonzero row of 128 FP32 values. We omit the learned gain and epsilon.','FP32 값 128개 중 적어도 하나는 0이 아닙니다. 학습된 gain과 epsilon은 생략합니다.'),
        steps:[
          {...step(math(0),L('Every entry contributes to one shared scale factor.','128개 값이 모두 같은 배율을 결정합니다.'),1750),
            timeline:{tracks:[{target:['@eyebrow','@title','@subtitle','row-label'],from:220,to:1110}]}},
          {...step(math(1),L('To write $y_{105}$, we need the scale and the original $x_{105}$.',
            '$y_{105}$를 쓰려면 배율과 처음 읽은 $x_{105}$가 모두 필요합니다.'),1940),captionAt:.81,
            timeline:{tracks:[
              {target:['$row','focus','watch','selected'],from:0,to:550,label:'Pick element 105'},
              {target:['b','b-title'],from:350,to:1290,label:'Follow the input term'},
              {target:'return',channel:'draw',from:390,to:1420,label:'Use the same input again'},
              {target:['readback','return-label'],from:530,to:960,label:'Read the selected cell'}]},
            expect:[{target:'b',contains:tex`\term{input}{x_{105}}`},{target:'selected',contains:'105'},
              {target:'return',anchor:'end',distanceTo:'readback',equals:0,at:[.5,.65,.78]}]}
        ]},
      {id:'separate',eyebrow:'03    /    GLOBAL MEMORY',title:L('Global memory traffic with three kernels','전역 메모리 전송량  /  커널 세 개'),
        subtitle:L('Count only reads and writes of full rows. We leave out the scalar r.','행 전체의 읽기와 쓰기만 셉니다. 스칼라 r은 제외합니다.'),
        steps:[
          {...step(trace(0),L('Read x. Write its squares to a temporary row z.','x를 읽고 각 원소의 제곱을 임시 행 z에 씁니다.'),2070),captionAt:.85,
            expect:totalsCheck(0),timeline:{tracks:[
              {target:['@title','@eyebrow','@subtitle'],from:0,to:900},
              {target:['$row','focus'],from:60,to:850,label:'Fold the row into one read'},
              {target:['op0','math0','launch0','label-read','mem-edge'],from:410,to:880},
              {target:'arrow-read',from:840,to:1170},{target:'arrow-write-z',from:1170,to:1510},
              {target:['label-write-z',...seq(16,i=>'write-z-stripe-'+i)],from:1350,to:1650},
              ledger(1510,1810)
            ]}},
          accumulate(1,L('Read z to find the reciprocal root mean square of x.','z를 다시 읽어 x의 RMS 역수를 구합니다.'),1060),
          accumulate(2,L('If the squares stay inside one kernel, how many row transfers remain?','제곱한 값 z를 커널 안에 두면 행 전송은 몇 번 남을까요?'),1510)
        ]},
      {id:'fused',eyebrow:'04    /    FUSION',title:L('Global memory traffic after fusion','전역 메모리 전송량  /  커널을 합치면'),
        subtitle:L('Keep the squares inside the kernel. The temporary row no longer crosses global memory.','제곱한 값을 커널 안에서 처리하면 임시 행을 전역 메모리에 썼다 읽을 필요가 없습니다.'),
        steps:[{...step(trace(3),L('This implementation reloads x after the reduction. Each extra row read costs 512 B.','이 구현은 배율을 구한 뒤 x를 다시 읽습니다. 한 번 더 읽는 데 512 B가 듭니다.'),2300),
          captionAt:.85,expect:[...ledgerCheck(.45,5),...ledgerCheck(.65,4),...totalsCheck(3),
            {target:'arrow-read-again',visible:true},{target:'@caption',after:'same-input'}],
          timeline:{cues:{fold:180,local:1240,account:1750},tracks:[
            {target:['op0','op1','op2','math0','math1','math2','mean'],from:'fold',to:'local'},
            {target:'enclosure',from:0,to:'local',label:'Bring the temporary row inside'},
            {target:['chain-a','chain-b'],from:'local-330',to:'local+90'},
            {target:['twice','same-input'],from:'account-180',to:1990,label:'Find both reads of x'},
            {target:'@title',from:'fold',to:'local'},
            {target:'@subtitle',from:410,to:'account'},
            ledger('local','account')
          ]}}]},
      {id:'registers',eyebrow:'05    /    REGISTER REUSE',title:L('Register reuse','레지스터 재사용'),
        subtitle:L('One warp per row. Lane $j$ holds $x_j$, $x_{j+32}$, $x_{j+64}$ and $x_{j+96}$.','한 행을 warp 하나가 맡습니다. Lane $j$는 $x_j$, $x_{j+32}$, $x_{j+64}$, $x_{j+96}$를 보관합니다.'),
        steps:[
          {title:registerTitle,...step(register(0),L('The squares form one sum. Which four values must still be available when $r$ arrives?','제곱합을 구했습니다. $r$이 나올 때까지 어떤 값 네 개를 보관해야 할까요?'),2800),captionAt:.91,
            beats:[{at:.5,nodes:arrive,timeline:{tracks:[
              {target:['$row','focus'],from:130,to:1220,label:'Unfold the first read, keeping element 105'},
              {target:['twice','same-input'],to:340},
              {target:['row-label','lane-title'],from:830,to:1350}
            ]}}],timeline:{cues:{load:0,square:620},tracks:[...load,
              {target:['sum-9','which-op'],from:1090,to:1390,label:'One lane sum'}]},
            expect:[{target:'value-0',contains:'x_{9}'},{target:'value-3',contains:'x_{105}'},{target:'sum-9',contains:'x_{73}^2'},
              {target:'focus',at:.5,equals:[320.53125,581.75]},
              {target:'pointer-3',anchor:'end',distanceTo:'packet-3',equals:0,at:[.60,.65,.69]}]},
          {title:registerTitle,...step(register(1),L('Each lane can now finish without rereading the row from global memory.','모든 lane이 전역 메모리에서 입력을 다시 읽지 않고 계산을 마칠 수 있습니다.'),3580),captionAt:.91,
            timeline:{cues:{sum:1650,scale:2090,read:3090},tracks:[
              {target:'lane-9',to:260},
              {target:['focus',...seq(4,i=>'pointer-'+i)],to:475,label:'Clear the old load paths'},
              {target:'partial-label',channel:'terms',terms:'partial',from:65,to:700,via:[308,628],label:'Carry lane 9 into the tree'},
              {target:['$row','row-label'],from:0,to:580,label:'Keep the originals in registers'},
              ...seq(6,i=>({target:'$reduce'+i,from:555+i*164,to:805+i*164,label:'Reduction level '+i})),
              {target:'r-value',from:'sum',to:'scale',label:'Shared reciprocal RMS'},
              {target:'sum-9',from:0,to:530,label:'Carry the partial sum'},
              {target:seq(4,i=>'square-'+i),from:670,to:1190,label:'Release squares'},
              {target:seq(4,i=>'fan-'+i),from:'scale',to:2480,stagger:34,label:'Distribute r'},
              {target:seq(4,i=>'coefficient-'+i),from:2400,to:2730,stagger:34,label:'Use the same scale'},
              {target:seq(4,i=>'scaled-'+i),from:2730,to:'read',stagger:35,label:'Write outputs'},
              {target:['which-op','finish-9'],from:2990,to:'read+145',label:'Explain reuse'}
            ]},expect:[{target:'partial-label',at:.25,term:'partial',equals:[320.53,315],tolerance:2},
              {target:'partial-label',contains:'s_{9}'},{target:'sum-5-0',at:.25,visible:false},
              {target:'r-value',after:'sum-5-0'},{target:'finish-9',contains:'y_{105}',after:'scaled-3'},
              {target:'value-3',at:.6,contains:'105'},{target:'r-value',at:.6,contains:'scale'},
              {target:'scaled-3',at:.6,visible:false},{target:'scaled-3',contains:'y_{105}',after:'r-value'},
              {target:'@caption',after:'scaled-3'}]},
          {...step(trace(4),L('One input read and one output write. No temporary row or second input read.','입력 한 번, 출력 한 번. 임시 행도, 입력을 다시 읽는 과정도 사라졌습니다.'),2650),
            captionAt:.88,title:L('One read. One write.','읽기 한 번, 쓰기 한 번.'),subtitle:L('The original inputs live in registers across the reduction.','배율을 구하는 동안 입력은 레지스터에 남아 있습니다.'),
            // Restore the previous three-transfer baseline, then route the
            // held input to the multiplier before retiring the second read.
            beats:[{at:.42,nodes:trace(3,true),title:registerTitle,timeline:{tracks:[
              {target:['$row','enclosure','op0','op1','op2','math0','math1','mean'],from:130,to:925},
              {target:seq(4,i=>['register-'+i,'value-'+i]).flat(),from:0,to:670,label:'Gather the four inputs'},
              {target:'math2',from:640,to:1030},{target:'focus',from:790,to:1070},
              {target:['twice','same-input'],from:635,to:1060}
            ]}}],
            timeline:{tracks:[
              {target:'reuse',channel:'draw',from:60,to:805,label:'Route the original x to the multiplier'},
              {target:['twice','same-input'],to:385},
              {target:['arrow-read-again','label-read-again',...seq(16,i=>'read-again-stripe-'+i)],from:490,to:920},
              {target:'preserve',from:820,to:1120},ledger(935,1235),
              {target:'@title',from:770,to:1490}
            ]},expect:[...ledgerCheck(.42,3),...ledgerCheck(.74,3),...totalsCheck(4),
              {target:'preserve',afterDraw:'reuse'},{target:'@caption',after:'preserve'}]}
        ]},
      {id:'ledger',eyebrow:'06    /    THE LEDGER', title:finalTitle,
        subtitle:L('Logical global-memory traffic for one row of 128 FP32 values.','FP32 값 128개로 이루어진 한 행의 논리적 전역 메모리 이동량입니다.'),
        steps:[{...step(totals(false),L('Only one row separates the two fused versions. That extra read is 512 bytes.',
          '커널을 합친 두 구현은 한 행만큼 차이 납니다. 다시 읽는 데 512바이트가 듭니다.'),2580),captionAt:.88,
          timeline:{cues:{rows:820,compare:1200,saved:1620},tracks:[
            {target:['@title','@eyebrow','@subtitle'],from:0,to:'rows'},
            {target:['$row',...seq(16,i=>'write-y-stripe-'+i)],to:'rows',label:'Place the two surviving transfers'},
            {target:['sum-caption','sum-label0','sum-label1','sum-label2'],from:580,to:'rows+200'},
            {target:['count-0','count-1','count-2'],from:'rows',to:1140},
            {target:['removed-read','comparison'],from:'compare-170',to:'compare+180',label:'Isolate the second read'},
            {target:'difference',from:'compare+130',to:'saved+15'},
            {target:'per-move',from:'saved',to:'saved+300',label:'Convert one row to bytes'},
            {target:['avoided','saving-caption','cut'],from:'saved+310',to:'saved+650'}
          ]},expect:[{target:'count-1',equals:'1,536 B'},{target:'count-2',equals:'1,024 B'},
            {target:'count-2',visible:false,at:.36},{target:'difference',after:'count-2'},
            {target:'per-move',after:'difference',contains:'512'},{target:'avoided',contains:'512 B',after:'per-move'},{target:'@caption',after:'avoided'}]},
          {...step(totals(true),L('These are logical bytes. Cache hits, register spills and occupancy all affect actual runtime.',
            '논리적 전송량을 센 결과입니다. 실제 시간에는 캐시 적중, 레지스터 스필, 점유율도 영향을 줍니다.'),2450),captionAt:.88,
            title:L('What do fusion and register reuse save together?', '커널 융합과 재사용을 합치면 얼마나 줄었을까?'),
            timeline:{tracks:[
              {target:['avoided','per-move','removed-read'],from:0,to:390,label:'Release the previous result'},
              {target:'removed-all',from:395,to:770,label:'Locate the three avoided transfers'},
              {target:['@title','comparison','saving-caption'],from:120,to:1050,label:'Change the baseline'},
              {target:'difference',from:710,to:1320,label:'Compare five transfers with two'},
              {target:'fraction',from:1320,to:1680,label:'Divide by the original count'},
              {target:['saving','cut'],from:1680,to:2050,label:'Three out of five'}]},
            expect:[{target:'count-0',equals:'2,560 B'},{target:'count-2',equals:'1,024 B'},
              {target:'fraction',after:'difference'},{target:'saving',at:.65,visible:false},{target:'saving',contains:'60%',after:'fraction'},
              {target:'@caption',after:'saving'}]}
        ]}
    ]
  };
}
