// FlashAttention. Compare the memory transfers and follow one query.
// Numerical sources: Dao et al. (2022), arXiv:2205.14135, Algorithm 0 and Figure 2.
// Tile order and unnormalized accumulator: Dao (2023), arXiv:2307.08691, Algorithm 1.
// The 4096-token forward byte count and four-key softmax example are independent of Figure 2.
import assert from 'node:assert/strict';

const copy=(en,ko)=>({en,ko});
// Additional paints for diagrams, ordered light then dark.
const appearance={
  '#b5a2ff':'violet',
  '#121f32':'surface',
  '#455672':'line',
  '#465570':'line',
  '#465571':'line',
  '#102b33':['#def1ee','#102b33'],
  '#123336':['#e6f4f1','#193432'],
  '#252645':['#f0ecfe','#292743'],
  '#252743':['#f0ecfe','#292743'],
  '#514a7d':['#d3c5ff','#514a7d'],
  '#1d3046':['#e1eaf3','#253747'],
  '#246156':['#c5e7df','#246156'],
  '#1c4b49':['#cde8e3','#1c4b49'],
  '#473629':['#f7e6da','#473629'],
  '#778dab':'muted',
  '#4a486a':['#c8c4dc','#59557a'],
  '#47b59d':['#16806b','#47b59d'],
  '#9a8be1':['#7865bb','#9a8be1']
};
export default function flashAttention({rect, text, numberText, path, line, circle, math, tex, view3d, box3d, rod3d, project3d, bridge, expr:E}) {
  const bg='#0c1524', ink='#f5f6ed', muted='#a8b7c9', rule='#324258', panel='#142338';
  const mint='#62efc1', lilac='#b5a2ff', gold='#ffc079', blue='#78b8ef';
  const theme={bg,ink,muted,line:rule,surface:panel,accent:mint,accent2:gold,
    font:'Arial, "Pretendard", "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", "WenQuanYi Zen Hei", sans-serif'};
  const many=(n,f)=>Array.from({length:n},(_,i)=>f(i));
  const mid={align:'middle'},end={align:'end'},bold={weight:700};
  const T=(id,x,y,value,size=28,fill=ink,opts={})=>text(id,x,y,value,{size,fill,...opts});
  const C=(id,x,y,value,size,fill,opts)=>T(id,x,y,value,size,fill,{...mid,...opts});
  const M=(id,x,y,value,size=21,fill=muted,opts)=>T(id,x,y,value,size,fill,{font:'mono',...opts});
  const R=(id,x,y,w,h,fill,opts)=>rect(id,x,y,w,h,{fill,rx:3,...opts});
  const L=(id,x,y,u,v,stroke=rule,strokeWidth=2,opts)=>line(id,x,y,u,v,{stroke,strokeWidth,...opts});
  const step=(nodes,caption='',duration=1050,other={})=>({nodes,caption,duration,...other});
  // Keep some of the new diagram visible at the middle of a chapter cut.
  const introduce=nodes=>nodes.flat(Infinity).filter(Boolean).map(n=>({
    delay:n.type==='view3d'||n.id==='normalizer'?0:.19,span:.48,...n
  }));
  const eq=(id,x,y,value,size=32,fill=ink,opts={})=>math(id,x,y,value,{size,fill,...opts});
  const num=n=>n.toLocaleString('en-US',{maximumFractionDigits:2});
  const N=4096,d=128,b=2,mb=(m,n)=>m*n*b/2**20,full=mb(N,N),out=mb(N,d);
  assert.equal(full,32);assert.equal(out,1);
  const count=n=>num(n*full)+' MiB';
  const head=copy('Why is FlashAttention fast?','FlashAttention은 왜 빠를까?');

  // Each drawn quadrilateral stands for one eighth of each matrix dimension.
  // The exact same contours appear in the cover, plan view, and route diagram.
  const palettes=[
    ['#20454d','#235d60','#26716c','#308779','#399d88','#49bea0'],
    ['#303457','#414374','#52518b','#655fa2','#8177c3','#9a8be1']
  ];
  function plane(key,k,project,options={}){
    return many(64,i=>{
      const u=i%8,v=Math.floor(i/8),pick=(u===3||u===4)&&(v===4||v===5);
      const p=(a,c)=>project(u+a,v+c).map(x=>+x.toFixed(2)).join(' ');
      const t=.935;
      const shape='M '+p(0,0)+' L '+p(t,0)+' L '+p(t,t)+' L '+p(0,t)+' Z';
      const shade=(i*i*7+u*17+v*13+u*v*3)%17;
      const fill=pick?[mint,lilac][k]:palettes[k][Math.floor(shade*6/17)];
      return path(key+i,shape,{fill,stroke:'none',...options});
    });
  }
  const flat=(key,k,cx,cy,w,options)=>plane(key,k,(a,c)=>[cx+(a-4)*w/8,cy+(c-4)*w/8],options);
  const S='s-cell-',P='p-cell-';
  const iso=(a,c,l)=>[1082+54*a-35*c,110+12*a+22*c+310*l];
  function cover(){
    return [
      M('opener',85,94,'GPU SYSTEMS     /     ATTENTION',21,mint,{tracking:2}),
      T('brand',80,293,'FlashAttention',99,ink,{weight:750,tracking:-4,maxWidth:707}),
      T('why',80,421,copy('Why is it fast?','왜 빠를까?'),104,mint,{weight:700,tracking:-5}),
      T('opening',87,601,copy('How to keep every token pair\nand cut memory traffic','모든 토큰 쌍을 계산하면서도\n메모리 왕복을 줄이는 방법'),35,muted,{lineHeight:55}),
      plane(P,1,(a,c)=>iso(a,c,1)),
      [[3,4],[5,4],[3,6],[5,6]].map(([a,c],i)=>L('drop'+i,...iso(a,c,0),...iso(a,c,1),i%2?lilac:mint,1.8,{dash:'4 7',opacity:.84})),
      plane(S,0,(a,c)=>iso(a,c,0)),
      L('top-stem',1108,76,1108,104,mint),T('top-label',1090,61,copy('Scores  S','점수 행렬  S'),25,mint,{...end,...bold}),
      L('bottom-stem',1244,655,1244,728,lilac),T('bottom-label',1260,732,copy('Probabilities  P','확률 행렬  P'),25,lilac,bold),
      L('base-rule',86,789,1514,789),
      eq('hero-left',87,834,tex`O = \operatorname{softmax}\!\left(\frac{QK^\top}{\sqrt{d}}\right)V`,27),
      T('hero-right',1513,833,copy('Dense attention, forward pass','밀집 어텐션의 순전파'),23,muted,end)
    ];
  }
  function shapes(){
    const cols=[308,852,1358],y=492,w=350;
    return [
      flat(S,0,cols[0],y,w),flat(P,1,cols[1],y,w),
      many(8,i=>R('output-'+i,cols[2]-w*d/N/2,y-w/2+w/8*i,w*d/N,w/8-2,gold)),
      cols.map((x,i)=>[
        eq('shape-eq'+i,x,261,[tex`S=\frac{QK^\top}{\sqrt{d}}`,tex`P=\operatorname{softmax}(S)`,'O=PV'][i],33,[mint,lilac,gold][i],mid),
        C('shape-dim'+i,x,715,[num(N)+' × '+num(N),num(N)+' × '+num(N),num(N)+' × '+d][i],25,muted),
        C('shape-bytes'+i,x,763,[count(1),count(1),out+' MiB'][i],33,[mint,lilac,gold][i],bold)
      ]),
      L('norm-arrow',511,490,646,490,muted,3,{arrow:true}),
      C('norm-label',576,448,copy('Row softmax','행별 정규화'),22,muted),
      L('mix-arrow',1054,490,1319,490,muted,3,{arrow:true}),
      C('mix-label',1186,448,copy('Weighted sum of V','V의 가중합'),24,muted)
    ];
  }
  const matrScene={
    id:'shape',eyebrow:'02    /    ATTENTION',title:copy('One intermediate matrix is '+full/out+'× the size of the output','중간 행렬 하나가 출력보다 '+full/out+'배 큽니다'),
    subtitle:copy('One head processes '+num(N)+' tokens. Each query Q, key K and value V has $d='+d+'$ components.','한 헤드에서 토큰 '+num(N)+'개를 처리합니다. Q는 쿼리, K는 키, V는 값이며 각 벡터의 차원 d는 '+d+'입니다.'),
    steps:[step(shapes(),copy('Each FP16 entry takes two bytes. S and P have '+num(N*N)+' entries each.','FP16은 원소당 2바이트입니다. 점수 S와 확률 P에는 각각 '+num(N*N)+'개 원소가 들어갑니다.'),2520,{
      captionAt:.85,
      beats:[{at:.4,title:copy('How much space do S and P need?','중간 행렬의 크기는 얼마일까요?'),
        subtitle:'',nodes:[flat(S,0,575,398,325),flat(P,1,1125,580,325)]}],
      timeline:{tracks:[
        {target:many(3,i=>'shape-dim'+i),from:280,to:670,label:'Read the matrix dimensions'},
        {target:many(3,i=>'shape-bytes'+i),from:625,to:945,label:'Count two bytes per entry'},
        {target:'@title',from:845,to:1480,label:'Compare with the output'}
      ]},expect:[{target:'shape-bytes0',equals:'32 MiB'},{target:'shape-bytes2',equals:'1 MiB'},
        {target:'@title',after:'shape-bytes2'}]
    })]
  };

  // The entire matrix icons trace aggregate transfers, not SRAM capacity.
  // A stop in the lower lane is one HBM write. Returning upward is a read.
  const xs=[314,539,764,989,1214], upper=397, lower=652;
  const operations=[copy('Scores','점수 계산'),copy('Softmax','소프트맥스'),copy('Weighted sum','값의 가중합')];
  const rim=points=>path('tile-rim','M '+points.map(p=>p.join(' ')).join(' L ')+' Z',
    {fill:'none',stroke:gold,strokeWidth:3});
  function route(progress,fused=false){
    const y=i=>fused||i%2===0?upper:lower;
    const cell=(id,k,i,size=108,opacity=1)=>flat(id,k,xs[i],y(i),size,{opacity});
    const total=fused?0:progress;
    const arrow=i=>{
      const x=xs[i],Y=y(i),u=xs[i+1],v=y(i+1),dx=u-x,dy=v-Y;
      const len=Math.hypot(dx,dy),s=fused?65:86;
      const col=i<2?mint:lilac,active=i<progress;
      return [
        L('path'+i,x+dx*s/len,Y+dy*s/len,u-dx*s/len,v-dy*s/len,active?col:'#465570',active?4:2.5,{arrow:true}),
        !fused&&C('rw'+i,[387,691,837,1141][i],653,i%2?copy('Read','읽기'):copy('Write','쓰기'),23,active?col:muted,{weight:600})
      ];
    };
    return [
      R('memground',84,566,1432,209,'#121f32',{rx:10}),
      L('memline',85,566,1514,566,'#455672'),
      T('chip',88,280,copy('On chip','칩 내부'),24,ink,bold),
      T('memname',108,625,'HBM',31,ink,bold),T('memlong',108,672,copy('GPU memory','GPU 메모리'),22,muted),
      L('mem-v',1291,594,1291,747,rule),
      C('io-head',1400,626,copy('S + P traffic','S · P 이동량'),22,muted),
      C('io',1400,687,count(total),35,fused?mint:gold,{weight:700,maxWidth:196}),
      fused&&R('kernel',200,244,1135,238,'#102b33',{rx:14,stroke:'#326d69',strokeWidth:2}),
      operations.map((name,i)=>{
        const x=xs[i*2];
        return [
          !fused&&R('kernel'+i,x-126,244,252,234,panel,{rx:12,stroke:rule}),
          C('op'+i,x,285,fused?[copy('Score tile','점수 타일'),copy('Exp. weights','지수 가중치'),copy('Accumulate','가중합 누적')][i]:name,27,ink,bold),
          eq('op-symbol'+i,x,397,(fused?[tex`QK^\top`,tex`\exp`,tex`\sum`]:[tex`QK^\top`,tex`\operatorname{softmax}`,tex`\times V`])[i],27,muted,{...mid,opacity:!fused&&progress===2*i?0:.86})
        ];
      }),
      many(4,arrow),
      !fused&&progress>=2&&cell('shadow-s-',0,1,108,.56),
      !fused&&progress>=4&&cell('shadow-p-',1,3,108,.56),
      !fused&&C('s-store',xs[1],742,copy('Scores S','점수 S'),24,progress>=1?mint:muted,bold),
      !fused&&C('p-store',xs[3],742,copy('Probs P','확률 P'),24,progress>=3?lilac:muted,bold),
      !fused&&progress<=2&&cell(S,0,progress),
      !fused&&progress>=3&&cell(P,1,progress),
      fused&&[cell('tile-s-',0,1,86,1),cell('tile-p-',1,3,86,1),
        rim([[-49,-49],[49,-49],[49,49],[-49,49]].map(([u,v])=>[xs[1]+u,upper+v])),
        C('fused-label',765,527,copy('One GPU kernel','하나의 GPU 커널'),24,mint,bold),
        C('no-copy',760,644,copy('Neither full matrix goes to HBM.','전체 S와 P를 HBM에 저장하지 않습니다.'),33,ink,bold),
        C('still-copy',760,704,copy('We still read Q, K, V and write O.','입력 Q, K, V를 읽고 출력 O를 쓰는 작업은 남습니다.'),24,muted)]
    ];
  }
  // Book a matrix only when it reaches the next memory boundary.
  const leg=(prefix,ms)=>({tracks:[
    {target:many(64,i=>prefix+i),to:ms*.84,label:'Move one matrix'},
    {target:'io',from:ms*.70,to:ms,label:'Count the arriving transfer'}
  ]});
  const baseline={
    id:'roundtrips',eyebrow:'03    /    GLOBAL MEMORY',title:copy('Separate kernels send S and P to memory and back','커널을 나누면 S와 P가 한 번씩 왕복합니다'),
    subtitle:copy('Three kernels exchange data through high-bandwidth memory (HBM), which is slower than on-chip memory.','이 구현에서는 세 커널이 GPU 메모리(HBM)를 거쳐 중간값을 주고받습니다. HBM은 칩 내부 메모리보다 대역폭이 낮습니다.'),
    steps:[
      step(route(0),copy('Each square represents a full matrix. The hardware processes it in smaller pieces.','정사각형은 합산할 데이터 전체를 나타냅니다. 실제로는 작은 조각씩 처리합니다.'),1120),
      step(route(2),copy('The first kernel writes S to HBM. The next reads it back. That costs '+count(2)+'.','점수 행렬 S를 HBM에 쓰고, 다음 커널에서 다시 읽습니다. 합계는 '+count(2)+'입니다.'),1950,
        {captionAt:.83,beats:[{at:.48,nodes:route(1),timeline:leg(S,936)}],timeline:leg(S,1014),
          expect:[{target:'io',at:.48,equals:'32 MiB'},{target:'io',equals:'64 MiB'}]}),
      step(route(4),copy('Writing and reading P brings us to '+count(4)+'. We count only the logical transfers of S and P.','P도 쓰고 읽으면 총 '+count(4)+'입니다. S와 P의 논리적 전송량만 합산한 값입니다.'),2250,
        {captionAt:.85,beats:[{at:.2,nodes:[route(2).flat(Infinity).filter(n=>n&&!n.id.startsWith(S)),flat(P,1,xs[2],upper,108)]},
          {at:.60,nodes:route(3),timeline:leg(P,900)}],timeline:leg(P,900),
          expect:[{target:'io',at:.6,equals:'96 MiB'},{target:'io',equals:'128 MiB'}]})
    ]
  };
  // The routes change, but a full matrix stored in HBM is never a tile in
  // registers. Retire the copies before introducing fresh on-chip instances.
  const cells=prefix=>many(64,i=>prefix+i);
  const closeTrips=land=>[
    {target:[...cells('shadow-s-'),...cells('shadow-p-'),...cells(P),
      's-store','p-store',...many(4,i=>'rw'+i)],to:land*.42,label:'Release the full matrices'},
    {target:many(4,i=>'path'+i),from:land*.08,to:land,label:'Keep both routes above HBM'},
    {target:[...cells('tile-s-'),...cells('tile-p-')],from:land*.52,to:land,label:'Compute fresh tiles on chip'}
  ];
  const fusion={
    id:'fusion',eyebrow:'04    /    FLASHATTENTION',title:copy('Use each tile where you compute it','타일을 만든 자리에서 바로 사용합니다'),
    subtitle:copy('We fuse the three operations into one kernel. Each small matrix block, or tile, fits in shared memory and registers.','타일은 행렬의 작은 조각입니다. 공유 메모리와 레지스터에 들어가는 크기로 나누고 세 계산을 한 커널에 합칩니다.'),
    steps:[step(route(4,true),copy('Softmax needs the whole row. How can we get the same answer with one tile at a time?','그런데 소프트맥스는 한 행 전체가 필요합니다. 타일만 보고 어떻게 정확한 값을 구할까요?'),2420,{
      captionAt:.86,timeline:{cues:{inside:1220,zero:1740},tracks:[
        {target:'kernel',from:170,to:1050,label:'Combine the operations'},
        ...closeTrips(1220),
        {target:'fused-label',from:795,to:'inside'},
        {target:['io','no-copy'],from:'inside',to:'zero',label:'Count the remaining matrix traffic'},
        {target:'still-copy',from:'zero-160',to:2010,label:'Keep input and output traffic separate'},
        {target:'tile-rim',from:'zero',to:2190,label:'Pick one score tile'}
      ]},expect:[{target:'io',at:.5,equals:'128 MiB'},{target:'io',equals:'0 MiB'},
        {target:'no-copy',at:.5,visible:false},{target:'@caption',after:'tile-rim'}]
    })]
  };

  // A capacity illustration, not a measurement or a specific kernel's allocation.
  const span=5.6,tiles=N/128,side=span/tiles;
  // Pick the middle row on the actual top face. The 2D line in the next
  // scene starts at the projected endpoints of this same 3D segment.
  const row3d=[4,5].map(i=>[i*side,2.010,(1.5+.5/128)*side]);
  function workingSet(stage){
    const near=stage===2;
    const tile=[4.5*side,stage===0?.062:2.0,1.5*side];
    const cameras=[
      {yaw:29,pitch:43,distance:11.8,fov:35,target:[0,-.25,0]},
      {yaw:17,pitch:25,distance:10.8,fov:38,target:[0,.5,0]},
      {yaw:10,pitch:58,distance:.46,fov:35,target:tile}
    ];
    return [
      view3d('working-set',691,211,836,569,{camera:cameras[stage],interactive:true,
        label:'32 by 32 tiles in one attention score matrix',objects:[
          !near&&box3d('scores',[0,0,0],[span,.097,span],{color:'#47b59d',grid:tiles}),
          !near&&rod3d('lift',[tile[0],.048,tile[2]],tile,.012,{color:gold}),
          box3d('one-tile',tile,[side,.019,side],{color:gold,grid:128}),
          near&&rod3d('picked-row',...row3d,.0014,{color:ink})
        ]}),
      // Retain the full-grid reading while pulling out a tile. Geometry
      // moves continuously, but no intermediate array shape is being measured.
      M('cap-label',89,293,'SCORE MATRIX    /    FP16',near?17:21,mint),
      eq('cap-shape',85,391,tex`4096 \times 4096`,near?36:53),
      eq('cap-size',85,504,tex`32\,\mathrm{MiB}`,near?49:68,mint),
      near&&[
        L('cap-split',358,279,358,536,rule),
        M('tile-label',396,293,'ONE TILE    /    FP16',17,gold),
        eq('tile-shape',393,391,tex`128 \times 128`,36),
        eq('tile-size',393,504,tex`32\,\mathrm{KiB}`,49,gold)
      ],
      L('cap-rule',86,583,615,583),
      T('cap-note',88,658,near?copy('One tile holds 1/1,024 of the scores.\nDiscard it as soon as we use it.','한 타일은 전체 행렬의 1/1,024 크기입니다.\n계산에 쓰고 나면 점수를 버릴 수 있습니다.'):copy('32 tiles along each side.\nEach square holds 128 × 128 scores.','한 변을 32개로 나눕니다.\n격자 한 칸이 128 × 128 타일입니다.'),28,ink,{lineHeight:48,maxWidth:579}),
      T('cap-hint',86,753,copy('Drag to rotate  ·  Double-click to reset','드래그로 회전  ·  더블클릭으로 복원'),20,muted)
    ];
  }
  fusion.steps.push(
    step(introduce(workingSet(0)),copy('The grid shows the work to do. We never need to store this whole matrix.','전체 행렬을 실제로 저장하지 않아도 타일의 위치와 크기는 이렇게 생각할 수 있습니다.'),1120,
      {title:copy('Split the score matrix into 1,024 tiles','전체 점수 행렬을 1,024개 타일로 나눠 봅시다'),subtitle:copy('For this example we use 128 × 128 tiles. Actual tile sizes vary by implementation.','이 예시에서는 한 변이 128인 정사각형 타일을 가정합니다. 실제 타일 크기는 구현마다 다릅니다.')}),
    step(workingSet(2),copy('32 KiB covers one FP16 score tile. The full working set also includes Q, K, V and the running totals.','32 KiB는 FP16 점수 타일 하나를 저장할 때의 크기입니다. 전체 작업 메모리에는 Q, K, V와 누적 상태도 포함됩니다.'),2180,
      {title:copy('Only one tile of scores needs to stay on chip','한 번에 필요한 점수는 한 타일뿐입니다'),subtitle:copy('As we consume a tile, we keep a little state for each row. What changes when the next tile arrives?','점수 타일을 소비하면서 행마다 작은 누적 상태를 유지합니다. 다음 타일을 읽으면 어떤 값을 갱신해야 할까요?'),
        captionAt:.84,timeline:{tracks:[
          {target:'working-set',channel:'camera',to:1090,label:'Close in on the lifted tile'},
          {target:'working-set',channel:'objects',objects:['picked-row'],from:1050,to:1350,label:'Select one row'},
          {target:['tile-label','tile-shape','tile-size'],from:500,to:975,stagger:125}
        ]},expect:[{target:'cap-size',contains:'MiB'},{target:'tile-size',contains:'KiB',after:'tile-shape'},
          {target:'cap-shape',contains:'4096'},{target:'tile-shape',contains:'128'}],
        beats:[{at:.37,nodes:workingSet(1)}]})
  );
  // The schematic tile is an icon. Only the outline travels to the
  // illustrative 128 × 128 footprint. The old transfer count clears first.
  const fullGrid=workingSet(0)[0];
  const footprint=[[4,1],[5,1],[5,2],[4,2]].map(([x,z])=>project3d(fullGrid,[x*side,.0715,z*side]));
  fusion.steps[1]=bridge(fusion.steps[0],fusion.steps[1],{duration:2070,captionAt:.84,
    expect:[{target:'working-set',object:'one-tile',at:.67,distanceTo:'tile-rim',equals:0,tolerance:1.5}],beats:[
    {at:.67,take:['working-set','cap-label','cap-shape','cap-size','cap-rule'],nodes:[rim(footprint)],
      timeline:{tracks:[
        {target:'tile-rim',from:110,to:1340,label:'Locate this tile on the grid'},
        {target:'working-set',from:355,to:1070,label:'Establish the full matrix'},
        {target:['cap-label','cap-shape','cap-size','cap-rule'],from:710,to:1340}
      ]}}
  ]});

  // One query, four scalar components of V, split across two K/V tiles.
  const scores=[0,0,Math.log(2),0],values=[2,4,6,2];
  function summarize(start,stop,m) {
    const weights=scores.slice(start,stop).map(s=>Math.exp(s-m));
    return {weights,l:weights.reduce((a,b)=>a+b,0),u:weights.reduce((a,w,i)=>a+w*values[start+i],0)};
  }
  const ma=Math.max(...scores.slice(0,2)),m=Math.max(...scores),factor=Math.exp(ma-m);
  const a=summarize(0,2,ma),fixed={l:a.l*factor,u:a.u*factor},bTile=summarize(2,4,m);
  const fin={l:fixed.l+bTile.l,u:fixed.u+bTile.u},result=fin.u/fin.l;
  const ex=scores.map(s=>Math.exp(s)),sum=ex.reduce((a,b)=>a+b,0);
  const direct=ex.reduce((a,w,i)=>a+w*values[i],0)/sum;
  assert.equal(result,direct);assert.equal(result,4);
  const tileX=[318,448,612,742];
  // m changes discretely when B arrives. Animate applying the correction
  // to A, then adding B. Use the same hundredths in the table and bars,
  // so a paused frame can be checked by adding the printed entries.
  const rowState={
    gain:E.div(E.round('scalePercent'),100),
    w0:E.mul(a.weights[0],'gain'), w1:E.mul(a.weights[1],'gain'),
    wv0:E.mul('w0',values[0]), wv1:E.mul('w1',values[1]),
    lA:E.add('w0','w1'), uA:E.add('wv0','wv1')
  };
  function online(stage){
    const second=stage>=1,added=stage>=2,done=stage>=3;
    const bar=(key,y,label,scale)=>{
      const previous=key+'A',contribution=E.mul('addB',bTile[key]);
      const aw=E.mul(previous,scale),bw=E.mul(contribution,scale);
      return [
        T('name-'+key,922,y-53,label,25,muted),
        numberText('sum-'+key,1508,y-53,0,{size:35,fill:ink,precision:2,...end,...bold,
          bind:{number:E.add(previous,contribution)}}),
        R('total-bg-'+key,923,y-14,578,29,'#1d3046'),
        R('total-A-'+key,923,y-14,0,29,mint,{bind:{w:aw}}),
        R('total-B-'+key,923,y-14,0,29,lilac,{bind:{x:E.add(923,aw),w:bw}}),
        numberText('val-A-'+key,0,y+45,0,{size:25,fill:mint,precision:2,...mid,weight:650,
          bind:{number:previous,x:E.add(923,E.div(aw,2))}}),
        added&&C('val-B-'+key,923+scale*(fixed[key]+bTile[key]/2),y+45,'+ '+bTile[key].toFixed(2),25,lilac,{weight:650})
      ];
    };
    return [
      L('center-rule',861,246,861,764,rule),
      [0,1].map(k=>[
        L('tile-line-'+k,258+k*294,302,509+k*294,302,k?lilac:mint,3),
        C('tile-title-'+k,383+k*294,264,copy('Tile '+(k?'B':'A'),'타일 '+(k?'B':'A')),28,k?lilac:mint,bold)
      ]),
      [copy('Score s','점수 s'),copy('Value v','값 v'),copy('Weight w','가중치 w'),'$w \\times v$'].map((s,i)=>T('row-'+i,92,363+83*i,s,25,muted)),
      tileX.map((x,i)=>{
        const col=i<2?mint:lilac,active=i<2||second;
        const w=second&&i>=2?bTile.weights[i-2]:null;
        const arr=[i===2?'ln 2':'0',values[i],w==null?'–':w.toFixed(2),w==null?'–':(w*values[i]).toFixed(2)];
        return arr.map((v,j)=>[
          R('tbl-'+i+'-'+j,x-59,328+83*j,118,70,i<2?'#123336':'#252645',{rx:5,opacity:active?1:.5}),
          i<2&&j>=2?
            numberText('tval-'+i+'-'+j,x,363+83*j,0,{size:31,...mid,fill:col,weight:600,precision:2,
              bind:{number:(j===2?'w':'wv')+i}}):
            C('tval-'+i+'-'+j,x,363+83*j,v,31,j<2?ink:col,{weight:600,opacity:active?1:.5})
        ]);
      }),
      eq('weight-eq',92,728,stage===1?tex`e^{0-\ln 2}=\tfrac12`:tex`w_i = e^{s_i-m}`,34,ink,{morph:false}),
      stage===1?[
        T('gain-label',676,728,copy('Applied to A so far','현재 A에 적용한 배율'),23,muted,end),
        numberText('gain-value',796,728,1,{size:28,fill:mint,weight:700,precision:2,prefix:'× ',...end,bind:{number:'gain'}})
      ]:T('weight-how',796,728,copy('m is the largest score so far','m은 지금까지 본 최대 점수'),23,muted,end),
      T('maxname',922,270,copy('Row max  m','행 최댓값  m'),26,muted),
      T('maximum',1508,270,second?'ln 2':'0',36,second?lilac:mint,{...end,...bold}),
      bar('l',410,copy('Weights   $\\ell = \\sum w$','가중치 합   $\\ell = \\sum w$'),211),
      bar('u',586,copy('Sum   $u = \\sum wv$','가중합   $u = \\sum wv$'),52.75),
      L('result-line',920,670,1508,670),
      done?[
        eq('result-eq',922,727,tex`O=\frac{u}{\ell}=\frac{${num(fin.u)}}{${num(fin.l)}}`,33),
        eq('result',1504,724,'= '+num(result),56,gold,end)
      ]:C('what',1215,724,[copy('Add both terms from A.','A의 두 항을 더합니다.'),copy('Halve both totals from A.','A의 두 누적값에 ½을 곱합니다.'),copy('Add A and B on the same scale.','같은 기준으로 A와 B를 더합니다.')][stage],27,stage===0?mint:stage===1?gold:ink,bold)
    ];
  }
  const onlineScene={
    id:'online',eyebrow:'05    /    ONLINE SOFTMAX',title:copy('Keep three values from Tile A','첫 타일에서 세 가지 값만 남깁니다'),
    subtitle:copy('Take one query and four keys split across two tiles. We’ll follow a single component of each value vector.','쿼리 하나와 키 네 개를 두 타일로 나눴습니다. 계산을 따라가기 위해 값 벡터 v에서 한 성분만 봅니다.'),
    steps:[
      step(online(0),copy('Keep the largest score m, the weight sum $\\ell$ and the weighted sum u. Save the division for last.','행마다 최댓값 m, 가중치 합 $\\ell$, 가중합 벡터 u를 보관합니다. 마지막 나눗셈은 미룹니다.')),
      step(online(1),copy('As the maximum shifts from 0 to $\\ln 2$, every old weight scales by $\\exp(0-\\ln 2)=\\tfrac12$.','기준이 0에서 $\\ln 2$로 바뀌면 기존 가중치는 모두 $\\exp(0-\\ln 2)=\\tfrac12$배가 됩니다.'),1600,
        {title:copy('A larger score changes the scale','더 큰 점수가 나오면 앞선 합의 기준을 맞춥니다'),
          subtitle:copy('Tile B contains $\\ln 2$. We can halve both running totals without reading A again.','B에서 $\\ln 2$를 발견했습니다. A의 원래 점수를 다시 읽을 필요 없이 두 누적값만 절반으로 줄입니다.')}),
      step(online(2),copy('B contributes $1+0.5=1.5$ to the weight sum and $6+1=7$ to the weighted sum.','B의 가중치 합은 $1+0.5=1.5$이고, 가중합은 $6+1=7$입니다.'),1280,
        {title:copy('Now we can add the two tiles','같은 기준으로 계산한 두 타일의 기여를 더합니다'),
          subtitle:copy('Subtract $\\ln 2$ from each score in B before exponentiating. Both tiles now use the same scale.','B의 각 점수에서도 $\\ln 2$를 뺀 뒤 지수 함수를 적용합니다. 두 타일의 가중치가 같은 기준을 갖게 됩니다.')}),
      step(online(3),copy('The full row gives the same result. $ (2+4+12+2)/(1+1+2+1)=4$.','전체 행을 한 번에 계산해도 $ (2+4+12+2)/(1+1+2+1)=4$입니다.'),900,
        {title:copy('Divide once at the end','마지막에 한 번 나누면 같은 답이 나옵니다'),
          subtitle:copy('Scaling the numerator and denominator together preserves the ratio. Floating-point rounding can still differ.','분자와 분모에 같은 배율을 적용했으므로 비율은 유지됩니다. 부동소수점 연산에서는 반올림 차이가 날 수 있습니다.')})
    ]
  };

  onlineScene.steps.forEach((stage,i)=>Object.assign(stage,{
    params:{scalePercent:i?100*factor:100,addB:i>=2?1:0},derive:rowState
  }));

  function rescale(){
    const rows=[
      [tex`m'`,tex`\max\!\left(m,\max_{j\in B}s_j\right)`,tex`\ln 2`],
      [tex`\alpha`,tex`e^{m-m'}`,tex`\tfrac12`],
      [tex`\ell'`,tex`\alpha\,\ell+\sum_{j\in B}e^{s_j-m'}`,tex`\tfrac12\cdot 2+1.5=2.5`],
      [tex`u'`,tex`\alpha\,u+\sum_{j\in B}e^{s_j-m'}\,v_j`,tex`\tfrac12\cdot 6+7=10`]
    ];
    return [
      T('recur-heading',91,272,copy('State for one row','한 행의 누적 상태'),25,muted),
      T('recur-eval',959,272,copy('Our two tiles','앞에서 본 두 타일'),25,muted),
      L('recur-divider',881,245,881,748,rule),
      rows.map(([symbol,rhs,value],i)=>{
        const y=[353,455,574,711][i],color=i===1?gold:mint;
        return [eq('var'+i,161,y,symbol,38,color,end),eq('rhs'+i,193,y,tex`=\,${rhs}`,36,ink),
          eq('eval'+i,959,y,value,39,i===1?gold:lilac)];
      })
    ];
  }
  onlineScene.steps.push(step(rescale(), copy('The factor $\\alpha$ adjusts every previous weight when the maximum changes. The output is still $10\\div 2.5=4$.','기준이 바뀔 때 이전 가중치에 공통으로 곱해지는 값이 $\\alpha$입니다. 마지막 출력은 여전히 $10\\div 2.5=4$입니다.'),1040,{
    title:copy('Two sums and a maximum capture the past','앞선 타일의 정보는 두 합과 최댓값에 남습니다'),
    subtitle:copy('When B arrives, rescale both running totals by the same factor. In practice u has as many components as v.','새 타일 B가 들어오면 이전 누적값 두 개를 같은 비율로 보정합니다. u는 실제 구현에서 값 벡터와 같은 차원입니다.')
  }));

  // Keep the scale factor together as it leaves the sum and becomes alpha.
  // The repeated indices and the sum still use automatic matching.
  function factorOut(k){
    const values=[
      tex`\sum_{i\in A} e^{s_i-m'}`,
      tex`\sum_{i\in A} {\color{#62efc1}e^{s_i-m}}\,{\color{#ffc079}\term{scale}{e^{m-m'}}}`,
      tex`{\color{#ffc079}\term{scale}{e^{m-m'}}}\,\sum_{i\in A} {\color{#62efc1}e^{s_i-m}}`
    ];
    return [
      M('identity-hint',90,285,'TILE A     /     '+(k+1)+' OF 3',20,muted),
      eq('normalizer',800,458,values[k],80,ink,{align:'middle',maxWidth:1310}),
      L('id-rule',88,622,1512,622,rule),
      T('old-label',92,708,copy('Previous sum','이전 누적값'),26,muted),
      eq('old-sum',307,703,tex`\ell_A=\sum_{i\in A} e^{s_i-m}`,38,mint),
      T('rescale-label',877,708,copy('Scale factor','보정 계수'),26,muted),
      eq('new-factor',1070,703,tex`\alpha=e^{m-m'}=\tfrac{1}{2}`,39,gold)
    ];
  }
  const captions=[
    copy('If we still had A, we could subtract the new maximum from every score and sum again.','A의 점수를 다시 읽는다면 새로운 최댓값을 빼고 처음부터 더하면 됩니다.'),
    copy('The second factor has no i. It is the same for every entry in A.','두 번째 지수에는 i가 없습니다. A의 모든 항에 똑같이 곱해지는 값입니다.'),
    copy('Move the orange factor out. The green sum is the one we saved. The same argument works for u.','주황색 항을 합 밖으로 빼면 이미 저장한 민트색 합을 그대로 쓸 수 있습니다. 가중합 u에도 같은 원리가 적용됩니다.')
  ];
  const titles=[copy('Why can we discard the previous tile?','이전 타일을 다시 읽지 않아도 되는 이유'),copy('Split the exponential','지수를 둘로 나누면 공통된 항이 보입니다'),copy('Pull the common factor outside the sum','공통된 항을 합 밖으로 꺼냅니다')];
  onlineScene.steps.push(...titles.map((title,k)=>step(factorOut(k),captions[k],k===2?1900:1290,{
    title,captionAt:.82,...(k===2?{timeline:{cues:{lift:150,land:1580},tracks:[
      {target:'@title',to:1050,label:'Identify the factor'},
      {target:'normalizer',from:'lift',to:'land',label:'Move the whole exponential'}
    ]}}:{}),subtitle:copy('Follow A’s weight sum as the maximum moves from m to m′.','이전 최댓값 m에서 새 최댓값 m′으로 기준을 바꿀 때, 타일 A의 가중치 합만 따라가 봅시다.')
  })));


  // Draw the query-block outer loop of FlashAttention-2 as a horizontal sweep.
  // Only one K/V block is in use at a time. The upper grid is a schedule, not storage.
  function sweep(k){
    const x0=344,y0=277,pitch=111,baseY=694;
    const cols=6,rows=3;
    const pos=i=>x0+(i+.5)*pitch;
    const finished=k===cols;
    return [
      T('sched-label',88,272,copy('Query block','쿼리 블록'),24,muted),
      many(rows,r=>[
        T('sched-q'+r,91,y0+74+r*88,'Q'+(r+1),32,r===0?mint:muted,bold),
        R('q-block'+r,163,y0+46+88*r,126,56,r===0?'#246156':panel,{stroke:r===0?mint:rule}),
        many(cols,i=>{
          const seen=r===0&&i<k;
          return [
            R('sched-'+r+'-'+i,x0+pitch*i+3,y0+35+r*88,101,78,seen?'#1c4b49':panel,{stroke:rule,rx:5}),
            seen&&C('ok-'+i,pos(i),y0+74,'✓',31,mint)
          ];
        })
      ]),
      many(cols,i=>[
        C('key-title'+i,pos(i),267,'K'+(i+1),24,i===k?lilac:muted),
        R('kv-'+i,x0+i*pitch+3,baseY-34,101,67,i===k?'#514a7d':'#252743',{stroke:i===k?lilac:'#4a486a'}),
        C('kv-label'+i,pos(i),baseY,'K'+(i+1)+'  V'+(i+1),20,i===k?ink:muted,bold)
      ]),
      L('boundary',84,606,1513,606,'#465571'),
      T('memory-label',90,baseY,'HBM',29,ink,bold),
      !finished&&[
        L('read-band',pos(k),647,pos(k),400,lilac,3,{arrow:true}),
        circle('load-dot',pos(k),612,8,{fill:lilac}),
        R('active-ring',x0+pitch*k+3,y0+35,101,78,mint,{stroke:mint,strokeWidth:3,rx:6}),
        C('active-op',pos(k),y0+74,'$QK^\\top$',25,bg,bold)
      ],
      L('divider-out',1064,246,1064,565),
      T('on-chip',1118,268,copy('Keep on chip','칩 내부에 유지'),24,mint,bold),
      eq('q-state',1114,353,tex`Q_1,\quad m,\quad\ell,\quad u`,40),
      T('q-processed',1117,435,copy((finished?cols:k)+' / '+cols+'  tiles',(finished?cols:k)+' / '+cols+'  타일 처리 완료'),28,muted),
      many(cols,i=>R('progress'+i,1119+i*64,483,56,13,i<k?mint:rule)),
      finished&&[
        L('out-arrow',1302,519,1302,640,gold,4,{arrow:true}),
        R('out-final',1142,657,322,76,'#473629',{stroke:gold}),
        eq('out-final-text',1303,695,tex`O_1=\frac{u}{\ell}`,28,gold,mid)
      ]
    ];
  }
  const sweepScene={
    id:'schedule',eyebrow:'06    /    TILING',title:copy('Hold Q fixed and stream blocks of K and V','쿼리 블록을 고정하고 키와 값을 차례로 읽습니다'),
    subtitle:copy('The FlashAttention-2 forward pass processes each query block independently. The grid shows the tiles to compute.','FlashAttention-2 순전파의 작업 순서입니다. 격자는 계산할 타일을 표시하며, 각 쿼리 블록은 독립적으로 처리할 수 있습니다.'),
    steps:[
      step(introduce(sweep(0)),copy('Follow the first query block. Update m, $\\ell$ and u with each new block of K and V.','첫 번째 쿼리 블록을 따라갑니다. K와 V를 한 블록씩 읽어 m, $\\ell$, u를 갱신합니다.')),
      step(sweep(3),copy('Discard each tile of scores after use. Only the running state moves on.','계산이 끝난 타일의 점수는 버립니다. 누적값만 다음 타일에 넘깁니다.'),2200,{
        beats:[{at:1/3,nodes:sweep(1)},{at:2/3,nodes:sweep(2)}]
      }),
      step(sweep(6),copy('Write the output block to HBM. Training also saves per-row statistics for the backward pass.','마지막에 출력 블록을 HBM에 씁니다. 학습 시에는 역전파에 쓸 행별 통계도 저장합니다.'),2100,{
        beats:[{at:1/3,nodes:sweep(4),caption:''},{at:2/3,nodes:sweep(5),caption:''}]
      })
    ]
  };

  const measurements=[
    [copy('Compute','연산량'),'GFLOPs',66.6,75.2,80],
    [copy('traffic','읽기 · 쓰기'),'GB',40.3,4.4,45],
    [copy('Runtime','실행 시간'),'ms',41.7,7.3,45]
  ];
  function benchmark(show){
    return [
      // Mark this row before leaving the chart. Its frame, never a bar
      // length, opens into the HBM lane of the earlier schematic.
      show&&R('memground',72,440,1090,125,'#121f32',{rx:10}),
      show&&L('memline',72,440,1162,440,'#455672'),
      [0,1].map(i=>[
        R('leg-chip'+i,87+i*269,244,20,20,i?mint:'#778dab'),
        T('leg-name'+i,121+i*269,255,i?'FlashAttention':copy('Baseline','기본 구현'),24,i?mint:muted,bold)
      ]),
      measurements.map(([name,unit,a0,b0,limit],i)=>{
        const base=337+138*i,x=370,w=718;
        return [
          i===1&&T('memname',87,base+16,'HBM',27,ink,bold),
          T('metric'+i,i===1?159:87,base+16,name,27,ink,bold),
          M('unit'+i,89,base+54,unit,21,muted),
          L('measure-start'+i,x,base-24,x,base+70,rule),
          [a0,b0].map((v,j)=>[
            R('measure'+i+'-'+j,x,base-12+44*j,(show||j===0?v:0)*w/limit,28,j?mint:'#778dab'),
            (show||j===0)&&M('val'+i+'-'+j,x+v*w/limit+16,base+2+44*j,v.toFixed(1),23,j?mint:ink,{...bold,...(j?{delay:.55}:{})})
          ])
        ];
      }),
      L('result-rule',1203,299,1203,685),
      show&&[
        C('speed-label',1362,390,copy('In this test','이 조건에서'),25,muted),
        C('speed',1362,486,(measurements[2][2]/measurements[2][3]).toFixed(1)+'×',82,gold,{...bold,tracking:-2}),
        C('speed-suffix',1362,570,copy('Speedup','실행 속도'),29,ink,bold)
      ],
      L('source-rule',87,720,1511,720),
      T('source',88,758,copy('Dao et al., FlashAttention (2022), Fig. 2, left   ·   arXiv 2205.14135','출처   Dao 외, FlashAttention (2022), 그림 2 왼쪽   ·   arXiv 2205.14135'),22,muted)
    ];
  }
  const benchScene={
    id:'evidence',eyebrow:'07    /    A100 BENCHMARK',title:copy('How fast is a full forward and backward pass?', '순전파와 역전파를 모두 재면 얼마나 빨라질까?'),
    subtitle:copy('GPT-2 medium attention, forward and backward on one A100. Sequence length 1,024, 16 heads, $d=64$, batch size 64.','논문의 GPT-2 medium 어텐션 순전파와 역전파 실측값입니다. A100 한 대, 길이 1,024, 헤드 16개, $d=64$, 배치 64입니다.'),
    steps:[
      step(benchmark(false),copy('The baseline moved 40.3 GB through HBM and took 41.7 ms.','기본 구현은 HBM에서 40.3 GB를 읽고 썼고, 실행에 41.7 ms가 걸렸습니다.')),
      step(benchmark(true),copy('Recomputing scores in the backward pass costs extra arithmetic. HBM traffic and runtime both fall.','역전파에서 점수를 다시 계산해 연산량은 늘었지만, HBM 이동량과 실행 시간은 함께 줄었습니다.'),2540,
        {captionAt:.87,timeline:{cues:{land:1230,read:1550},tracks:[
          {target:many(3,i=>'measure'+i+'-1'),from:100,to:'land',label:'Compare on the same three scales'},
          {target:many(3,i=>'val'+i+'-1'),from:'land-80',to:'read',label:'Read the three measurements'},
          {target:['memground','memline'],from:'land',to:'read+240',label:'Locate HBM traffic'},
          {target:['speed-label','speed','speed-suffix'],from:'read',to:2030,label:'Divide the measured times'},
          {target:'@title',from:'read-100',to:2300}
        ]},title:copy('Less traffic cuts runtime from 41.7 ms to 7.3 ms','메모리 이동량이 줄면서 41.7 ms가 7.3 ms로 단축됐습니다')})
    ]
  };
  // The row we lift from the tile becomes the first row of the toy example.
  // Its two scores illustrate the update, not values read from a real kernel.
  const close=workingSet(2)[0];
  const rowEnds=row3d.map(p=>project3d(close,p));
  onlineScene.steps[0]=bridge(fusion.steps.at(-1),onlineScene.steps[0],{duration:2190,
    expect:rowEnds.map((equals,i)=>({target:'tile-line-0',anchor:i?'end':'start',at:.32,equals})),beats:[
    {at:.32,keep:['working-set','cap-label','cap-size','cap-shape'],caption:'',
      nodes:[line('tile-line-0',...rowEnds[0],...rowEnds[1],{stroke:ink,strokeWidth:7})]},
    {at:.61,keep:['working-set'],caption:copy('Zoom in on one row. Split the four keys into two tiles.','한 행의 계산만 남기고, 키 네 개를 두 타일로 나눠 봅시다.'),
      take:['row-0','row-1','tile-title-0','tile-line-0','tile-title-1','tile-line-1',
        ...many(4,i=>['tbl-'+i+'-0','tval-'+i+'-0','tbl-'+i+'-1','tval-'+i+'-1']).flat()]}
  ]});
  // Replace the table first. Keep the live totals on the right while the
  // corresponding recurrence takes its place on the left, then evaluate it.
  const stages=onlineScene.steps;
  stages[4]=bridge(stages[3],stages[4],{duration:1820,beats:[{
    at:.51,params:stages[3].params,derive:rowState,caption:'',
    keep:['maxname','maximum','name-l','sum-l','name-u','sum-u',
      'total-bg-l','total-A-l','total-B-l','total-bg-u','total-A-u','total-B-u',
      'val-A-l','val-A-u','val-B-l','val-B-u','result-line','result-eq','result'],
    take:['recur-heading','recur-divider',...many(4,i=>['var'+i,'rhs'+i]).flat()]
  }]});
  // Leave the factor and sum in place while their definitions settle below.
  stages[5]=bridge(stages[4],stages[5],{duration:1720,beats:[{
    at:.48,keep:['var1','rhs1','var2','rhs2','eval1','eval2'],
    take:['old-label','old-sum','rescale-label','new-factor','id-rule']
  }]});
  // The old sum survives in the state updated at each tile.
  sweepScene.steps[0]=bridge(onlineScene.steps.at(-1),sweepScene.steps[0],{duration:2180,beats:[
    {at:.38,caption:'',keep:['old-label','old-sum','rescale-label','new-factor','id-rule'],
      nodes:[
        {...stages.at(-1).nodes.flat(Infinity).find(n=>n.id==='normalizer'),y:346,size:58},
        eq('tile-update',800,532,tex`\ell'={\color{#ffc079}\term{scale}{\alpha}}\,{\color{#62efc1}\ell_A}+\ell_B`,60,ink,mid)
      ]},
    {at:.69,caption:'',take:['q-state','on-chip','divider-out','boundary','memory-label',
      ...many(6,i=>['kv-'+i,'kv-label'+i]).flat()],
      nodes:[eq('tile-update',651,367,tex`\ell'={\color{#ffc079}\term{scale}{\alpha}}\,{\color{#62efc1}\ell_A}+\ell_B`,58,ink,mid)]}
  ]});
  // The benchmark changes N, dimensions, batch and the scope of measured I/O.
  // Interpolating those bar lengths with the schematic would imply a false ratio.
  Object.assign(benchScene.steps[0],{
    duration:1320,transition:'dissolve',
    transitionReason:'Switch to a separate measured A100 workload without interpolating unrelated quantities.'
  });
  benchScene.steps[1].expect=[
    {target:'val2-0',equals:41.7}, {target:'val2-1',equals:7.3},
    {target:'measure2-1',at:1230/2540,anchor:'right',equals:[370+718*7.3/45,659]},
    {target:'speed',at:.55,visible:false},{target:'speed',equals:5.7,tolerance:.01,after:'val2-1'},
    {target:'@caption',after:'speed'}
  ];
  // Independent checks for the hand-worked row and its final quotient.
  onlineScene.steps[3].expect=[{target:'result-eq',contains:'{10}'},
    {target:'result-eq',contains:'{2.5}'},{target:'result',equals:4,after:'result-eq'}];
  // Return to the same single-head example after the independent A100 run.
  // The HBM label and its frame survive the switch of scope. Restore the old
  // lanes and both copies at their original positions before closing the trips.
  const recall=route(4).flat(Infinity).filter(Boolean);
  const frame=['memname','memground','memline'];
  const body=nodes=>nodes.flat(Infinity).filter(n=>n&&!frame.includes(n.id)&&n.id!=='io').map(n=>n.id);
  const context=copy('One FP16 head, forward pass, $N=4{,}096$. Count only the transfers of S and P.',
    'FP16 헤드 하나로 토큰 4,096개를 처리하는 순전파 예시입니다. S와 P의 전송량만 셉니다.');
  const question=copy('Which transfers can we remove?','어떤 전송을 없앨 수 있을까요?');
  const saved=copy('Skipping four '+count(1)+' transfers saves '+count(4)+'.',
    count(1)+'씩 네 번, 총 '+count(4)+'를 절약합니다.');
  const conclusion=route(4,true).flat(Infinity).filter(n=>n&&!['tile-rim','no-copy'].includes(n.id));
  const takeaway=step([...conclusion,
      C('saved',760,644,saved,33,ink,bold),
      L('bottom',86,799,1514,799),
      T('limit',87,844,copy('Dense attention still takes $O(N^2d)$ work. Speedup depends on the GPU and input size.',
        '밀집 어텐션의 연산량은 여전히 $O(N^2d)$입니다. 속도 향상은 GPU와 입력 크기에 따라 달라집니다.'),22,muted,{maxWidth:914}),
      T('f-cite',1512,844,copy('Tile order   Dao, FlashAttention-2 (2023), Algorithm 1','타일 처리 순서   Dao, FlashAttention-2 (2023), 알고리즘 1'),21,muted,end)
    ],'',3060,{
      subtitle:context,
      beats:[{at:1300/3060,title:question,nodes:recall,timeline:{tracks:[
        {target:[...body(benchmark(true)),'@caption'],to:300,label:'Clear A100 values and scales'},
        {target:['@eyebrow','@title','@subtitle'],to:770,label:'Return to one head'},
        {target:frame,from:70,to:720,label:'Open the HBM row into the lower lane'},
        {target:body(recall),from:325,to:825,label:'Restore the two round trips'},
        {target:'io',from:745,to:990,label:'Recall the four transfers'}
      ]}}],
      timeline:{tracks:[
        ...closeTrips(875),
        {target:['kernel','kernel0','kernel1','kernel2'],to:740,label:'Fuse the kernels'},
        {target:['fused-label','op0','op1','op2','op-symbol0','op-symbol1','op-symbol2'],to:875},
        {target:'io',from:900,to:1280,label:'Count the crossings left'},
        {target:['saved','still-copy'],from:1060,to:1480,label:'Separate the saved transfers from the remaining work'},
        {target:['bottom','limit','f-cite','@title'],from:1290,to:1760,label:'State the scope and conclusion'}
      ]},
      expect:[
        {target:'memname',at:[.08,.24,.4,.6,.8,1],equals:'HBM'},
        {target:'io',at:.18,visible:false},
        {target:'io',at:[.4,.7],equals:'128 MiB'},
        {target:'path0',anchor:'end',at:.4,equals:[482.1,587.5]},
        {target:'path0',anchor:'end',at:[.72,1],equals:[xs[1]-65,upper]},
        {target:'io',equals:'0 MiB',after:'tile-s-0'},
        {target:'saved',equals:saved,after:'io'},{target:'@title',after:'saved'}
      ]
    });

  // The maximum, both old sums and both new contributions are distinct
  // events. A presenter can stop on any of them with the cue keys.
  function timeOnline(i,duration,cues,tracks){
    Object.assign(onlineScene.steps[i],{duration,captionAt:.82,timeline:{cues,tracks:[
      {target:'@title',to:940,label:'Question'},...tracks,
      {target:'@subtitle',from:0,to:880,label:'New operation'}]}});
  }
  timeOnline(1,2470,{maximum:370,rescale:995,ready:1720},[
    {target:'maximum',from:'maximum',to:'rescale',label:'New maximum'},
    {target:'weight-how',from:0,to:'maximum',label:'Clear the old reference'},
    {target:['weight-eq','gain-label','gain-value'],from:'maximum',to:'rescale',label:'Show the correction'},
    {target:'@param.scalePercent',from:'rescale',to:'ready',ease:'linear',label:'Halve A’s weights and sums'},
    {target:['tval-2-2','tval-2-3','tval-3-2','tval-3-3'],from:'ready-140',to:'ready+350',label:'Weights for B'},
    {target:'what',from:0,to:'rescale',label:'Rescale instruction'}
  ]);
  timeOnline(2,2240,{add:650,ready:1490},[
    {target:'what',from:0,to:'add',label:'Addition instruction'},
    {target:'@param.addB',from:'add',to:'ready',label:'Add tile B'},
    {target:['val-B-l','val-B-u'],from:'ready-180',to:'ready+240',label:'Contributions'}
  ]);
  // Halfway through rescaling, the two weights are both 0.75. The
  // displayed maximum is already ln 2. The bars must encode 1.5 and 4.5.
  onlineScene.steps[1].expect=[[.26,.87],[.5,.75],[.68,.66]].flatMap(([progress,g])=>{
    const at=(995+725*progress)/2470;
    return [
      {target:'maximum',at,equals:'ln 2'},
      ...[['gain-value',g],['tval-0-2',g],['tval-1-2',g],['tval-0-3',2*g],['tval-1-3',4*g],
        ['sum-l',2*g],['sum-u',6*g]].map(([target,equals])=>({target,at,equals,tolerance:.00001})),
      {target:'total-A-l',anchor:'right',at,equals:[923+422*g,410.5]},
      {target:'total-A-u',anchor:'right',at,equals:[923+316.5*g,586.5]}
    ];
  });
  onlineScene.steps[2].expect=[
    {target:'sum-l',at:1070/2240,equals:1.75},{target:'sum-u',at:1070/2240,equals:6.5},
    {target:'sum-l',equals:2.5},{target:'sum-u',equals:10}
  ];
  timeOnline(3,1750,{divide:340,answer:1060},[
    {target:'what',to:'divide',label:'Clear prompt'},
    {target:'result-eq',from:'divide',to:'answer',label:'Divide once'},
    {target:'result',from:'answer',to:'answer+360',label:'Output'}
  ]);
  return {title:head,appearance,inlineMath:true,lang:'en',languages:['en','ko'],theme,scenes:[
    {id:'cover',bare:true,title:head,steps:[step(cover())]},matrScene,baseline,fusion,onlineScene,sweepScene,benchScene,
    {id:'takeaway',eyebrow:'08    /    FLASHATTENTION',title:copy('Every token pair, two fewer round trips to HBM','모든 토큰 쌍을 계산하면서 HBM 왕복 두 번을 줄입니다'),steps:[takeaway]}
  ]};
}
