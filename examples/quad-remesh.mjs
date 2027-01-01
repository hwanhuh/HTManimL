// Quad remeshing, a bilingual worked example for htmaniml.
// Source: Hwan Heo, “Quad Remeshing: Cross Field & Integer-Grid Map”.
// The Armadillo stills come from the article. The 52 mm sleeve is a
// teaching model; these dimensions are not measurements of Armadillo.
import {readFileSync} from 'node:fs';
const file = name => new URL('./quad-remesh/'+name, import.meta.url);
const tr = (en,ko) => ({en,ko});
const range = n => Array.from({length:n},(_,i)=>i);
const {PI,sin,cos,tan,round,abs,hypot}=Math;
const mix = (a,b,t)=>a+(b-a)*t;
const sum = a=>a.reduce((s,t)=>s+t,0);
const check = (v,msg)=>{if(!v)throw new Error(msg)};

export default function({text,numberText,math,tex,line,polyline,circle,rect,image,
                         group,bridge,view3d,mesh3d,project3d,sphere3d}) {
  const ink='$ink', muted='$muted', paper='$bg', quiet='$line', teal='$accent', coral='$accent2';
  const pale='#d9ece9',old='#90aaa9',body='#b7dcda', darkEdge='#284f55', orange='#ff813f', gold='#ffb562';
  const appearance={
    '$bg':['#faf9f5','#101b20'], '$ink':['#16323a','#edf6f4'],
    '$muted':['#50676e','#acc2c5'], '$line':['#c7d7d4','#365057'],
    '$surface':['#eef3f1','#1c3036'], '$accent':['#007667','#61dbc2'],
    '$accent2':['#bb441c','#ff9865'],
    [pale]:['#d9ece9','#1d4647'], [old]:['#87a3a5','#52757a'],
    [body]:['#bee1dc','#78bdb7'], [darkEdge]:['#214d56','#173c45'],
    [orange]:['#ef6e32','#ff9757'],[gold]:['#ffbf64','#ffc77a']
  };
  const mid={align:'middle'},end={align:'end'},mono={font:'mono',tracking:1};
  const T=(id,x,y,v,size=26,fill=ink,o={})=>text(id,x,y,v,{size,fill,weight:560,...o});
  const M=(id,x,y,v,size=38,fill=ink,o={})=>math(id,x,y,v,{size,fill,...o});
  const N=(id,x,y,v,size,fill,o={})=>numberText(id,x,y,v,{size,fill,weight:740,...o});
  const L=(id,a,b,c=quiet,w=2,o={})=>line(id,...a,...b,{stroke:c,strokeWidth:w,...o});
  const P=(id,p,c=teal,w=3,o={})=>polyline(id,p,{stroke:c,strokeWidth:w,...o});
  const C=(id,p,r,c,o={})=>circle(id,...p,r,{fill:c,...o});
  const ring=(id,p,r,c,w=2,o={})=>C(id,p,r,'none',{stroke:c,strokeWidth:w,...o});
  const marker=(id,p,r=9,c=coral,o={})=>C(id,p,r,c,{stroke:paper,strokeWidth:3,...o});
  const note=(id,x,y,v,o={})=>T(id,x,y,v,22,muted,{...mono,...o});
  const stop=(nodes,caption,duration=1350,props={})=>({nodes,caption,duration,captionAt:.68,...props});
  const heading=(i,en,ko)=>tr(('0'+i).slice(-2)+'    /    '+en,('0'+i).slice(-2)+'    /    '+ko);
  const arm=(field=false,o={})=>image(field?'fieldPhoto':'quadPhoto',702,20,858,858,
      file('armadillo_'+(field?'cross_field':'final_quads')+'.png'),{alt:field?
        tr('Crosses on the Armadillo surface','아르마딜로 표면의 십자장'):
        tr('The remeshed Armadillo','사각형으로 다시 분할한 아르마딜로'),...o});
  const point=([x,y])=>[702+858*x/1200,20+858*y/1200];
  // The visible part of a loop on the arm is a visual guide, not a measurement.
  const armTrace=[[835,286],[846,294],[856,311],[862,335],[864,360],[865,385],[863,409],[864,424]].map(point);
  const coverMarks=(draw,show=true)=>[
    P('armGuide',armTrace,gold,7,{draw}),
    marker('armTip',armTrace[0],8,orange,{follow:'armGuide',opacity:show?1:0}),
    ring('armFocus',point([850,354]),71,orange,2.5,{opacity:show?.92:0})
  ];
  const cover=(follow=false)=>[
    arm(),coverMarks(follow?1:0,follow),
    note('credit',88,94,tr('GEOMETRY PROCESSING','기하 처리'),{fill:teal,weight:700,tracking:2.5}),
    T('coverTitle',82,322,follow?tr('Follow one\nedge loop','모서리 한 줄을\n따라가 보면'):tr('Quad\nremeshing','사각형 메시\n다시 만들기'),
      102,ink,{weight:800,lineHeight:134,tracking:-4,maxWidth:670}),
    L('coverRule',[90,490],[184,490],coral,6),
    T('coverText',88,595,follow?tr('When the last edge meets the first,\nwhere should its endpoint land?','마지막 모서리가 처음으로 돌아올 때\n끝점은 어디에 놓여야 할까요?'):
      tr('How do edges wrap all the way\naround an arm?','팔을 한 바퀴 감싸는 모서리는\n어떻게 만들까요?'),35,muted,{lineHeight:51,maxWidth:662}),
    T('byline',89,795,tr('Hwan Heo   /   Cross fields and integer grids','Hwan Heo   /   십자장과 정수 격자'),23,muted,{maxWidth:650})
  ];
  const intro={id:'armadillo',title:tr('Quad remeshing','사각형 메시 다시 만들기'),bare:true,steps:[
    {nodes:cover()},{nodes:cover(true),duration:1850,timeline:{cues:{trace:660,finish:1610},tracks:[
      {target:'armFocus',from:210,to:'trace'},{target:'armGuide',channel:'draw',from:'trace',to:'finish'},
      {target:'armTip',channel:'opacity',from:560,to:730}
    ]}}
  ]};

  // Physical units below are multiples of 5 mm. Each polygon side is
  // exactly the same length at every authored bend, including the flat pose.
  const length=52, target=5, height=20, W=length/target,H=height/target;
  const cols=16,rows=7, n=round(W), m=round(H), spacing=length/n;
  const dx=W/cols, screen=120, panelW=1490, panelH=630, cx=800,cy=467;
  const left=cx-screen*W/2, right=cx+screen*W/2, top=cy-screen*H/2, bottom=cy+screen*H/2;
  const pixels=(u,v)=>[left+u*screen,bottom-v*screen];
  const input=(i,j)=>[W*i/cols,H*j/rows];
  const cell=(i,j)=>[W*i/n,H*j/m];
  const nodeId=(i,j,s)=>i+(s+1)*j;
  const tiles=(nx,ny)=>range(ny).flatMap(j=>range(nx).map(i=>{
    const a=nodeId(i,j,nx);return [a,a+1,a+nx+2,a+nx+1];
  }));
  const tri=([a,b,c,d])=>d==null?[[a,b,c]]:[[a,b,c],[a,c,d]];
  // Rotate the starting corner on alternate cells. The two triangulations
  // and their paired faces then have identical vertex and index order.
  const pairs=tiles(cols,rows).map(([a,b,c,d],i)=>
    (i%cols+Math.floor(i/cols))%2?[b,c,d,a]:[a,b,c,d]);
  const faceList=pairs.flatMap(tri);
  const uv=range(rows+1).flatMap(j=>range(cols+1).map(i=>input(i,j)));
  const output=tiles(n,m), outUV=range(m+1).flatMap(j=>range(n+1).map(i=>cell(i,j)));
  const alpha=(k)=>2*PI*k/cols;
  function carrier(u,v,k,lift=0) {
    if(k===0)return [u-W/2,v-H/2,lift];
    const a=alpha(k),R=dx/(2*sin(a/2)),t=(u/W*cols-cols/2)*a;
    return [(R+lift)*sin(t),v-H/2,(R+lift)*cos(t)-R];
  }
  // On this extruded prism the within-triangle pullback is linear along
  // the chord. It differs from a projection onto a smooth circle.
  function pull(u,v,k,lift=0) {
    const i=Math.max(0,Math.min(cols-1,Math.floor(u/dx))),t=u/dx-i;
    const x=carrier(i*dx,v,k,lift), y=carrier((i+1)*dx,v,k,lift);
    return x.map((a,j)=>mix(a,y[j],t));
  }
  const surface=(id,pts,faces,color,wire,width)=>mesh3d(id,
    {positions:pts.flat(),faces},{color,morph:true,...(wire?{wire,wireWidth:width}:{})});
  function piece(k,out=false){
    const pts=(out?outUV:uv).map(([u,v])=>pull(u,v,k));
    return surface('sleeve',pts,out?output:faceList,body,darkEdge,out?2.6:1.55);
  }
  // Cut charts need two copies of the seam during the bend. Once they
  // coincide we can identify the copies without moving any vertex.
  function stitch(){
    const pts=outUV.map(([u,v])=>pull(u,v,1));
    for(let j=0;j<=m;j++){
      const l=pts[nodeId(0,j,n)],r=pts[nodeId(n,j,n)];
      check(hypot(...l.map((v,i)=>v-r[i]))<1e-9,'Open output seam');
    }
    const faces=output.map(f=>f.map(i=>Math.floor(i/(n+1))*n+i%(n+1)%n));
    const welded=pts.filter((_,i)=>i%(n+1)!==n);
    const edges=new Map();
    for(const face of faces)face.forEach((i,j)=>{
      const key=[i,face[(j+1)%4]].sort((a,b)=>a-b).join('-');
      edges.set(key,(edges.get(key)??0)+1);
    });
    check(welded.length===50&&faces.length===40&&edges.size===90&&
      [...edges.values()].filter(v=>v===1).length===20,'Expected an annulus with two 10-edge rims');
    const closed=surface('sleeve',welded,faces,body,darkEdge,2.6);
    return model(1,true,{objects:[{...closed,morph:false},ribbon(1,true),tintCell(1)]});
  }
  const ribbon=(k,out)=>{
    const count=out?n:cols;
    const b=range(2).flatMap(j=>range(count+1).map(i=>pull(W*i/count,H/2+(j-.5)*.087,k,.018)));
    return surface('guide',b,tiles(count,1),orange);
  };
  const tintCell=(k)=>surface('quad',[[3,1],[4,1],[4,2],[3,2]].map(([i,j])=>pull(...cell(i,j),k,.029)),[[0,1,2,3]],gold,darkEdge,2.5);
  const camFov=31,flatDistance=panelH/(2*screen*tan(camFov*PI/360));
  function model(k,out=false,options={}) {
    const tilt=k*(out?24:22),yaw=k*(out?-50:26),scroll=k*(out?-9:9);
    const panel=view3d('tube',55,cy-panelH/2,mix(panelW,786,k),panelH,{
      label:'An open cylindrical sleeve',interactive:k===1,
      camera:{yaw,pitch:tilt,roll:scroll,fov:camFov,
        distance:flatDistance+2.68*k+2.8*sin(PI*k),
        target:[0,0,k===0?0:carrier(0,H/2,k)[2]/2]},
      objects:[piece(k,out),ribbon(k,out),out&&tintCell(k)],...options
    });
    return panel;
  }
  const flat=model(0);
  for(const p of uv){
    const a=project3d(flat,carrier(...p,0)),b=pixels(...p);
    check(hypot(a[0]-b[0],a[1]-b[1])<1e-5,'Flat projection failed');
  }
  for(const k of [0,.2,.4,.6,.8,1]){
    const points=range(cols+1).map(i=>carrier(i*dx,0,k));
    check(abs(sum(points.slice(1).map((p,i)=>hypot(...p.map((x,j)=>x-points[i][j]))))-W)<1e-8,'Perimeter mismatch');
  }
  const markers=(k,out=false)=>[0,W].map((u,i)=>marker('seamDot'+i,[0,0],10,coral,
    {pin:{view:'tube',point:pull(u,H/2,k,.018)},opacity:k>.42?0:1}));
  const rolledNotes=(out)=>[
    note('dataDesc',922,275,out?tr('AFTER STITCHING','봉합한 뒤'):tr('MODEL DIMENSIONS','원통 모형의 치수'),{fill:teal,tracking:2}),
    T('bigSize',916,367,out?tr('40 quads','사각형 40개'):'52 mm',73,ink,{weight:780,tracking:-2.6,maxWidth:600}),
    T('dataSub',921,449,out?tr('10 around   ×   4 high','둘레 10칸   ×   높이 4칸'):tr('around the sleeve','원통 둘레'),31,muted),
    L('dataRule',[920,510],[1490,510],quiet,2),
    T('dataDetails',922,594,out?tr('The two seam copies merge.\nEach row has 10 distinct vertices.','이음매의 두 복사본을 합치면\n각 줄에 정점이 10개씩 남습니다.'):
      tr('Height   20 mm\nInput   224 triangles','높이   20 mm\n입력   삼각형 224개'),30,ink,{lineHeight:49,maxWidth:590}),
    T('orbit',446,765,tr('Drag to rotate   ·   Double-click to reset','드래그로 회전   ·   더블클릭으로 복원'),21,muted,mid)
  ];
  const ruler=()=>[
    L('lengthLine',[left,top-31],[right,top-31],muted,1.7),
    ...[left,right].map((x,i)=>L('lengthTick'+i,[x,top-41],[x,top-21],muted,2.2)),
    rect('lengthBg',cx-64,top-52,128,42,{fill:paper}),
    T('lengthValue',cx,top-32,'52 mm',26,ink,{...mid,weight:700})
  ];
  const boundaries=(withNotes=false)=>[0,1].map(i=>{
    const x=i?right:left;return [
      L('seam'+i,[x,top],[x,bottom],coral,5),marker('seamDot'+i,[x,cy],10),
      withNotes&&M('copy'+i,x,bottom+48,i?tex`p^-`:tex`p^+`,33,coral,mid)
    ];
  });
  const guide=()=>L('flatGuide',[left,cy],[right,cy],coral,6);
  const opening=stop([flat,guide(),boundaries(true),ruler()],
    tr('The two orange points are copies of one surface point. Only the coordinate chart opens.',
       '주황색 두 점은 같은 표면점의 복사본입니다. 좌표를 계산할 때만 이음매를 나눕니다.'),3700,
    {title:tr('Unroll along one seam','이음매를 따라 원통을 펼치면'),ease:'out',
      beats:[.14,.30,.46,.62,.78,.88].map((at,i)=>{
        const k=[.93,.75,.53,.30,.08,0][i];
        return {at,ease:i===0?'in':i===5?'out':'linear',nodes:[model(k),markers(k)]};
      })});
  // Keep the folds, camera and surface fixed while the original diagonals
  // disappear from left to right. No inferred triangle correspondence.
  const pairing=columns=>{
    const faces=pairs.flatMap((f,i)=>i%cols<columns?[f]:tri(f));
    const piece=surface('sleeve',uv.map(([u,v])=>pull(u,v,0)),faces,body,darkEdge,1.55);
    return [model(0,false,{objects:[piece,ribbon(0,false)]}),guide(),boundaries(true),ruler()];
  };
  const paired=stop([pairing(cols),
      M('pairs',800,762,tex`224\ \longrightarrow\ 16\times 7=112`,36,ink,mid),
      L('width',[left,top-31],[left+screen*dx,top-31],teal,5),
      rect('widthMask',left+screen*dx+7,top-49,130,36,{fill:paper}),
      T('widthLabel',left+screen*dx+14,top-31,'3.25 mm',25,teal,{weight:760})
    ],tr('Pairing leaves 16 cells around the sleeve, each 3.25 mm wide. How do we get closer to 5 mm?',
          '두 개씩 묶으면 둘레에 폭 3.25 mm짜리 칸이 16개 생깁니다. 5 mm에 가깝게 만들려면 어떻게 해야 할까요?'),
      2900,{title:tr('Why not just pair the triangles?','삼각형을 두 개씩 묶으면 안 될까요?'),captionAt:.77,
        beats:[0,2,5,8,11,14,16].map((k,i)=>({at:[.1,.19,.29,.39,.49,.59,.68][i],
          ease:i===1?'in':i===6?'out':'linear',nodes:pairing(k)}))});
  const tube={id:'sleeve',eyebrow:heading(1,'INPUT SURFACE','입력 표면'),
    title:tr('Model the arm as a sleeve','팔을 원통으로 단순화하면'),steps:[
      {duration:1320,transition:'dissolve',transitionReason:'An illustrative prism replaces the anatomical mesh. Its dimensions are chosen for this example.',
        nodes:[model(1),rolledNotes(false)],caption:tr('The orange line marks one trip around this open tube.','주황색 선은 원통을 한 바퀴 도는 경로입니다.')},
      opening,paired
    ]};


  // Diagram and geometry share the same tessellation and projection.
  const edges=new Map();
  for(const f of faceList) f.forEach((a,j)=>{
    const b=f[(j+1)%3],key=[a,b].sort((x,y)=>x-y).join('-');
    if(!edges.has(key)) edges.set(key,[uv[a],uv[b]]);
  });
  const edgePath=[...edges.values()].map(e=>e.map(p=>pixels(...p)));
  const lattice=(alpha=.54)=>[
    rect('chart',left,top,right-left,bottom-top,{fill:'$surface'}),
    P('border',[[left,top],[right,top],[right,bottom],[left,bottom],[left,top]],old,2.4),
    // One path avoids hundreds of separately animated DOM elements.
    pathForEdges(alpha)
  ];
  function pathForEdges(opacity) {
    return {type:'path',id:'triangulation',d:edgePath.map(([[x,y],[a,b]])=>
      'M'+x.toFixed(3)+' '+y.toFixed(3)+'L'+a.toFixed(3)+' '+b.toFixed(3)).join(' '),
      stroke:old,strokeWidth:1.8,fill:'none',opacity};
  }
  const faceCenter=f=>[0,1].map(i=>sum(f.map(p=>uv[p][i]))/f.length);
  const seed=2*(cols*3+7);
  const seedP=pixels(...faceCenter(faceList[seed]));
  const cross=(id,[x,y],radius,w,angle=0,c=teal,opts={})=>[0,90].map((a,j)=>
    L(id+j,[x-radius,y],[x+radius,y],c,w,{pivot:[x,y],angle:a+angle,...opts}));
  const glyph=(at,r,a=0)=>[cross('seed',at,r,r>60?7:4,a),
    C('seedCenter',at,r>60?10:5,ink),
    C('branchTip',[at[0]+r,at[1]],r>60?13:6,coral,{angle:a,pivot:at,stroke:paper,strokeWidth:r>60?4:1.5})];
  const seedOutline=faceList[seed].map(i=>pixels(...uv[i]));
  const close=p=>[...p,p[0]];
  const choose=stop([lattice(.69),boundaries(),ruler(),
      P('triangleFocus',close(seedOutline),teal,3,{fill:pale}),glyph(seedP,15)],
    tr('Pick one triangle. Its tangent plane can carry a pair of perpendicular axes.',
       '삼각형 하나를 고릅니다. 이 면의 접평면에 서로 직교하는 두 축을 놓을 수 있습니다.'),1550);
  const focus=bridge(paired,choose,{duration:2050,beats:[
    {at:.32,nodes:pairing(0)},
    // Cover the registered 3D surface with the chart, then retire it
    // underneath. Keep the orange guide and seam marks above both layers.
    {at:.63,nodes:[flat,group('chart-in',lattice(.7),{delay:0}),
      {...guide(),opacity:.45},boundaries(),ruler()]}
  ]});
  const dialCenter=[427,443],phaseCenter=[1173,443],radius=176;
  const dial=(p,id,c)=>[ring(id+'Arc',p,radius,quiet,3),
    range(32).map(i=>{
      const t=i*PI/16,from=radius+(i%8?6:7),to=radius+(i%8?13:24);
      const xy=r=>[p[0]+r*cos(t),p[1]+r*sin(t)];
      return L(id+'Tick'+i,xy(from),xy(to),i%8?old:c,i%8?1.5:3.5);
    })];
  const phase=(a)=>[
    dial(dialCenter,'dial',teal),dial(phaseCenter,'phase',coral),
    glyph(dialCenter,radius,-a),
    L('branchRef',dialCenter,[dialCenter[0]+radius,dialCenter[1]],muted,2.4,{dash:'5 9'}),
    L('phaseArrow',phaseCenter,[phaseCenter[0]+radius,phaseCenter[1]],coral,6,{angle:-4*a,pivot:phaseCenter}),
    C('phaseHub',phaseCenter,9,ink),
    marker('phaseDot',[phaseCenter[0]+radius,phaseCenter[1]],13,coral,{pivot:phaseCenter,angle:-4*a}),
    M('encode',800,397,tex`z=e^{4i\theta}`,47,ink,mid),
    L('times4',[691,458],[904,458],teal,4,{arrow:true}),
    T('phaseOperation',800,506,tr('Fourfold angle','각도를 네 배로'),23,muted,mid),
    M('leftTheta',371,716,tex`\theta=`,40,teal,end),
    N('leftDegrees',389,716,a,42,teal,{suffix:'°'}),
    M('rightTheta',1110,716,tex`4\theta=`,40,coral,end),
    N('rightDegrees',1127,716,4*a,42,coral,{increment:4,suffix:'°'})
  ];
  const fullField=()=>faceList.map((f,i)=>i===seed?glyph(seedP,11,0):
    cross('field'+i+'-',pixels(...faceCenter(f)),9.2,3,0,teal,
      {delay:.05+.48*(Math.floor(i/2)%cols)/cols,span:.4}));
  const field={id:'cross-field',eyebrow:heading(2,'CROSS FIELD','십자장'),
    title:tr('Which way should the edges point?','모서리는 어느 방향으로 뻗을까요?'),steps:[
      focus,
      stop(phase(0),tr('Mark one arm of the cross. The point on the right stores four times its angle.',
                       '십자의 한쪽 끝을 표시합니다. 오른쪽 점은 그 각도를 네 배로 늘려 나타냅니다.'),1400),
      stop(phase(90),tr('A quarter-turn swaps the arms of the cross. The stored direction makes a full turn and returns.',
                       '십자를 90° 돌리면 축이 서로 바뀝니다. 오른쪽 점은 한 바퀴 돌아 제자리로 옵니다.'),2700,
        {timeline:{cues:{turn:180,land:2190},tracks:[
            {target:['seed0','seed1','branchTip','phaseArrow','phaseDot','leftDegrees','rightDegrees'],from:'turn',to:'land',ease:[.34,.02,.58,1]}]},
          captionAt:.81}),
      stop([lattice(.4),boundaries(),ruler(),fullField()],
        tr('Unfolding adjacent faces gives us one flat frame. Here every cross can follow the rim.',
           '이웃한 면을 펼치면 한 평면에서 방향을 비교할 수 있습니다. 이 원통에서는 모든 십자가 테두리와 나란합니다.'),2000,
        {title:tr('Align the field with the rim','테두리를 따라 정렬한 십자장'),
          beats:[{at:.45,nodes:[lattice(.5),boundaries(),ruler(),glyph(seedP,11)]}]})
    ]};
  // Initial trial map u = s / h and v = z / h. The real seam period is 10.4.
  const yV=j=>pixels(0,j)[1];
  const xU=(i,step=target)=>left+i*screen*step/target;
  function grid(step,draw=1,emphasis=false){
    return [
      range(m+1).map(j=>P('row'+j,[[left,yV(j)],[right,yV(j)]],j===2?coral:teal,j===2?5:3,{draw})),
      range(n+1).map(i=>P('col'+i,[[xU(i,step),bottom],[xU(i,step),top]],teal,3.2,{draw})),
      draw===1&&range(n+1).map(i=>T('tick'+i,xU(i,step),bottom+38,String(i),24,
        i===n&&emphasis?coral:muted,{...mid,weight:700})),
      draw===1&&range(m+1).map(j=>T('vTick'+j,left-31,yV(j),String(j),24,muted,{...end,weight:700})),
      draw===1&&M('axisU',right+60,bottom+37,'u',30,ink,mid),
      draw===1&&M('axisV',left-37,top-44,'v',30,ink,mid)
    ];
  }
  const unit=(h)=>[
    L('unit',[left,top-28],[xU(1,h),top-28],teal,2.5),
    [left,xU(1,h)].map((x,i)=>L('unitMark'+i,[x,top-38],[x,top-18],teal,2.5)),
    N('pitchValue',xU(1,h)+20,top-28,h,27,teal,{precision:1,suffix:' mm'}),
    L('rulerAxis',[470,top-28],[right,top-28],quiet,2)
  ];
  const trialRemainder=(h)=>[
    rect('sliver',xU(n,h),top,Math.max(0,right-xU(n,h)),bottom-top,{fill:coral,opacity:.22}),
    L('seam1',[right,top],[right,bottom],coral,4),
    marker('seamDot1',[right,cy],10),
    marker('seamDot0',[left,cy],10),
    marker('atLast',[xU(n,h),cy],8,teal),
    L('residualLeader',[right,top-26],[right,top],coral,2.5),
    N('residual',right-15,top-28,length-h*n,27,coral,{align:'end',precision:1,suffix:' mm',prefix:tr('Remainder   ','남은 길이   ')})
  ];
  const readTrial=stop([lattice(.34),grid(target),unit(target),trialRemainder(target)],
    tr('Ten full cells use 50 mm. The seam is 2 mm farther on, or 0.4 of a cell.',
       '열 칸을 채우면 50 mm입니다. 이음매까지 2 mm, 즉 0.4칸이 남습니다.'),1450,
    {title:tr('The last grid line misses the seam','마지막 격자선이 이음매에 닿지 않습니다')});
  // The period walk ends on the right copy of the seam. Rewind the same
  // trace, leaving a ruler behind, then measure the walk in the other direction.
  const rimWalk=t=>[P('row2',[[left,cy],[right,cy]],coral,6,{draw:t}),
    marker('traveller',[left,cy],11,coral,{follow:'row2'})];
  const traceRow=t=>[rimWalk(t),
    M('coordinate',699,bottom+56,tex`u=\frac{s}{h}=`,32,ink,end),
    N('uValue',717,bottom+56,t*W,39,coral,{precision:1}),
    T('distanceInfo',right,bottom+56,tr('Distance along the rim','둘레를 따라 이동한 거리'),22,muted,end),
    N('distance',left,bottom+56,length*t,32,ink,{precision:1,prefix:'s = ',suffix:' mm'})
  ];
  const rulerTitle=tr('Place one grid line every 5 mm','5 mm마다 격자선 하나를 그리면');
  const measureAt=[.14,.4,.68,.95].map(t=>(160+2500*t)/3250);
  const travel=t=>(3250*t-160)/2500;
  const trial={id:'coordinates',eyebrow:heading(7,'COORDINATES','좌표'),
    title:rulerTitle,steps:[
    stop([lattice(.46),unit(target),boundaries(),traceRow(0),range(11).map(i=>
      L('tally'+i,[xU(i),cy-15],[xU(i),cy+15],teal,4))],
      tr('Choose a direction along the rim. Start at zero and add one unit every 5 mm.',
        '둘레를 따라가는 방향을 골라 0에서 출발합니다. 5 mm를 갈 때마다 좌표가 1씩 커집니다.'),1900,{
        beats:[{at:.22,nodes:[lattice(.46),unit(target),boundaries(),rimWalk(1)]}],
        timeline:{tracks:[
          {target:'row2',channel:'draw',to:1030,ease:'linear',label:'Return to the starting seam'},
          {target:range(n+1).reverse().map(i=>'tally'+i),from:40,to:252,stagger:99,label:'Mark 5 mm intervals'},
          {target:['coordinate','uValue','distanceInfo','distance'],from:1030,to:'end'}
        ]},captionAt:.78,expect:[
          {target:'row2',anchor:'end',at:[.11,.22,.38,.65],distanceTo:'traveller',equals:0},
          {target:'traveller',at:.22,distanceTo:'seamDot1',equals:0},
          {target:'traveller',distanceTo:'seamDot0',equals:0},
          {target:'distance',at:.74,visible:false}
        ]}),
    stop([lattice(.46),unit(target),boundaries(),traceRow(1),range(11).map(i=>
      L('tally'+i,[xU(i),cy-15],[xU(i),cy+15],teal,4))],
      tr('The same physical point has coordinates 0 and 10.4 on the two sides of the cut.',
         '같은 표면점의 좌표가 이음매 한쪽에서는 0, 반대쪽에서는 10.4입니다.'),3250,
      {captionAt:.84,timeline:{cues:{go:160,arrive:2660},tracks:[
        {target:['row2','uValue','distance'],from:'go',to:'arrive',ease:'linear'}]},expect:[
          {target:'row2',anchor:'end',at:measureAt,distanceTo:'traveller',equals:0},
          {target:'traveller',at:measureAt,equals:t=>[left+(right-left)*travel(t),cy]},
          {target:'distance',at:measureAt,equals:t=>52*travel(t),tolerance:.05001},
          {target:'uValue',at:measureAt,equals:t=>10.4*travel(t),tolerance:.05001},
          {target:'@caption',afterDraw:'row2'}
        ]}),
    {...readTrial,duration:2250,beats:[{at:.24,title:rulerTitle,nodes:[lattice(.35),unit(target),grid(target,0),boundaries()]
       .flat(Infinity).filter(Boolean).map(v=>v.id==='row2'?{...v,draw:1}:v)}],
      timeline:{tracks:[{target:range(11).map(i=>'col'+i),channel:'draw',from:0,to:650,stagger:53},
       {target:['row0','row1','row3','row4'],channel:'draw',from:540,to:1240},
       {target:['sliver','residual','residualLeader','@title'],from:1190,to:'end'}]},captionAt:.81}
  ]};


  // On this strip all 16 physical intervals have length 52/16 mm.
  // Least squares distributes a fixed sum uniformly. The discrete choice
  // is over the period; no general-purpose MIQ solver is implied.
  const d=W/cols, increments=k=>range(cols).map(()=>k/cols);
  const energy=k=>sum(increments(k).map(x=>(x-d)**2));
  check([9,10,11].reduce((a,b)=>energy(a)<energy(b)?a:b)===n,'Incorrect period');
  const A=x=>[left+(x-9)*270,671-energy(x)*2680];
  const graph=t=>{
    const curve=range(121).map(i=>A(9+i*2.45/120));
    return [
      P('row2',[[left-20,671],[885,671]],old,2.4,{arrow:true}),
      L('graphYAxis',[left,690],[left,245],old,2.4,{arrow:true}),
      M('energyLetter',left,211,'E',31,muted,mid),
      M('periodLetter',898,675,'n',30,muted),
      P('parabola',curve,teal,4),
      [9,10,11].map(i=>[
        L('bar'+i,[A(i)[0],671],A(i),t&&i===10?coral:old,3,{dash:'6 6'}),
        marker(i===n?'atLast':'sample'+i,A(i),t&&i===10?12:8,t&&i===10?coral:teal),
        T('tick'+i,A(i)[0],710,String(i),27,ink,{...mid,weight:750}),
        t&&T('E'+i,A(i)[0]+(i===9?24:0),A(i)[1]-(i===9?34:89),energy(i).toFixed(4),25,
          t&&i===10?coral:muted,{align:i===9?'start':'middle',weight:660})
      ]),
      L('freeLine',[A(W)[0],566],A(W),coral,2,{dash:'7 7'}),
      T('freeValue',A(W)[0],535,'10.4',28,coral,{...mid,weight:750}),
      P('choiceArc',range(41).map(i=>A(mix(W,n,i/40))),coral,4,{draw:t?1:0}),
      marker('choiceTip',A(t?n:W),11,coral,{follow:'choiceArc'}),
      note('solveKicker',970,277,t?tr('INTEGER PERIOD','정수 주기'):tr('EQUAL INTERVALS','같은 길이의 구간'),{fill:teal,tracking:1.5}),
      M('problem',970,376,t?tex`E(n)=\frac{(n-10.4)^2}{16}`:tex`E=\sum_{i=1}^{16}(d_i-0.65)^2`,
        40,ink,{maxWidth:532,morph:false}),
      M('constraint',970,507,t?tex`n=10,\qquad d_i=0.625`:tex`\sum_{i=1}^{16}d_i=n\in\mathbb Z`,
        35,t?coral:teal,{maxWidth:530,morph:false}),
      T('solveText',971,639,t?tr('Each interval gets the same\ncorrection of −0.025.','각 구간의 증가량을 똑같이\n0.025씩 줄입니다.'):
         tr('Each of the 16 strips asks for\na coordinate increase of 0.65.','16개 구간의 목표 좌표 증가량은\n각각 0.65입니다.'),28,muted,{lineHeight:42,maxWidth:545})
    ];
  };
  const seamCondition=(solved=false)=>[
    lattice(.24),grid(solved?spacing:target),unit(solved?spacing:target),trialRemainder(solved?spacing:target),
    rect('seamLegend',429,349,742,221,{fill:paper,stroke:quiet,strokeWidth:2,rx:8}),
    M('seamRule',800,418,solved?tex`\Phi^-=\Phi^++(10,0)`:tex`\Phi^-=\Phi^++(10.4,0)`,47,ink,{...mid,morph:'groups'}),
    M('seamCheck',800,514,solved?tex`10\in\mathbb Z`:tex`10.4\notin\mathbb Z`,42,solved?teal:coral,{...mid,morph:false})
  ];
  const equalGrid=(h,alpha=.32)=>[lattice(alpha),grid(h),unit(h),trialRemainder(h)];
  // Carry the same two values between physical positions and period space.
  // The tenth tick remains at n=10. The dashed line follows the seam at 10.4.
  const periodRuler=()=>[
    rect('chart',left,cy-62,right-left,124,{fill:'$surface'}),
    P('border',[[left,cy-62],[right,cy-62],[right,cy+62],[left,cy+62],[left,cy-62]],old,2.4),
    P('row2',[[left,cy],[right,cy]],coral,5),
    range(n+1).map(i=>[
      P('col'+i,[[xU(i),cy+62],[xU(i),cy-62]],teal,3.2),
      T('tick'+i,xU(i),cy+99,String(i),24,i===n?coral:muted,{...mid,weight:700})
    ]),
    rect('sliver',xU(n),cy-62,right-xU(n),124,{fill:coral,opacity:.22}),
    marker('atLast',[xU(n),cy],8,teal),
    L('freeLine',[right,cy-104],[right,cy],coral,2,{dash:'7 7'}),
    T('freeValue',right,cy-132,'10.4',28,coral,{...mid,weight:750})
  ];
  const scaleMarks=['row2','tick9','tick10','freeLine','freeValue','atLast'];
  const plotLabels=['solveKicker','problem','constraint','solveText'];
  const rulerToGraph={tracks:[
    {target:range(9).map(i=>'tick'+i),to:230},
    {target:scaleMarks,from:90,to:810,label:'Change scale'},
    {target:['graphYAxis','parabola','energyLetter','periodLetter'],from:340,to:940},
    {target:['tick11','choiceTip'],from:810,to:1080},
    {target:plotLabels,from:675,to:1110}
  ]};
  // Same square lattice as in the chart, under a change of chart axes.
  // The teal grid turns with one marked vertex. The grey reference holds.
  const seamRotation=angle=>{
    const pivot=[537,467],s=48,xy=(x,y)=>[pivot[0]+x*s,pivot[1]-y*s];
    const turn={angle,pivot};
    return [equalGrid(target,.24),
      rect('seamLegend',358,296,884,342,{fill:paper,stroke:quiet,strokeWidth:2,rx:8}),
      range(5).map(i=>range(5).map(j=>C('ref'+i+'-'+j,xy(i-2,j-2),6,old))),
      range(5).map(i=>[L('rotU'+i,xy(i-2,-2),xy(i-2,2),teal,2.5,turn),
        L('rotV'+i,xy(-2,i-2),xy(2,i-2),teal,2.5,turn)]),
      L('turnArm',pivot,xy(2,1),coral,4,turn),
      marker('turnPoint',xy(2,1),11,coral,turn),C('origin',pivot,7,ink),
      M('seamRule',930,386,tex`\Phi^-=R^k\Phi^++\mathbf t`,43,ink,{...mid,morph:'groups'}),
      M('rotation',930,474,tex`R=R_{90^\circ},\quad k\in\{0,1,2,3\}`,30,muted,mid),
      M('seamCheck',930,553,tex`\mathbf t\in\mathbb Z^2`,39,teal,{...mid,morph:false})
    ];
  };
  // Magnify only the spare strip, then put its ten equal pieces back
  // on the physical ruler. The seam remains fixed as the pitch changes.
  const spare=length-target*n,gain=spare/n,extraWidth=screen*gain/target;
  const shareY=548,shareTop=shareY-62,shareBottom=shareY+62;
  const splitRemainder=phase=>{
    const expanded=phase===1||phase===2,closed=phase===3;
    const h=closed?spacing:target;
    const piece=expanded?(right-left)/n:extraWidth;
    const start=expanded?left:xU(n);
    const y=expanded?280:shareTop;
    return [
      rect('chart',left,shareTop,right-left,124,{fill:'$surface'}),
      P('border',[[left,shareTop],[right,shareTop],[right,shareBottom],[left,shareBottom],[left,shareTop]],old,2.4),
      !closed&&rect('sliver',xU(n),shareTop,right-xU(n),124,{fill:coral,opacity:.22}),
      expanded&&[L('zoomStart',[left,355],[xU(n),shareTop],old,2,{dash:'6 6'}),
        L('zoomEnd',[right,355],[right,shareTop],old,2,{dash:'6 6'})],
      range(n).map(i=>rect('portion'+i,closed?xU(i+1,h)-piece:start+i*piece,y,piece,expanded?75:124,
        {fill:coral,opacity:phase===1?.72:i%2?.9:.64})),
      expanded&&phase===2&&range(n-1).map(i=>L('cut'+i,[left+(i+1)*piece,280],[left+(i+1)*piece,355],paper,3)),
      expanded&&M('splitMeasure',phase===1?cx:cx-148,217,tex`${spare}\,\mathrm{mm}`,40,coral,mid),
      phase===2&&M('splitQuotient',cx-78,217,tex`\div${n}=${gain}\,\mathrm{mm}`,40,coral,{delay:.44}),
      range(n+1).map(i=>[
        P('col'+i,[[xU(i,h),shareBottom],[xU(i,h),shareTop]],teal,3.2),
        T('tick'+i,xU(i,h),shareBottom+39,String(i),24,muted,{...mid,weight:700})
      ]),
      P('row2',[[left,shareY],[right,shareY]],coral,5),
      L('seam1',[right,shareTop],[right,shareBottom],coral,4),
      marker('seamDot0',[left,shareY],10),marker('seamDot1',[right,shareY],10),
      marker('atLast',[xU(n,h),shareY],8,teal)
    ];
  };
  const distributionAt=[.55,.67,.76,.82];
  const sharePhase=t=>(t-.5)/.32;
  const solve={id:'period',eyebrow:heading(8,'INTEGER PERIOD','정수 주기'),
    title:tr('Which shifts preserve a square lattice?','격자를 그대로 보존하는 이동은 무엇일까요?'),steps:[
      stop(seamRotation(-90),tr('A quarter-turn sends every lattice point to another lattice point. We can also shift by whole cells.',
        '90°씩 돌리면 모든 격자점이 다시 격자점에 놓입니다. 여기에 정수 칸만큼 평행이동해도 마찬가지입니다.'),3000,
        {title:tr('What can change across a seam?','이음매를 건널 때 무엇이 바뀌어도 될까요?'),captionAt:.81,
          beats:[{at:.24,nodes:seamRotation(0)},{at:.36,nodes:seamRotation(0)},{at:.82,nodes:seamRotation(-90)}]}),
      stop(seamCondition(),tr('The axes on this sleeve already agree. A shift by 10.4 cells leaves every vertical grid line 0.4 cells off.',
        '원통에서는 양쪽 축이 이미 일치합니다. 10.4칸만큼 옮기면 세로 격자선이 모두 0.4칸씩 어긋납니다.'),1150),
      stop(graph(false),tr('The increments must sum to an integer. Which lies closer to 10.4, ten or eleven?',
        '각 구간의 증가량은 실수여도 합은 정수여야 합니다. 10과 11 중 어느 쪽이 10.4에 더 가까울까요?'),2150,
        {title:tr('How many cells fit best?','몇 칸으로 나누면 오차가 가장 작을까요?'),
         beats:[{at:.37,nodes:periodRuler()}],timeline:rulerToGraph,captionAt:.78}),
      stop(graph(true),tr('For a fixed total, equal increments minimize the squared error. Ten cells cost less than eleven.',
        '합이 정해지면 증가량을 똑같이 나눌 때 제곱 오차가 가장 작습니다. 열 칸이 열한 칸보다 유리합니다.'),2220,
        {title:tr('Ten cells minimize the error','열 칸에서 오차가 가장 작습니다'),
          captionAt:.80,timeline:{tracks:[
            {target:'problem',to:550},{target:['E10','E11','E9'],from:420,to:760,stagger:110},
            {target:'choiceArc',channel:'draw',from:970,to:1590},
            {target:['atLast','bar10'],from:1440,to:1640},
            {target:['constraint','solveText','@title'],from:1600,to:'end'}
          ]},expect:[
            {target:'E10',equals:.01},{target:'E11',equals:.0225},
            {target:'choiceTip',at:[.52,.68,1],distanceTo:{target:'choiceArc',anchor:'end'},equals:0},
            {target:'@caption',afterDraw:'choiceArc'}
          ]}),
      stop(equalGrid(target),tr('Keep the seam fixed and distribute the remaining 2 mm over all ten cells.',
        '이음매는 고정하고 남은 2 mm를 열 칸에 똑같이 나눕니다.'),1750,
        {title:tr('Where do the extra 2 mm go?','남은 2 mm를 어떻게 나눌까요?'),
         beats:[{at:.58,nodes:periodRuler(),timeline:{tracks:[
           {target:plotLabels,to:300},
           {target:['choiceTip','tick11'],to:185},
           {target:scaleMarks,from:85,to:845,label:'Restore physical spacing'},
           {target:range(9).map(i=>'tick'+i),from:780,to:1000},
           {target:['chart','border','sliver',...range(n+1).map(i=>'col'+i)],from:375,to:920},
           {target:['graphYAxis','parabola','energyLetter','periodLetter'],to:590}
         ]}}],captionAt:.80}),
      stop(equalGrid(spacing),tr('Each cell gains 0.2 mm in width. The tenth interval now ends exactly at the seam.',
        '모든 칸의 폭이 0.2 mm씩 늘어납니다. 이제 열 번째 칸이 이음매에서 정확히 끝납니다.'),4680,
        {captionAt:.86,title:tr('The grid reaches the seam','격자가 이음매에 맞아떨어집니다'),
          beats:[.16,.35,.5,.82].map((at,k)=>({at,nodes:splitRemainder(k),
            ...(k===3?{ease:'linear'}:{}),
            title:tr('Where do the extra 2 mm go?','남은 2 mm를 어떻게 나눌까요?')})),
          expect:[
            {target:'splitMeasure',at:[.35,.5],contains:'2'},
            {target:'splitQuotient',at:.35,visible:false},{target:'splitQuotient',at:.5,contains:'=0.2'},
            {target:'atLast',at:distributionAt,equals:t=>[1376+48*sharePhase(t),548]},
            {target:'seamDot1',at:distributionAt,equals:[1424,548]},
            {target:'portion4',anchor:'right',at:distributionAt,equals:t=>[800,317.5+230.5*sharePhase(t)]},
            ...[1,5,10].map(i=>({target:'portion'+(i-1),anchor:'right',at:.82,equals:[176+124.8*i,548]})),
            {target:'pitchValue',equals:5.2},{target:'residual',equals:0},
            {target:'atLast',distanceTo:'seamDot1',equals:0}
          ]}),
      stop(seamCondition(true),tr('This translation identifies the two copies. Interior triangle vertices still keep real-valued coordinates.',
        '이 평행이동으로 이음매의 두 복사본을 연결합니다. 내부 삼각형 정점의 좌표는 여전히 실수입니다.'),1050,
        {title:tr('A period of ten closes the loop','주기 10으로 닫히는 고리')})
    ]};

  // Intersections of the extracted contour with carrier edges. Keep the
  // contributing edge identity instead of welding points by screen distance.
  const cornerUV=[[3,1],[4,1],[4,2],[3,2]].map(([i,j])=>cell(i,j));
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross2=(a,b)=>a[0]*b[1]-a[1]*b[0];
  const perimeter=close(cornerUV);
  const intersections=perimeter.slice(1).flatMap((b,k)=>{
    const a=perimeter[k],v=sub(b,a);
    return [...edges.entries()].flatMap(([key,[c,e]])=>{
      const w=sub(e,c),denom=cross2(v,w);if(abs(denom)<1e-10)return [];
      const t=cross2(sub(c,a),w)/denom,q=cross2(sub(c,a),v)/denom;
      if(t<1e-8||t>1-1e-8||q<-1e-8||q>1+1e-8)return [];
      return [{k,key,t,p:a.map((s,j)=>s+t*v[j])}];
    }).sort((a,b)=>a.t-b.t);
  });
  check(new Set(intersections.map(e=>e.p.map(x=>x.toFixed(7)).join(','))).size===intersections.length,'Repeated boundary event');
  const minJac=Math.min(...faceList.map(([a,b,c])=>{
    const coord=([u,v])=>[u*n/W,v];
    return cross2(sub(coord(uv[b]),coord(uv[a])),sub(coord(uv[c]),coord(uv[a])))/
           cross2(sub(uv[b],uv[a]),sub(uv[c],uv[a]));
  }));
  check(minJac>0&&abs(minJac-n/W)<1e-10,'A UV triangle flipped');
  const cellP=cornerUV.map(p=>pixels(...p));
  const selected=(points=cellP,progress=0,special=false)=>[
    P('selected',close(points),coral,4,{fill:gold,opacity:.47}),
    P('perimeter',close(points),coral,7,{draw:progress}),
    points.map((p,j)=>marker('vertex'+j,p,special?11:8,teal)),
    marker('pen',points[0],special?12:9,coral,{follow:'perimeter'})
  ];
  const faceZoom=[260,688],z=3.62;
  const zoomP=([x,y])=>[faceZoom[0]+z*(x-cellP[0][0]),faceZoom[1]+z*(y-cellP[0][1])];
  const focusP=cellP.map(zoomP);
  function clipped([a,b]){
    // Clip an exact carrier edge to a local view around the marked cell.
    const lo=[136,176],hi=[832,764],d=sub(b,a);let t0=0,t1=1;
    for(let i=0;i<2;i++){
      if(abs(d[i])<1e-8){if(a[i]<lo[i]||a[i]>hi[i])return;continue}
      const t=(lo[i]-a[i])/d[i],r=(hi[i]-a[i])/d[i];
      t0=Math.max(t0,Math.min(t,r));t1=Math.min(t1,Math.max(t,r));
    }
    if(t1<=t0)return;
    return [t0,t1].map(t=>a.map((v,i)=>v+t*d[i]));
  }
  const localEdges=edgePath.map(e=>clipped(e.map(zoomP))).filter(Boolean);
  const local=(progress=0)=>[
    localEdges.map((e,i)=>L('edge'+i,...e,old,2.4,{opacity:.69})),
    selected(focusP,progress,true),
    intersections.map(({key,k,p},i)=>marker('crossing'+k+'-'+key,zoomP(pixels(...p)),5.5,ink)),
    note('cellLegend',931,252,tr('ONE UV CELL','UV 한 칸'),{fill:teal,tracking:2}),
    M('cellCoord',925,339,tex`[3,4]\times[1,2]`,49,ink),
    L('localRule',[930,415],[1480,415],quiet,2),
    marker('legendCorner',[946,482],10,teal),T('cornerLabel',978,482,tr('4 grid corners','격자 모서리점 4개'),29,ink),
    marker('legendEvent',[946,550],7,ink),T('edgeLabel',978,550,tr(intersections.length+' triangle-edge crossings','삼각형 변과 만나는 점 '+intersections.length+'개'),29,ink,{maxWidth:530}),
    progress===1&&M('jacobian',927,676,tex`\det J=\frac{10}{10.4}>0`,37,teal)
  ];
  const gridSelection=(p,alpha)=>[lattice(alpha),grid(spacing),selected(cellP,p)];
  // QEx, Ebke et al. (2013), §§4.3–5.2, Algorithms 4–6 and Fig. 2(a).
  // https://www.graphics.rwth-aachen.de/publication/204/ebck2013_1.pdf
  // https://github.com/hcebke/libQEx/blob/517dcaa0cc87646baa89e52cfc8e23766776f6d5/src/MeshExtractorT.cc#L1839-L1936
  // https://github.com/hcebke/libQEx/blob/517dcaa0cc87646baa89e52cfc8e23766776f6d5/src/MeshDecimatorT.hh#L116-L179
  // One regular port walk, with a second chart introduced purely as a
  // change of coordinates. The two damaged UV examples are separate tests.
  // This is a geometric demonstration of the cited rules, not a C++ run.
  const qexSteps=(()=>{
    const uvOf=([u,v])=>[u*n/W,v], [a,b]=cornerUV.map(uvOf);
    const hits=intersections.filter(e=>e.k===0),seam=hits[2], c=uvOf(seam.p);
    const loc=p=>zoomP(pixels(...p)), seamP=loc(seam.p);
    const g=([u,v])=>[2-v,u-3], d=sub(b,a), dg=sub(g(b),g(a));
    const same=(a,b)=>hypot(...sub(a,b))<1e-8;
    const inside=(f,p)=>f.every((v,i)=>cross2(sub(uv[f[(i+1)%3]],uv[v]),sub(p,uv[v]))>1e-10);
    const walk=[0,...hits.map(e=>e.t),1].slice(1).map((t,i)=>{
      const s=((hits[i-1]?.t??0)+t)/2;
      const p=cornerUV[0].map((v,j)=>mix(v,cornerUV[1][j],s));
      return faceList.findIndex(f=>inside(f,p));
    });
    check(walk.join()==='40,43,42,45,44'&&same(c,[3.75,1]),'Unexpected bottom-edge trace');
    check(same(d,[1,0])&&same(g(a),[1,0])&&same(g(b),[1,1])&&same(dg,[0,1]),'Bad chart transition');
    const [A,B,,D3]=focusP,w=B[0]-A[0],h=A[1]-D3[1],len=2*(w+h);
    const reached=[0,w,w+h,2*w+h,len].map(x=>x/len);
    const field=local(1).flat(Infinity).filter(o=>o&&/^(edge\d+|crossing|selected|vertex\d)/.test(o.id));
    // Clip each traversed face against a rectangular view. Each time a
    // port crosses a triangle edge, the next indexed triangle lights up.
    const crop=(ps,rect)=>rect.reduce((poly,[axis,k,bound])=>poly.flatMap((p,i)=>{
      const q=poly[(i+1)%poly.length];
      const from=k*(p[axis]-bound)<=0, to=k*(q[axis]-bound)<=0;
      if(from===to)return from?[p]:[];
      const t=(bound-p[axis])/(q[axis]-p[axis]);
      const mid=p.map((v,j)=>mix(v,q[j],t));
      return from?[p,mid]:[mid];
    }),ps);
    const triAt=(i,func,bounds)=>close(crop(faceList[walk[i]].map(j=>func(uv[j])),bounds));
    const stageClip=[[0,-1,136],[0,1,832],[1,-1,176],[1,1,764]];
    const chartClip=[[0,-1,2.91],[0,1,4.09],[1,-1,.62],[1,1,1.16]];
    const lit=(i,t)=>i===0||t>=hits[i-1].t-1e-8;
    const hub=[1195,422],at=(p,dir,r)=>p.map((x,j)=>x+r*dir[j]);
    const dirs=[[1,0],[0,1],[-1,0],[0,-1]]; // clockwise on the SVG stage
    const ports=(id,p,r,idx,options={})=>dirs.map((dir,i)=>L(id+i,at(p,dir,16),at(p,dir,r),
      i===idx?coral:teal,i===idx?6:4,{arrow:true,...options}));
    const label=v=>note('qeTitle',hub[0],211,v,{...mid,fill:teal,tracking:1.4,maxWidth:645});
    const eq=(id,y,v,fill=ink,size=37,opts={})=>M(id,hub[0],y,v,size,fill,{...mid,maxWidth:620,morph:false,...opts});
    const detail=(id,y,v,fill=muted)=>T(id,hub[0],y,v,27,fill,{...mid,maxWidth:600});
    const letters=(count=2)=>focusP.slice(0,count).map(([x,y],i)=>
      T('qeLetter'+i,x+[-53,53,53,-53][i],y+[47,47,-40,-40][i],'ABCD'[i],26,ink,{...mid,weight:780}));
    const base=(progress,slot=0,compare=false)=>[
      walk.map((id,i)=>P('qeFace'+id,triAt(i,loc,stageClip),teal,1.75,{
        fill:i===3&&compare?gold:teal,opacity:compare?([2,3].includes(i)?.38:0):
          slot>0||slot===-2?0:lit(i,progress/reached[1])?.17:0})),
      field.filter(o=>!o.id.startsWith('crossing')).map(o=>o.id==='selected'?{...o,opacity:.17}:o.id.startsWith('edge')?{...o,opacity:.42}:o),
      P('qePath',close(focusP),coral,7,{draw:progress}),
      field.filter(o=>o.id.startsWith('crossing')),
      slot>=0&&ring('qeRing',focusP[slot],23,teal,2.8),
      marker('qeHead',A,11,coral,{follow:'qePath'}),
      letters(slot>0||slot===-2?4:2)
    ];
    const seamLine=(active=true)=>[
      L('qeSeam',[seamP[0],184],[seamP[0],762],teal,4,{dash:'11 8',opacity:active?1:.5}),
      ring('qeCross',seamP,20,teal,3),
      active&&rect('qeSeamMask',seamP[0]-81,177,162,46,{rx:3,fill:paper}),
      active&&M('qeWhere',seamP[0],200,tex`u=3.75`,29,teal,mid)
    ];
    const launch=[
      base(0),ports('qeLocal',A,46,0),
      label(tr('ONE q-VERTEX   /   FOUR q-PORTS','일반 내부 정점   /   포트 네 개')),
      ports('qeArm',hub,112,0),marker('qeHub',hub,12,teal),
      ['+u','-v','-u','+v'].map((v,i)=>M('qeDir'+i,...at(hub,dirs[i],149),v,31,i===0?coral:muted,mid)),
      eq('qeSource',648,tex`a=\Phi(A)=(3,1),\quad d=(1,0)`),
      eq('qeTarget',723,tex`b=a+d=(4,1)`,coral)
    ];
    // The fixed surface lies on the left. On the right, both endpoints and
    // the intersection ticks rotate about the same chart-window center.
    const bar=(turned,progress,show=true)=>{
      const pose={angle:turned?-90:0,pivot:hub};
      const xy=(t,y=0)=>[hub[0]+296*(t-.5),hub[1]+y];
      const s=seam.t;
      return [
        base(progress*reached[1],-1),seamLine(),
        label(turned?tr('CHART 2   /   AFTER THE TURN','좌표계 2   /   회전한 뒤'):tr('CHART 1   /   EXTRA SEAM','좌표계 1   /   보조 이음매')),
        walk.map((id,i)=>P('qeDetail'+id,triAt(i,uvOf,chartClip).map(([u,v])=>xy(u-3,296*(1-v))),
          old,2.3,{...pose,fill:lit(i,progress)?pale:'$surface'})),
        L('qeBorder',xy(s,-93),xy(s,132),teal,4,{...pose,dash:'11 8'}),
        L('qeGuide',xy(0),xy(1),old,4,pose),
        L('qeArrow',xy(0),xy(progress),coral,6,{...pose,arrow:true}),
        ...[0,1].map(i=>marker('qeEnd'+i,xy(i),10,teal,pose)),
        hits.map(({t},i)=>marker('qeTickDot'+i,xy(t),6.5,ink,pose)),
        ring('qeTickRing',xy(s),18,teal,3,pose),
        marker('qeTip',xy(progress),10,coral,pose),
        show&&M('qeAxis',turned?1369:1195,turned?446:328,turned?tex`+v`:tex`+u`,34,coral,mid),
        eq('qeMap',649,tex`g(u,v)=(2-v,\,u-3)`,ink,36),
        show&&eq('qeEndpoints',723,turned?tex`g(a)=(1,0),\quad g(b)=(1,1)`:tex`a=(3,1),\quad b=(4,1)`,coral,35)
      ];
    };
    // In this copy, move only vertex 24 of triangle 45. Its base can first
    // vanish in UV and then change sign. The drawing uses actual face order.
    const seamIds=seam.key.split('-').map(Number);
    const unique=i=>faceList[walk[i]].find(v=>!seamIds.includes(v));
    const [lo,hi]=seamIds.map(i=>uvOf(uv[i])).sort((p,q)=>p[1]-q[1]);
    const l=uvOf(uv[unique(2)]),r=uvOf(uv[unique(3)]);
    const moved=k=>[mix(lo[0],r[0],k),r[1]];
    const area=k=>cross2(sub(hi,moved(k)),sub(lo,moved(k)));
    check(same(moved(0),lo)&&area(1)>0&&area(0)===0&&area(-.88)<0,'Bad fold test');
    const chart=p=>[1195+(p[0]-lo[0])*451,367-(p[1]-c[1])*451];
    const repair=(k,show=false,trace=0)=>{
      const t=(hi[1]-c[1])/(hi[1]-lo[1]), out=[mix(hi[0],moved(k)[0],t),c[1]];
      const root=chart(c),x=chart(out)[0], [x0,y0]=chart([mix(hi[0],l[0],t),c[1]]);
      const poly=(id,points,col,fill)=>[
        P(id+'Fill',close(points.map(chart)),col,1,{fill,opacity:fill===gold?.24:.72}),
        P(id,close(points.map(chart)),col,3.7)
      ];
      return [
        base(reached[1],-1,true),seamLine(false),
        label(tr('UV TEST   /   TWO INCIDENT TRIANGLES','UV 비교 실험   /   양쪽 삼각형')),
        ring('qeSample',seamP,61,coral,2.8,{dash:'7 7'}),
        M('qeFaceL',seamP[0]-68,741,tex`L`,29,ink,mid),
        M('qeFaceR',seamP[0]+68,741,tex`R`,29,ink,mid),
        poly('qeLeftFace',[l,lo,hi],teal,pale),
        poly('qeRightFace',[moved(k),hi,lo],coral,gold),
        L('qeHinge',chart(lo),chart(hi),teal,4),
        marker('qeFixed',chart(lo),10,teal),marker('qeMove',chart(moved(k)),10,coral),
        ring('qeZero',chart(lo),19,coral,3,{opacity:show&&k===0?1:0}),
        L('qeLevel',[914,y0],[1477,y0],muted,2,{dash:'8 7'}),
        L('qeApproach',[x0,y0],root,teal,6,{arrow:true}),
        k<0&&L('qeForward',[x0-110,y0-51],[x0+9,y0-51],teal,4.5,{arrow:true}),
        k<0&&M('qeBefore',x0-51,y0-88,tex`d`,30,teal,mid),
        show&&k<0&&L('qeReverse',[root[0]-12,y0+76],[root[0]-12-115*trace,y0+76],coral,4.5,{arrow:true}),
        show&&k<0&&M('qeAfter',root[0]-72,y0+108,tex`-d`,30,ink,mid),
        show&&k<0&&L('qeBack',root,[mix(root[0],x,trace),y0],coral,6,{arrow:true}),
        marker('qeAtFold',root,7,ink),
        show&&eq('qeDet',645,k===0?tex`\det J=0`:tex`\det J_{L}>0,\qquad\det J_{R}<0`,coral,36),
        show&&k===0&&detail('qeCase',719,tr('Both ends of one UV edge coincide','UV에서 한 변의 두 끝점이 겹칩니다')),
        show&&k<0&&eq('qeReverseRule',719,tex`(a,b)\gets(b,a),\qquad d\gets-d`,ink,36)
      ];
    };
    const corner=(i,turn=1)=>[
      base(reached[i],i),ports('qeB',focusP[i],45,turn?(4-i)%4:3-i),
      label(tr('SURFACE   /   CLOCKWISE PORT ORDER','표면   /   시계 방향 포트 순서')),
      ports('qeArm',hub,123,turn?(4-i)%4:3-i),
      marker('qeHub',hub,12,teal),
      T('qeLetterHub',hub[0]+42,hub[1]+40,'ABCD'[i],28,ink,{weight:760}),
      P('qeArc',range(31).map(j=>{
        const theta=PI*(3-i+j/30)/2;
        return at(hub,[cos(theta),sin(theta)],84);
      }),coral,4,{arrow:true,draw:turn}),
      turn>0&&eq('qeNext',642,[null,tex`-u\;\longrightarrow\;+v`,tex`-v\;\longrightarrow\;-u`,tex`+u\;\longrightarrow\;-v`][i],coral,42),
      turn>0&&detail('qeGo',720,tr('Take the next port to keep the face on the left','다음 포트를 고르면 면이 왼쪽에 남습니다'))
    ];
    const done=[local(1).slice(0,3),letters(4),
      label(tr('LOCAL COORDINATES   /   ORIGIN AT A','면의 국소 좌표   /   원점 A')),
      eq('qeOrder',328,tex`A\to B\to C\to D\to A`,ink,42),
      eq('qeSquare',451,tex`(0,0)\to(1,0)\to(1,1)\to(0,1)`,teal,33),
      L('localRule',[919,535],[1470,535],quiet,2),
      detail('qeEventCount',618,tr(intersections.length+' crossings on input edges','입력 삼각형의 변과 만난 점 '+intersections.length+'개')),
      detail('qeResultCount',702,tr('4 vertices and 4 edges on the output face','출력 면의 정점 4개와 모서리 4개'),coral)
    ];
    return [
      stop(launch,tr('A port records a direction and the triangle it enters. Here we follow the port from A toward B.',
        '포트에는 출발 방향과 진입할 삼각형을 기록합니다. A의 네 포트 중 B를 향하는 포트를 고릅니다.'),1650,
        {title:tr('Which direction does libQEx trace first?','libQEx는 격자점에서 어느 쪽으로 출발할까요?'),
        timeline:{tracks:[{target:range(4).map(i=>'qeArm'+i),from:200,to:750,stagger:125},{target:'qeTarget',from:1010,to:1550}]}}),
      stop(bar(false,seam.t),tr('For this example, add a chart seam at the third crossing. The point on the surface stays fixed.',
        '세 번째 교차점에 설명용 이음매를 둡니다. 좌표계가 달라져도 표면에서 만나는 점은 같습니다.'),2150,
        {title:tr('The trace reaches a chart seam','삼각형을 따라가다 이음매를 만나면'),captionAt:.79,
        beats:[{at:.33,nodes:bar(false,0)},...hits.slice(0,2).map(e=>({at:.33+.67*e.t/seam.t,nodes:bar(false,e.t),ease:'linear'}))],ease:'linear'}),
      stop(bar(true,1),tr('Transform both endpoints. The trace crosses four input edges and still gives one edge from A to B.',
        '양 끝점을 함께 변환합니다. 입력 삼각형의 변 네 개를 건너도 A와 B를 잇는 모서리는 하나입니다.'),2800,
        {title:tr('The axes turn 90° at the seam','이음매에서 좌표축이 90° 돌아갑니다'),captionAt:.8,
         beats:[{at:.46,nodes:bar(true,seam.t,false)},{at:.62,nodes:bar(true,seam.t)},
           {at:.86,nodes:bar(true,hits[3].t),ease:'linear'}],ease:'out'}),
      stop(repair(0,true),tr('libQEx tries to collapse zero-length UV edges during preprocessing when the mesh connectivity allows it.',
        'libQEx는 전처리에서 UV 길이가 0인 변을 찾고, 메시의 연결 구조가 허용하면 두 끝점을 합칩니다.'),2600,
        {title:tr('What if a UV edge shrinks to a point?','UV에서 한 변이 점으로 줄어들면 어떨까요?'),captionAt:.8,
         beats:[{at:.33,nodes:repair(1)},{at:.76,nodes:repair(0)}]}),
      stop(repair(-.88,true,1),tr('When the orientation changes across the shared edge, swap the trace endpoints to follow the fold.',
        '공유 변을 건너며 면적의 부호가 바뀌면 추적 선분의 양 끝점을 맞바꿔 접힌 부분을 따라갑니다.'),2400,
        {title:tr('A flip reverses the tracing direction','삼각형이 뒤집히면 추적 방향도 바뀝니다'),captionAt:.79,
         beats:[{at:.54,nodes:repair(-.88)},{at:.64,nodes:repair(-.88,true,0)}]}),
      stop(corner(1),tr('Back on the original cell, B’s opposite port points to A. Its clockwise successor leads to C.',
        '원래 칸으로 돌아오면 B의 도착 포트는 A를 향합니다. 시계 방향으로 다음 포트를 고르면 C로 향합니다.'),2050,
        {title:tr('Which port continues the face at B?','B에서 어느 포트로 나가야 면을 따라갈까요?'),
         beats:[{at:.54,nodes:corner(1,0)}]}),
      stop(done,tr('Return to A and express all four corners in the same chart. With A at the origin, they form a unit square.',
        'A로 돌아와 네 꼭짓점을 같은 좌표계에서 읽습니다. A를 원점에 놓으면 단위 정사각형이 보입니다.'),3450,
        {title:tr('Four connections close the face','모서리 네 개가 사각형을 이룹니다'),captionAt:.83,
         beats:[{at:.27,nodes:corner(2)},{at:.54,nodes:corner(3)},{at:.81,nodes:base(1,-2)}]})
    ];
  })();

  const fold=(k)=>[model(k,true),markers(k,true)];
  const extracted={id:'extraction',eyebrow:heading(10,'QUAD EXTRACTION','사각형 추출'),
    title:tr('Which points become vertices?','어떤 점이 새 정점이 될까요?'),steps:[
      stop(gridSelection(0,.72),tr('Choose one unit square. Its four corners occur where two integer lines meet.',
        '단위 정사각형 하나를 고릅니다. 두 정수 격자선이 만나는 곳이 네 꼭짓점입니다.'),1350,
        {transition:'dissolve',transitionReason:'Return from the separate 32-face solver trace to the unrolled cylinder.'}),
      stop(local(),tr('The small dots record which triangle edges the contour crosses. They do not split the quad.',
        '작은 점들은 경계가 어느 삼각형의 변을 지나는지 기록합니다. 이 점에서 사각형을 나누지는 않습니다.'),1550,
        {title:tr('One cell crosses several triangles','여러 삼각형을 가로지르는 한 칸')}),
      stop(local(1),tr('This boundary closes once around a disk. The map preserves orientation on every triangle in this example.',
        '한 바퀴를 돌면 경계가 닫히고 내부는 원판 하나가 됩니다. 이 예제에서는 모든 삼각형의 방향이 보존됩니다.'),3050,
        {title:tr('Trace the boundary and check its orientation','경계를 따라가며 방향을 확인하면'),
         captionAt:.81,timeline:{cues:{close:2310},tracks:[{target:'perimeter',channel:'draw',from:80,to:'close',ease:'linear'},
           {target:'jacobian',from:'close',to:'end'}]}}),
      ...qexSteps,
      stop(gridSelection(1,.12),tr('Repeat the same test for every cell. The original triangle edges can now recede.',
        '모든 칸에 같은 검사를 적용합니다. 이제 입력 삼각형의 변을 지워도 새 연결이 남습니다.'),1500,
        {title:tr('One chart contains forty cells','한 좌표 영역에서 얻은 마흔 칸')}),
      stop([stitch(),rolledNotes(true)],tr('The highlighted corners return to the surface. Straight edges connect them to form the output face.',
        '표시한 꼭짓점을 원래 표면으로 옮깁니다. 이 점들을 직선으로 이으면 출력 사각형이 됩니다.'),3900,
        {title:tr('The last edge meets the first','마지막 모서리가 처음과 만납니다'),captionAt:.83,ease:'out',
         beats:[0,.08,.30,.53,.75,.93,1].map((k,i)=>({
            at:[.14,.25,.4,.55,.70,.82,.90][i],ease:i===1?'in':i===6?'out':'linear',nodes:i?fold(k):
              [fold(0),selected(cellP,1),grid(spacing)]
         }))})
    ]};


  // A second experiment changes the topology. Weld only equal cube
  // coordinates, and preserve every face through radial rounding.
  const cubePoints=[],cubeIds=new Map(),cubeFaces=[],div=5;
  for(let axis=0;axis<3;axis++) for(const sign of [-1,1]){
    const ids=[];
    for(let j=0;j<=div;j++)for(let i=0;i<=div;i++){
      const p=[0,0,0];p[axis]=sign*div;
      p[(axis+1)%3]=sign*(2*i-div);p[(axis+2)%3]=2*j-div;
      const key=p.join(',');
      if(!cubeIds.has(key))cubeIds.set(key,cubePoints.push(p.map(x=>x/div))-1);
      ids.push(cubeIds.get(key));
    }
    cubeFaces.push(...tiles(div,div).map(f=>f.map(j=>ids[j])));
  }
  const neighbours=cubePoints.map(()=>new Set());
  cubeFaces.forEach(f=>f.forEach((a,i)=>{const b=f[(i+1)%4];neighbours[a].add(b);neighbours[b].add(a)}));
  const exceptional=range(cubePoints.length).filter(i=>neighbours[i].size!==4);
  const indexTotal=sum(neighbours.map(e=>(4-e.size)/4));
  check(exceptional.length===8&&indexTotal===2,'Cube index test');
  const cubeView=(rounded)=> {
    const p=cubePoints.map(v=>v.map(x=>x*(rounded?1.40/hypot(...v):1)));
    return view3d('closed',65,153,766,612,{interactive:true,label:'A subdivided cube with eight exceptional vertices',
      camera:{yaw:rounded?58:29,pitch:rounded?18:26,distance:rounded?5.75:6.6,fov:33,target:[0,0,0]},
      objects:[surface('cube',p,cubeFaces,body,darkEdge,2.3),
        exceptional.map(i=>sphere3d('corner'+i,p[i],.073,{color:orange}))]
    });
  };
  const sphereScene=(rounded)=>[
    cubeView(rounded),
    note('cubeDesc',880,249,rounded?tr('TOTAL INDEX','지표의 합'):tr('AT EACH CORNER','각 꼭짓점에서'),{fill:teal}),
    M('indexTerm',875,354,rounded?tex`\sum_v I_v=8\cdot\frac14=2`:tex`I_v=\frac{4-3}{4}=\frac14`,53,ink,{maxWidth:620,morph:false}),
    L('cubeRule',[880,463],[1480,463],quiet,2),
    T('cubeDetail',880,553,rounded?tr('Rounding moves the vertices.\nThe same eight still have valence 3.','둥글게 펴도 연결 관계는 같습니다.\n여덟 꼭짓점의 차수는 여전히 3입니다.'):
       tr('Three edges meet at a corner.\nEvery other vertex has four.','꼭짓점에는 모서리 세 개가 모이고\n다른 정점에는 네 개가 모입니다.'),30,muted,{lineHeight:47,maxWidth:650}),
    M('gauss',878,695,rounded?tex`\sum_v I_v=V-E+F=\chi(M)`:tex`I_v=\frac{4-\operatorname{val}(v)}{4}`,36,teal,{maxWidth:630,morph:false}),
    T('orbit',446,770,tr('Drag to rotate   ·   Double-click to reset','드래그로 회전   ·   더블클릭으로 복원'),21,muted,mid)
  ];
  const topology={id:'topology',eyebrow:heading(11,'CLOSED SURFACES','닫힌 표면'),title:tr('Can every vertex have four edges?','모든 정점에 모서리가 네 개씩 모일까요?'),steps:[
    {duration:1320,transition:'dissolve',transitionReason:'Replace the annulus with a closed genus-zero mesh to test the topological constraint.',
      nodes:sphereScene(false),caption:tr('A closed cube has eight exceptional corners, even after we subdivide its faces.',
        '정육면체의 면을 더 잘게 나눠도 원래의 여덟 꼭짓점은 특이점으로 남습니다.')},
    stop(sphereScene(true),tr('On a closed all-quad sphere the indices must sum to two. Other arrangements can give the same total.',
        '사각형으로만 이뤄진 구면에서 지표의 합은 항상 2입니다. 같은 합을 만드는 특이점 배치는 여러 가지입니다.'),2550,
      {title:tr('Eight corners survive the rounding','구면에 남은 여덟 꼭짓점'),
       timeline:{cues:{rounded:1720},tracks:[{target:'closed',channel:'morph',from:100,to:'rounded'},
         {target:'closed',channel:'objects',from:100,to:'rounded'},{target:'closed',channel:'camera',from:0,to:2350},
         {target:['indexTerm','gauss','cubeDetail','cubeDesc'],from:970,to:2290}]}})
  ]};
  const recall=out=>[
    arm(true,{opacity:out?0:1}),arm(false,{opacity:out?1:0}),coverMarks(out?1:0,out),
    note('credit',88,94,tr('ARMADILLO    /    HWAN HEO','아르마딜로    /    HWAN HEO'),{fill:teal,weight:700,tracking:2.3}),
    T('returnTitle',85,296,out?tr('A loop that\ncloses','한 바퀴 돌아\n이어지는 선'):tr('A direction\non each face','면마다 새긴\n격자 방향'),
      81,ink,{weight:780,lineHeight:112,tracking:-3,maxWidth:650}),
    L('coverRule',[89,458],[202,458],coral,6),
    T('returnText',88,570,out?tr('A quarter-turn and an integer shift\nkeep the grid aligned. Follow its\nedges around the arm.','90° 단위 회전과 정수 이동으로\n격자를 맞추면 모서리가 이음매를 넘어\n팔을 따라 이어집니다.'):
      tr('Crosses guide the edges.\nCoordinates set their spacing\nand their positions.','십자장이 모서리의 방향을 안내합니다.\n좌표를 풀면 격자의 간격과 위치가\n정해집니다.'),33,muted,{lineHeight:49,maxWidth:650}),
    T('source',88,798,tr('Figures from “Quad Remeshing” by Hwan Heo','그림 출처   Hwan Heo의 「Quad Remeshing」'),21,muted,{maxWidth:655})
  ];
  const outro={id:'result',bare:true,title:tr('Back to the arm','다시 팔로 돌아오면'),steps:[
    {duration:1320,transition:'dissolve',transitionReason:'Return to the article’s Armadillo result. The cube has no point correspondence with this dataset.',nodes:recall(false)},
    {nodes:recall(true),duration:2800,timeline:{cues:{mesh:1390,loop:2420},tracks:[
      {target:['fieldPhoto','quadPhoto'],channel:'opacity',from:180,to:'mesh'},
      {target:'armFocus',from:'mesh',to:1880},{target:'armTip',channel:'opacity',from:1450,to:1680},
      {target:'armGuide',channel:'draw',from:1580,to:'loop'}]}}
  ]};

  // A 75° fan with nonzero curvature AND nonzero matching residuals.
  // All geometric angles in this chapter are positive counterclockwise.
  const transportChapters=(()=>{
    const blueFace='#c1dbdd',greenFace='#a7d9cf';
    appearance[blueFace]=['#d5ebeb','#c4e0df'];
    appearance[greenFace]=['#a1d8d1','#99d4c8'];
    const rad=PI/180, degrees=a=>a/rad, c=a=>cos(rad*a), s=a=>sin(rad*a);
    const wrap=a=>a-90*Math.ceil((a-45)/90);
    const near=(x,y)=>abs(x-y)<1e-7;
    const beta=75, sides=4, defect=360-sides*beta;
    const frameF=120, frameG=155, phi=frameG-frameF;
    const thF=30, thG=92.5, turn=thF-phi, chosen=thG-90;
    const delta=wrap(thG-turn), theta=frameF+thF, start=90-beta;
    const total=sides*delta+defect, winding=round(4*total/360);
    check(near(delta,7.5)&&near(chosen-turn,delta)&&near(total,90)&&winding===1,
      'Expected the nearest branch to return one quarter-turn ahead');
    const add=(p,q)=>p.map((v,i)=>v+q[i]),mul=(p,k)=>p.map(v=>k*v);
    const dot=(x,y)=>sum(x.map((v,i)=>v*y[i]));
    const diff=(p,q)=>add(p,mul(q,-1));
    const pol=(origin,r,a)=>add(origin,[r*c(a),-r*s(a)]);
    const circleArc=(p,r,a,b,steps=64)=>range(steps+1).map(i=>pol(p,r,mix(a,b,i/steps)));
    const vec=(id,p,r,a,colour,w=5,o={})=>L(id,p,[p[0]+r,p[1]],colour,w,
      {angle:-a,pivot:p,arrow:true,...o});
    const dotOn=(id,p,r,a,colour,size=9,o={})=>marker(id,[p[0]+r,p[1]],size,colour,
      {pivot:p,angle:-a,...o});
    const axes=(id,p,r,a,w=4)=>[0,1].map(i=>L(id+i,[p[0]-r,p[1]],[p[0]+r,p[1]],teal,w,
      {pivot:p,angle:-a-i*90}));
    const eq=(id,y,e,size=37,paint=ink,o={})=>M('pt'+id,941,y,e,size,paint,{maxWidth:580,morph:false,...o});
    const info=(id,y,v,o={})=>T('pt'+id,942,y,v,27,muted,{maxWidth:562,lineHeight:40,...o});
    const key=(id,y,v)=>note('pt'+id,942,y,v,{fill:teal,tracking:1.7,maxWidth:570});
    const divider=(y=466)=>L('ptRule',[941,y],[1498,y],quiet,2);

    // The four rays of a square pyramid have unit length. Neighbouring
    // rays have dot product cos(beta). Reduce their height continuously
    // and open the azimuthal step to preserve that same intrinsic angle.
    const unitRay=(i,k)=>{
      const h=k*Math.sqrt(c(beta)),r=Math.sqrt(1-h*h);
      const step=degrees(Math.acos((c(beta)-h*h)/(r*r)));
      const a=90+(i-1)*step;
      return [r*c(a),r*s(a),-h];
    };
    const crease=degrees(Math.acos((1-c(beta))/(1+c(beta))));
    const normals=([a,b,d],[e,f,g])=>[b*g-d*f,d*e-a*g,a*f-b*e];
    const norm=p=>mul(p,1/hypot(...p));
    const pyramidNormals=[0,1].map(i=>norm(normals(unitRay(i,1),unitRay(i+1,1))));
    check(near(degrees(Math.acos(dot(...pyramidNormals))),crease),'Wrong hinge angle');
    check(hypot(...diff(unitRay(4,1),unitRay(0,1)))<1e-8,'Cone seam must coincide');
    const radius3=3.5,pivot3=[0,-radius3/2,0],D=112,
      box=[57,164,858,614],pc=[box[0]+box[2]/2,box[1]+box[3]/2],
      fov=32,distance=box[3]/(2*D*tan(fov*rad/2));
    const vertex=(j,k=0)=>add(pivot3,mul(unitRay(j,k),radius3));
    const center3=i=>mul(add(pivot3,add(vertex(i),vertex(i+1))),1/3);
    const anchor3=(i,angle,d,z=.024)=>add(center3(i),[d*c(angle),d*s(angle),z]);
    // Planar arrows share a rigid Y-axis rotation with the entire face.
    // No interpolation between unrelated projected screen positions.
    const blade=(id,i,a,size,w,color,rotation,z=.024)=>{
      const point=(x,y)=>add(anchor3(i,a,x,z),[-y*s(a),y*c(a),0]);
      const l=size-w*4.6;
      return {...surface(id,[point(0,-w/2),point(l,-w/2),point(l,w/2),point(0,w/2),
        point(l,-w*1.76),point(size,0),point(l,w*1.76)],[[0,1,2,3],[4,5,6]],color),rotation};
    };
    function folded(t) {
      const objects=[0,1].flatMap(i=>{
        const rotation=[0,i===0?crease*t:0,0];
        return [
          {...surface('patch'+i,[pivot3,vertex(i),vertex(i+1)],[[0,1,2]],i?greenFace:blueFace,darkEdge,2.6),rotation},
          blade('basis'+i,i,i?frameG:frameF,.80,.043,darkEdge,rotation),
          blade('dir'+i,i,i?frameG+thG:theta,.75,.059,orange,rotation,.036)
        ];
      });
      const camera={yaw:10*t,pitch:28*t,roll:-11*t,fov,distance:distance+.24*t,target:[-.28*t,.14*t,-.65*t]};
      return view3d('ptHinge',...box,{label:'Unfold two adjacent faces',interactive:t===1,camera,objects});
    }
    const fp=folded(0);
    const projected=p=>project3d(fp,p);
    const apex=projected(pivot3),joint=projected(vertex(1)),a0=projected(center3(0)),a1=projected(center3(1));
    const readout=(flat)=>[
      key('kicker',246,tr('TWO LOCAL FRAMES','두 면의 국소 좌표계')),
      eq('theta0',329,tex`\theta_f=30^\circ`,42,coral),
      eq('theta1',407,tex`\theta_g=92.5^\circ`,42,coral),
      divider(478),
      flat?eq('phi',558,tex`\varphi=\angle(b_f,b_g)=35^\circ`,36,teal):
        info('meaning',572,tr('Each dark arrow sets the zero angle\nfor its own triangle.','짙은 화살표가 각 삼각형에서\n각도를 재는 기준입니다.')),
      flat?info('meaning',660,tr('Even on the plane, the two zero\ndirections differ.','평면에 펼쳐도 두 면의 기준 방향은\n서로 다릅니다.')):
        info('angleHelp',692,tr('Orange marks a chosen branch.','주황색은 선택한 가지입니다.'),{fill:coral})
    ];
    const flatNames=[0,1].map(i=>{
      const p=i?a1:a0, pos=[p[0]+(i?-103:103),p[1]+41];
      return M('ptName'+i,...pos,i?'g':'f',36,ink,mid);
    });
    const triShape=(j,p,R)=>P('ptFace'+j,close([p,pol(p,R,start+j*beta),pol(p,R,start+(j+1)*beta)]),
      old,2.6,{fill:j%2?pale:'$surface'});
    const twoFaces=()=>[triShape(0,apex,D*radius3),triShape(1,apex,D*radius3),
      L('ptHingeLine',apex,joint,ink,3.3),flatNames];
    const baseArrows=(move)=>[
      vec('ptBaseF',a0,.80*D,frameF,muted,4.4),vec('ptBaseG',a1,.80*D,frameG,muted,4.4),
      vec('ptChosenF',a0,.75*D,theta,coral,5.4,{opacity:move?.34:1}),
      vec('ptObservedG',a1,.75*D,frameG+thG,teal,5.4),
      vec('ptCargo',move?a1:a0,.75*D,theta,coral,5.2),
      L('ptZeroGhost',move?a1:a0,pol(move?a1:a0,.94*D,frameF),muted,2.8,{dash:'6 6'}),
      move&&P('ptPhiArc',circleArc(a1,71,frameF,frameG),teal,3.5,{delay:.67}),
      move&&M('ptAngleDiff',...pol(a1,143,136),tex`\varphi`,29,teal,{...mid,delay:.68}),
      marker('ptTailF',a0,6,ink),marker('ptTailG',a1,6,ink)
    ];
    const frameView=[folded(0),flatNames,readout(true)];
    const transport=stop([twoFaces(),baseArrows(true),
        key('kicker',229,tr('PARALLEL TRANSPORT','평행이동')),
        eq('phi',305,tex`\varphi=+35^\circ`,37,teal),
        eq('law',401,tex`\mathcal T_{f\to g}(\theta_f)=\theta_f-\varphi`,38),
        divider(478),eq('sub',560,tex`30^\circ-35^\circ=-5^\circ`,42,coral),
        info('meaning',666,tr('The orange arrow kept its direction.\nIts new reference axis turned.','주황색 화살표는 같은 방향을 유지합니다.\n각도를 재는 기준축이 바뀌었습니다.'))],
      tr('Slide the arrow across the unfolded edge. A counterclockwise frame change subtracts from the measured angle.',
         '펼친 면에서 화살표를 평행하게 옮깁니다. 기준축이 반시계로 돈 만큼 측정 각도는 작아집니다.'),2440,
      {title:tr('Read the same arrow in the next frame','같은 화살표를 이웃 면의 기준으로 읽으면'),
        beats:[{at:.29,nodes:[{...fp,opacity:.1},twoFaces(),baseArrows(false),readout(true)]}],
        timeline:{tracks:[{target:['ptCargo','ptZeroGhost'],from:35,to:1340},{target:'ptsub',from:1130,to:'end'}]}}
    );
    // The local compass is rebased so that b_g points along the screen's x axis.
    const dialO=[450,465],r=202;
    // Put the compass around the two arrows before changing coordinates.
    // The frame, observed branch and cargo turn together about one pivot.
    const compass=(p,size,basis,selected)=>[
      ring('ptCompass',p,size,quiet,3),
      range(36).map(j=>L('ptGraduation'+j,pol(p,size+7,j*10),pol(p,size+(j%9?14:23),j*10),old,2,
        {pivot:p,angle:-basis})),
      vec('ptBaseG',p,size+58,basis,muted,2.8,{dash:'7 7'}),
      axes('ptCompassCross',p,size,basis+chosen,5.5),
      vec('ptCargo',p,size-9,basis+turn,coral,5.5),
      dotOn('ptChoice',p,size,basis+selected,teal,12),
      C('ptLocalOrigin',p,8,ink)
    ];
    const localFrame=[
      compass(a1,.75*D,frameG,thG),
      transport.nodes.flat(Infinity).filter(node=>['ptkicker','ptphi','ptlaw','ptRule','ptsub','ptmeaning'].includes(node?.id))
    ];
    const compare=(lifted,phase=false)=>{
      const selected=lifted?chosen:thG;
      return [
        compass(dialO,r,0,selected),
        M('ptBasisKey',748,466,'b_g',32,muted,mid),
        P('ptResidualArc',circleArc(dialO,r*.70,turn,thG),coral,5,{draw:(selected-turn)/(thG-turn)}),
        M('ptCompassReading',450,752,lifted?tex`\delta=+7.5^\circ`:tex`92.5^\circ-(-5^\circ)=97.5^\circ`,35,coral,{...mid,morph:false}),
        phase?[
          key('kicker',239,tr('FOURFOLD PHASE','네 배 각도의 위상')),
          eq('unit',329,tex`z_f=e^{4i\theta_f},\quad z_g=e^{4i\theta_g}`,36),
          eq('z',433,tex`\widehat z_f=e^{-4i\varphi} z_f`,41,coral),
          divider(502),
          eq('q',582,tex`z_g\,\overline{\widehat z_f}=e^{4i\delta}=e^{i\,30^\circ}`,38,teal),
          eq('q2',697,tex`\delta=\tfrac14\arg(z_g\,\overline{\widehat z_f})`,35)
        ]:[
          key('kicker',228,lifted?tr('NEAREST BRANCH','가장 가까운 가지'):tr('RAW DIFFERENCE','두 각도의 차이')),
          eq('expected',312,tex`\mathcal T_{f\to g}(\theta_f)=-5^\circ`,38,coral),
          eq('actual',411,lifted?tex`92.5^\circ-90^\circ=2.5^\circ`:tex`\theta_g=92.5^\circ`,38,teal),
          divider(476),
          lifted?eq('wrap',566,tex`\delta=\operatorname{wrap}_{90^\circ}(97.5^\circ)`,36):info('question',568,tr('The green dot is one of four\nways to label the same cross.','초록 점은 같은 십자를 나타내는\n네 가지 선택 중 하나입니다.')),
          lifted?eq('range',685,tex`-45^\circ<\delta\leq45^\circ`,35):info('rangeText',698,tr('Which arm is closest to orange?','주황색에 가장 가까운 가지는 무엇일까요?'),{fill:ink})
        ]
      ];
    };
    const hinge={id:'transport',eyebrow:heading(3,'PARALLEL TRANSPORT','곡면 위의 평행이동'),
      title:tr('What changes across a fold?','접힌 모서리를 건너면 무엇이 바뀔까요?'),steps:[
      {duration:1250,transition:'dissolve',transitionReason:'Replace the flat sleeve with two adjacent sides of a square pyramid.',
        nodes:[folded(1),readout(false),T('ptLeft',275,751,tr('Left face   $g$','왼쪽 면   $g$'),25,muted,{...mid,inlineMath:true}),
          T('ptRight',679,751,tr('Right face   $f$','오른쪽 면   $f$'),25,muted,{...mid,inlineMath:true})],
        caption:tr('Two triangles meet along a hinge. Each angle is measured in the plane of its own face.',
          '두 삼각형이 모서리 하나를 공유합니다. 각도는 각 삼각형의 평면에서 측정합니다.')},
      stop(frameView,tr('Unfold the right face about the shared edge, carrying both arrows with it.',
        '공유 모서리를 회전축으로 삼아 오른쪽 면과 두 화살표를 함께 펼칩니다.'),2400,
        {title:tr('Unfold the two tangent planes','두 접평면을 나란히 펼치면'),
         timeline:{tracks:[{target:'ptHinge',channel:'objects',from:120,to:1760},
           {target:'ptHinge',channel:'camera',from:0,to:1980},{target:['ptName0','ptName1','ptphi'],from:1500,to:'end'}]}}),
      transport,
      stop(compare(false),tr('Use the left face as the reference. The recorded branch sits 97.5° from the transported arrow.',
          '왼쪽 면의 기준축을 수평으로 놓습니다. 기록된 가지와 옮긴 화살표의 각도 차이는 97.5°입니다.'),1850,
        {title:tr('Four labels describe one cross','한 십자에 붙일 수 있는 네 가지 이름'),
         beats:[{at:.30,nodes:localFrame,timeline:{tracks:[
           {target:['ptCompass','ptCompassCross0','ptCompassCross1','ptChoice','ptLocalOrigin'],from:50,to:500}
         ]}}],timeline:{tracks:[
           {target:['ptkicker','ptphi','ptlaw','ptsub','ptmeaning'],to:720},
           {target:['ptexpected','ptactual','ptquestion','ptrangeText'],from:475,to:1140},
           {target:['ptResidualArc','ptCompassReading'],from:885,to:'end'}
         ]},captionAt:.83}),
      stop(compare(true),tr('Choose the nearest arm. Branch lifting repeats this choice from face to face.',
          '가장 가까운 가지를 고릅니다. 면을 건널 때마다 이렇게 한 가지를 추적하는 과정을 브랜치 리프팅이라고 합니다.'),1870,
        {title:tr('The actual mismatch is only 7.5°','가장 가까운 가지와의 차이는 7.5°입니다'),
          timeline:{tracks:[{target:['ptChoice','ptResidualArc'],from:60,to:1280},
            {target:['ptactual','ptwrap','ptrange','ptCompassReading'],from:740,to:'end'}]}}),
      stop(compare(true,true),tr('Transport the fourfold phase, then divide the relative phase angle by four to recover the same mismatch.',
        '네 배로 저장한 위상도 기준축에 맞춰 옮깁니다. 두 위상의 차이를 4로 나누면 같은 잔차를 얻습니다.'),1250,
        {title:tr('The fourfold phase gives the same answer','네 배 각도의 위상으로도 같은 잔차를 구합니다')})
    ]};


    // Frame directions in the developed chart. The last copy of f is
    // rotated by -defect. Nearest-branch matching must recover the same
    // 7.5° on all four edges, including the transition across the cut.
    const directions=range(4).map(i=>theta+i*delta);
    const tangents=[...directions,theta-defect];
    const residuals=range(4).map(i=>wrap(tangents[i+1]-tangents[i]));
    check(residuals.every(d=>near(d,delta))&&near(sum(residuals),30),'Closing edge mismatch');
    const fanOrigin=[463,475],R=290,routeR=198,sampleR=142,seq=range(sides);
    const spoke=i=>start+beta*i,midRay=i=>spoke(i)+beta/2;
    const facePoint=i=>pol(fanOrigin,sampleR,midRay(i));
    const coneScale=R/2,conew=790,coneh=624,coneFov=34;
    const coneDistance=coneh/(2*coneScale*tan(coneFov*rad/2));
    function cone(k){
      const items=seq.flatMap(i=>{
        const a=unitRay(i,k),b=unitRay(i+1,k);
        check(near(dot(a,b),c(beta)),'Intrinsic sector angle drift');
        const e=mul(diff(b,mul(a,c(beta))),1/s(beta)),normal=norm(normals(a,b));
        const direction=t=>add(mul(a,c(t-spoke(i))),mul(e,s(t-spoke(i))));
        const offset=add(mul(direction(midRay(i)),sampleR/coneScale),mul(normal,.014));
        const strip=(j,angle)=>{
          const point=(x,y)=>add(offset,add(mul(direction(angle),x/coneScale),mul(direction(angle+90),y/coneScale)));
          return surface('compass'+i+j,[point(-39,-2.5),point(39,-2.5),point(39,2.5),point(-39,2.5)],
            [[0,1,2,3]],darkEdge)
        };
        return [surface('face'+i,[[0,0,0],mul(a,2),mul(b,2)],[[0,1,2]],i%2?greenFace:blueFace,darkEdge,2.5),
          strip(0,directions[i]),strip(1,directions[i]+90),
          sphere3d('tip'+i,add(offset,mul(direction(directions[i]),39/coneScale)),.055,{color:orange})];
      });
      return view3d('ptPyramid',fanOrigin[0]-conew/2,fanOrigin[1]-coneh/2,conew,coneh,
        {label:'Four sectors of a square pyramid',interactive:k===1,
          camera:{yaw:-13*k,pitch:26*k,roll:-14*k,fov:coneFov,distance:coneDistance-.35*k,target:[0,0,-.64*k]},
          objects:items});
    }
    const projection=cone(0);
    for(const i of seq){
      const v=project3d(projection,mul(unitRay(i,0),2));
      check(hypot(...diff(v,pol(fanOrigin,R,spoke(i))))<1e-6,'Fan projection mismatch');
    }
    const seamAt=(j,r=R)=>pol(fanOrigin,r,spoke(j));
    const seamLines=(width=4.5)=>[0,sides].map(j=>L('ptSeam'+j,fanOrigin,seamAt(j),coral,width));
    const fan=(marked=4,width=4.5)=>[
      seq.map(i=>triShape(i,fanOrigin,R)),
      seq.map(i=>[
        axes(i===1?'ptCompassCross':'ptFanCross'+i+'_',facePoint(i),39,directions[i],4.8),
        dotOn(i===1?'ptChoice':'ptFanDot'+i,facePoint(i),39,directions[i],coral,7,
          {opacity:marked>i?1:.1})
      ]),
      marker('ptPeak',fanOrigin,8,ink),
      seamLines(width)
    ];
    const geometryText=(open)=>[
      key('kicker',239,open?tr('ANGLE DEFECT','각 결손'):tr('SQUARE PYRAMID','사각뿔')),
      eq('angles',335,tex`\beta_1=\cdots=\beta_4=75^\circ`,36),
      eq('sum',430,tex`\sum_f\beta_f=300^\circ`,38),
      divider(508),
      open?eq('gap',592,tex`\Omega=360^\circ-300^\circ=60^\circ`,35,coral):
        info('coneText',600,tr('Four congruent triangles meet\nat the apex of this pyramid.','합동인 네 삼각형이 사각뿔의\n꼭짓점에서 만납니다.')),
      open&&info('holonomy',704,tr('This rotation comes from curvature.','이 회전은 표면의 곡률에서 나옵니다.'))
    ];
    const gap=()=>[
      P('ptDefect',circleArc(fanOrigin,100,spoke(4),spoke(0)+360),coral,3.6),
      M('ptGapText',...pol(fanOrigin,145,-15),tex`60^\circ`,30,coral,mid)
    ];
    const stagePyramid=stop([cone(1),geometryText(false)],
      tr('Fold four 75° sectors around a common vertex. The two outer edges meet on the pyramid.',
        '꼭짓점을 공유하는 75°짜리 네 면을 접으면 양 끝 모서리가 사각뿔 위에서 만납니다.'),3600,
      {beats:[
        {at:.28,nodes:[fan(),geometryText(false)]},
        {at:.39,nodes:[projection,fan(),geometryText(false)]},
        ...[.32,.62,.84].map((k,i)=>({at:[.55,.70,.84][i],ease:i?'linear':'in',nodes:[cone(k),geometryText(false)]}))
      ],ease:'out'});
    const openFan=stop([fan(),gap(),geometryText(true)],tr(
      'A parallel vector returns rotated by the missing angle. This net rotation is the holonomy of the surface.',
      '벡터를 한 바퀴 평행이동하면 비어 있는 각만큼 돌아옵니다. 이 회전이 표면의 홀로노미입니다.'),3150,
      {title:tr('The unfolded fan leaves a gap','옆면을 펼치면 틈이 남습니다'),captionAt:.79,
       beats:[.85,.61,.34,0].map((k,i)=>({at:[.18,.38,.58,.79][i],ease:['in','linear','linear','out'][i],
          nodes:[cone(k),geometryText(false)]}))});
    const dialAt=[1210,447],gaugeR=151;
    const route=circleArc(fanOrigin,routeR,spoke(0),spoke(sides),200);
    const walk=(distance,count,closeGap=false)=>{
      const rot=count*delta+(closeGap?defect:0);
      return [
        fan(Math.min(4,count+1)),gap(),
        P('ptLoop',route,coral,3.2,{draw:distance/4}),
        marker('ptWalker',route[0],10,coral,{follow:'ptLoop'}),
        ring('ptGauge',dialAt,gaugeR,quiet,3),
        [0,90].map((a,j)=>L('ptGuide'+j,pol(dialAt,-gaugeR-20,a),pol(dialAt,gaugeR+20,a),old,2.4,{dash:'6 7'})),
        P('ptRunArc',circleArc(dialAt,gaugeR-23,0,total,96),coral,4,{draw:rot/total}),
        vec('ptInitialU',dialAt,gaugeR,0,teal,3.5),
        M('ptStartU',1401,447,tex`+u_0`,28,teal,mid),
        closeGap&&M('ptEndU',1268,276,tex`+u_1`,28,coral,mid),
        vec('ptRunning',dialAt,gaugeR,rot,coral,5.8),
        C('ptHub',dialAt,7,ink),
        T('ptGaugeKey',1210,212,closeGap?tr('Back in the starting frame','출발점의 기준축에서 본 회전'):
          tr('Turn relative to parallel transport','평행이동한 방향에 대한 회전'),26,teal,{...mid,weight:690,maxWidth:655}),
        N('ptTurn',1210,680,rot,43,coral,{...mid,precision:1,suffix:'°'}),
        M('ptLedger',1210,756,closeGap?tex`\Omega+\sum\delta=60^\circ+30^\circ`:
          count===0?tex`\delta_{fg}=+7.5^\circ`:
          tex`\sum\delta=`+count+tex`\times7.5^\circ`,32,ink,{...mid,morph:false})
      ];
    };
    const trip=(a,b)=> {
      const spans=b-a,poses=[];
      for(let k=a;k<b;k++){
        const step=k-a;
        poses.push({at:(step+.63)/spans,ease:'smooth',nodes:walk(k+1,k)});
        if(k<b-1)poses.push({at:(step+1)/spans,ease:'smooth',nodes:walk(k+1,k+1)});
      }
      return {beats:poses,captionAt:.78,title:tr('Follow one branch around the vertex','한 가지를 따라 꼭짓점 둘레를 돌면')};
    };
    const lifting={id:'branch-lift',eyebrow:heading(4,'BRANCH LIFTING','가지 선택  /  BRANCH LIFTING'),
      title:tr('Where do the two faces fit?','두 삼각형은 어떻게 만날까요?'),steps:[
        stagePyramid,openFan,
        stop(walk(0,0),tr('Start on the upper seam and travel counterclockwise. Let the orange branch define positive u.',
            '위쪽 절단선에서 반시계로 출발합니다. 첫 삼각형의 주황색 가지가 u축의 양의 방향입니다.'),1400,
          {title:tr('Follow one branch around the vertex','한 가지를 따라 꼭짓점 둘레를 돌면')}),
        stop(walk(1,1),tr('Crossing the first edge selects the nearest arm on the next face. The branch turns by 7.5°.',
            '첫 모서리를 건너 이웃 면에서 가장 가까운 가지를 고릅니다. 각도는 7.5° 커집니다.'),1700,trip(0,1)),
        stop(walk(4,4),tr('Count the closing match too. Four residuals add up to 30° in the unfolded chart.',
            '마지막 이음매를 건너는 경우도 셉니다. 펼친 좌표계에서 네 번의 잔차를 합치면 30°입니다.'),4250,
          {...trip(1,4),captionAt:.84})
      ]};
    const reunion=stop([walk(4,4,true).filter(node=>node?.id!=='ptWalker'),
        P('ptBridgeGap',circleArc(fanOrigin,routeR,spoke(4),spoke(0)+360),coral,4.2,{draw:1}),
        marker('ptWalker',route[0],10,coral,{follow:'ptBridgeGap'})],
      tr('Identifying the two banks adds the 60° surface rotation. The selected branch returns a quarter-turn ahead.',
        '양쪽 절단선을 맞추면 표면에서 생긴 60°가 더해집니다. 선택한 가지가 90° 돌아서 도착합니다.'),2350,
      {beats:[{at:.15,nodes:[walk(4,4).filter(node=>node?.id!=='ptWalker'),
          P('ptBridgeGap',circleArc(fanOrigin,routeR,spoke(4),spoke(0)+360),coral,4.2,{draw:0}),
          marker('ptWalker',route.at(-1),10,coral,{follow:'ptBridgeGap'})]}],
        timeline:{tracks:[{target:['ptRunning','ptTurn','ptRunArc','ptBridgeGap'],from:40,to:1450},
          {target:'ptLedger',from:1190,to:'end'}]},captionAt:.80});
    const windingPose=t=>[
      fan(),gap(),
      P('ptLoop',route,coral,3.2,{draw:1}),
      P('ptBridgeGap',circleArc(fanOrigin,routeR,spoke(4),spoke(0)+360),coral,4.2,{draw:1}),
      marker('ptWalker',route[0],10,coral),
      ring('ptGauge',dialAt,124,quiet,3),
      L('ptZeroPhase',dialAt,pol(dialAt,136,90),muted,2.5,{dash:'5 7'}),
      P('ptPhaseArc',circleArc(dialAt,124,90,450,144),teal,4,{draw:t}),
      C('ptHub',dialAt,7,ink),
      L('ptRunning',dialAt,[dialAt[0]+123,dialAt[1]],coral,5.6,{angle:-90-360*t,pivot:dialAt,arrow:true}),
      dotOn('ptPhaseTip',dialAt,124,90+360*t,coral,10),
      M('ptWind',1210,226,tex`\Delta\arg z=4(60^\circ+30^\circ)`,33,ink,mid),
      N('ptPhaseRead',1210,630,360*t,36,coral,{...mid,suffix:'°'}),
      t===1&&M('ptIndex',1210,739,tex`m_\gamma=1,\qquad I_\gamma=\frac{m_\gamma}{4}=+\frac14`,36,teal,mid)
    ];
    const seamPose=[
      fan(4,6),
      [0,4].map((j,i)=>[
        marker('ptPoint'+i,seamAt(j,routeR),11,coral),
        M('ptCopy'+i,...pol(fanOrigin,250,spoke(j)+(i?12:-11)),i?tex`p^-`:tex`p^+`,34,coral,mid)]),
      P('ptSamePoint',circleArc(fanOrigin,routeR,spoke(4),spoke(0)+360),coral,2.5,{dash:'6 9'}),
      key('kicker',231,tr('ONE POINT, TWO COPIES','한 점의 두 복사본')),
      eq('basisRule',327,tex`B_-=B_+R_{90^\circ}`,40),
      info('axisRule',419,tr('The returning axes turn by +90°.','돌아온 기준축은 +90° 회전합니다.')),
      divider(499),
      eq('inverse',588,tex`\Phi_-(p^-)=R_{-90^\circ}\Phi_+(p^+)+t`,35,teal),
      info('inverseRule',703,tr('Coordinates rotate the other way.\nThe shift sets the new origin.','좌표는 반대 방향으로 회전합니다.\n평행이동으로 원점을 맞춥니다.'))
    ];
    const closure={id:'holonomy',eyebrow:heading(5,'HOLONOMY AND CUTS','홀로노미와 절단'),
      title:tr('How far did the branch turn?','가지가 실제로 회전한 각도는 얼마일까요?'),steps:[
        reunion,
        stop(windingPose(1),tr('In a continuous frame on the disk, the fourfold phase winds once. The cross has index one quarter.',
          '원판 위의 연속된 기준축으로 보면 네 배 각도의 위상은 한 바퀴 돕니다. 십자장의 지표는 1/4입니다.'),2750,
          {title:tr('One winding of the fourfold phase','네 배 각도의 위상은 한 바퀴 돕니다'),
           beats:[{at:.20,nodes:windingPose(0)}],captionAt:.81,
           timeline:{tracks:[{target:['ptRunning','ptPhaseTip','ptPhaseRead','ptPhaseArc'],from:60,to:1640},
             {target:'ptIndex',from:1520,to:'end'}]}}),
        stop(seamPose,tr('One point would need two positive u directions. The cut gives each path its own coordinate copy.',
          '같은 점에서 u축이 두 방향을 가리킬 수는 없습니다. 절단선을 두고 두 경로의 좌표를 따로 저장합니다.'),1800,
          {title:tr('Record the axis change at a seam','이음매에 축의 변화를 기록합니다')})
      ]};
    return [hinge,lifting,closure];
  })();

  // Two congruent right triangles. Each short edge projects one length
  // unit onto +x, so g=(a,0) gives increments a,a. The two legs are an
  // orthogonal basis. Thus the full area integral on either face is
  // (r1²+r2²)/2. The shared hypotenuse needs no extra observation.
  const poissonChapters=(()=>{
    const xy=[[0,0],[1,1],[2,0],[1,-1]], names=['A','B','C','D'];
    const ij=[[0,1],[1,2],[0,3],[3,2]], rates=[1.2,.8], colors=[teal,coral];
    const dot=(v,w)=>sum(v.map((x,i)=>x*w[i]));
    const stepVector=([i,j])=>xy[j].map((v,k)=>v-xy[i][k]);
    const B=ij.map(([i,j])=>range(4).map(k=>+(j===k)-+(i===k)));
    const obs=ij.map((edge,k)=>dot(stepVector(edge),[rates[k>>1],0]));
    const loop=[1,1,-1,-1],gap=dot(obs,loop),fix=loop.map(sign=>-sign*gap/dot(loop,loop));
    const fit=obs.map((x,i)=>x+fix[i]),U=[0,fit[0],fit[0]+fit[1],fit[2]];
    const cost=r=>dot(r,r),eq=(a,b)=>abs(a-b)<1e-10;
    check(eq(gap,.8)&&eq(cost(fix),.16)&&eq(gap**2,.64),'Path mismatch or residual cost');
    check(B.every((row,i)=>eq(dot(row,U),fit[i])&&eq(sum(row),0))&&
      range(4).every(i=>eq(dot(B.map(row=>row[i]),fix),0)),'Incidence, gauge or normal equations');
    for(const [a,b,c,d] of [[0,0,0,0],U,[1,3,-.4,2.5]]){
      const u=[a,b,c,d],r=B.map((row,k)=>dot(row,u)-obs[k]);
      const surfaceCost=sum([b,d].map((v,k)=>((c-a)/2-rates[k])**2+(v-(a+c)/2)**2));
      check(eq(surfaceCost,cost(r)/2),'Face energy differs from the leg model');
    }
    const fixed=fit[0],raw=tex,centered={...mid,maxWidth:690};
    const label=(id,y,s,c=muted)=>note(id,1174,y,s,{...mid,fill:c,tracking:1.5,maxWidth:690});
    const eqn=(id,y,s,size=38,c=ink,opt={})=>M(id,1174,y,s,size,c,{...centered,...opt});
    const rule=()=>L('intRule',[866,469],[1482,469],quiet,2);
    const lerpPoint=(p,q,a)=>p.map((x,k)=>mix(x,q[k],a));
    // An affine axonometric projection of the *graphs* z=u, over a
    // static z=0 domain. Coefficients are linear in both moving heights.
    // The common AC edge is a pair of line segments whose distance at
    // abscissa x is exactly 115*x*(a-b) stage units.
    function patch({flat=false,level=1,a=rates,epsilon=0,focus=0,read=false,solved=false,arrows=false}={}){
      const y=flat?470:565,rx=flat?237:262,ry=flat?237:147,scale=flat?0:115*level;
      const base=xy.map(([u,v])=>[413+rx*(u-1),y-ry*v]);
      const [A,,C0]=base;
      const face=(k)=>{
        const color=colors[k],side=k?1:-1,h=a[k],j=k?3:1;
        const lift=i=>[base[i][0],base[i][1]-scale*(xy[i][0]*h+(i===1?epsilon:0))];
        const tip=lift(2),pivot=lift(j),path=[A,pivot,tip];
        const shade=focus!==0&&k===1 ? .58 : 1;
        const leg=(i)=>{
          const from=path[i],to=path[i+1],p=lerpPoint(from,to,.5);
          const offset=(i===0?-1:1)*(flat?26:23);
          const q=lerpPoint(from,to,.56);
          // A small chevron follows the moving edge exactly.
          const v=lerpPoint(from,to,.50),w=lerpPoint(from,to,.515);
          const dx=(w[0]-v[0])*.95,dy=(w[1]-v[1])*.95;
          return [
            L('intLeg'+k+i,from,to,color,focus===2&&k===0?7:4.5,{opacity:shade}),
            P('intOrient'+k+i,[[v[0]-dy,v[1]+dx],q,[v[0]+dy,v[1]-dx]],color,4,{opacity:shade}),
            N('intStep'+k+i,p[0]+offset,p[1]+side*(flat?26:34),h+(k?0:i?-epsilon:epsilon),29,color,
              {...mid,precision:1,prefix:'+',opacity:.5+.5*shade})
          ];
        };
        const x0=413-75,ay=y+side*ry*.36;
        return [
          L('intRise'+k,base[j],pivot,old,2.1,{dash:'5 7',opacity:flat||!level?0:.65}),
          P('intFace'+k,[...path,A],color,1.2,{fill:color,opacity:(focus===1&&k===1?.05:.115)}),
          // Barycentric grid sampled in the material triangle.
          [1,2,3].map(i=>[L('intRuling'+k+i,lerpPoint(A,pivot,i/4),lerpPoint(A,tip,i/4),color,1.5,{opacity:.26*shade}),
              L('intSection'+k+i,lerpPoint(tip,pivot,i/4),lerpPoint(tip,A,i/4),color,1.5,{opacity:.26*shade})]),
          L('intDiag'+k,A,tip,solved?ink:color,solved?3:3.8,{opacity:shade}),
          leg(0),leg(1),
          arrows&&L('intG'+k,[x0,ay],[x0+135*h,ay],color,5,{arrow:true}),
          marker('intPivot'+k,pivot,focus&&k===0?13:9,color),
          M('intName'+k,pivot[0]+(k&&!flat?29:0),pivot[1]+side*42,names[j],31,ink,mid),
          marker('intEnd'+k,tip,10,solved?ink:color),
          read&&N('intReading'+k,tip[0]+38,tip[1],2*h,33,color,{precision:1}),
        ];
      };
      return [
        P('intFloor',[...base,A],old,1.7,{fill:'$surface',dash:'5 9',opacity:flat?1:.55}),
        L('intAxis',A,C0,old,2,{dash:'7 8'}),
        L('intUp',C0,[C0[0],flat?y:y-327],muted,2.4,{arrow:true,opacity:flat?0:1}),
        !flat&&M('intHeight',C0[0],y-355,'u',30,muted,mid),
        !flat&&range(5).map(i=>L('intTick'+i,[C0[0]-6,y-i*57.5],[C0[0]+6,y-i*57.5],muted,1.7)),
        face(0),face(1),
        marker('intSource',A,10,ink),
        M('intA',A[0]-31,y,'A',31,ink,mid),
        M('intC',C0[0]+32,y,'C',31,ink,mid),
        !flat&&marker('intBaseC',C0,6,muted),
        solved&&N('intCommon',C0[0]+38,y-U[2]*115,U[2],35,teal,{precision:1}),
        !!focus&&ring('intHalo',[413,y-ry-scale*(a[0]+epsilon)],24,teal,2.4)
      ];
    }
    const first=tr('How much should the coordinate change?','한 모서리에서 좌표가 얼마나 변해야 할까요?');
    const initial=stop([patch({flat:true,arrows:true}),label('intDir',228,tr('DIRECTION AND SPACING','방향과 간격'),teal),
      eqn('intGrad',322,raw`\mathbf g_{u,f}=\frac{\mathbf e_{u,f}}{h_{u,f}}`,46),
      eqn('intTarget',416,raw`d_{ij}=\mathbf g_{u,f}\cdot(p_j-p_i)`,37),
      rule(),label('intDelta',528,tr('ONE UNIT TO THE RIGHT PER EDGE','한 변을 따라 오른쪽으로 한 단위씩')),
      eqn('intTop',610,raw`d_{AB}=d_{BC}=1.2`,39,teal),
      eqn('intLow',701,raw`d_{AD}=d_{DC}=0.8`,39,coral)],
      tr('Both faces point right. The upper face asks for tighter spacing, so the same step adds more to u.',
         '두 면의 목표 방향은 모두 오른쪽입니다. 위쪽 면은 간격을 더 좁게 잡아 같은 거리에서 u가 더 많이 늘어납니다.'),1250,
      {transition:'dissolve',transitionReason:'A planar two-face sizing example replaces the cut surface.'});
    const paths=tr('Do the two paths agree at C?','두 경로로 C에 도착하면 좌표가 같을까요?');
    const sums=[
      eqn('intOrigin',229,raw`u_A=0`,34,muted),
      eqn('intRoute0',325,raw`A\longrightarrow B\longrightarrow C`,38,teal),
      eqn('intTop',404,raw`1.2+1.2=2.4`,42,teal,{morph:false}),rule(),
      eqn('intRoute1',538,raw`A\longrightarrow D\longrightarrow C`,38,coral),
      eqn('intLow',616,raw`0.8+0.8=1.6`,42,coral,{morph:false})];
    // Equal edge lengths make arc-length progress identical to the
    // fraction of each target integral, even at the turn at B or D.
    const traverse=t=>[patch({level:0}),sums[0],sums[1],sums[3],sums[4],rates.map((a,k)=>{
      const route=[0,k?3:1,2].map(i=>[413+262*(xy[i][0]-1),565-147*xy[i][1]]);
      return [P('intTravel'+k,route,colors[k],8,{draw:t}),
        marker('intPen'+k,route[0],13,colors[k],{follow:'intTravel'+k}),
        N('intLive'+k,1174,k?616:404,2*a*t,46,colors[k],{...mid,precision:1})];
    })];
    const split=stop([patch({read:true}),sums,
        eqn('intMismatch',733,raw`\sum_{\circlearrowright} d_{ij}=2.4-1.6=0.8`,38)],
      tr('Height shows u. At C the two faces are 0.8 apart. One coordinate cannot meet all four targets.',
         '높이가 좌표 u입니다. C에서 두 면이 0.8만큼 벌어집니다. 한 점에 값 하나를 주려면 네 변의 요구를 조정해야 합니다.'),3940,
      {title:paths,captionAt:.83,beats:[
        {at:.21,nodes:traverse(0)},
        {at:.53,nodes:traverse(1),ease:'linear'},
        {at:.83,nodes:[patch(),sums]}]});
    const inc=raw`\underbrace{\begin{bmatrix}-1&1&0&0\\0&-1&1&0\\-1&0&0&1\\0&0&1&-1\end{bmatrix}}_{B}
      \underbrace{\begin{bmatrix}u_A\\u_B\\u_C\\u_D\end{bmatrix}}_{u}
      \ \approx\ \underbrace{\begin{bmatrix}1.2\\1.2\\0.8\\0.8\end{bmatrix}}_{d}`;
    const rowHeading=tr('Which edge increments can we realize?','정점의 값으로 어떤 증가량을 만들 수 있을까요?');
    const incidence=stop([patch({read:true,focus:1}),
        label('intDirection',223,tr('INCIDENCE MATRIX   /   ONE ROW PER EDGE','접속 행렬   /   모서리마다 한 행'),teal),
        eqn('intRow',303,raw`(Bu)_{AB}=u_B-u_A`,39,teal),
        eqn('intRows',500,inc,35),
        eqn('intGauge',715,raw`B(u+c\mathbf1)=Bu\qquad u_A=0`,33,muted)],
      tr('Each row subtracts the start from the end. Adding a constant changes no difference, so we fix A at zero.',
         '행마다 도착점 값에서 출발점 값을 뺍니다. 모든 값에 같은 상수를 더해도 차이는 그대로라 A의 값을 0으로 고정합니다.'),2000,
      {title:rowHeading,timeline:{tracks:[{target:'intRows',from:500,to:1430},{target:'intGauge',from:1300,to:1940}]}});
    const residual=eqn('intResidual',265,raw`r=Bu-d`,44);
    const weight=eqn('intW',407,raw`W=\operatorname{diag}(w_e),\quad w_e>0`,31,muted);
    const balanceText=[residual,weight,
        eqn('intObjective',342,raw`E(u)=\sum_e w_e r_e^2=r^\top W r`,35),
        rule(),
        label('intBalance',529,tr('RAISE B BY 0.3','B의 높이를 0.3만큼 올리면'),teal),
        eqn('intInOut',597,raw`r_{AB}\mapsto r_{AB}+0.3,\quad r_{BC}\mapsto r_{BC}-0.3`,32,teal),
        eqn('intDerivative',704,raw`\frac12\frac{\partial E}{\partial u_B}=w_{AB}r_{AB}-w_{BC}r_{BC}`,35)];
    const balance=stop([patch({read:true,focus:2,epsilon:.3}),balanceText],
      tr('Raising B increases one difference and decreases the next. At the minimum their weighted residuals balance.',
        'B를 올리면 들어오는 변의 차이는 커지고 나가는 변의 차이는 작아집니다. 최솟값에서는 두 가중 잔차가 같습니다.'),2580,
      {title:tr('How does least squares balance errors?','최소제곱법으로 오차를 나누려면'),captionAt:.74,
        beats:[{at:.38,nodes:[patch({read:true,focus:2}),balanceText.slice(0,5)]}],
        timeline:{tracks:[{target:'intInOut',from:0,to:920},{target:'intDerivative',from:940,to:1490}]}});
    const equilibrium=raw`B^\top W(Bu-d)=0`;
    const normal=stop([patch({read:true}),residual,weight,rule(),
      eqn('intObjective',342,raw`E(u)=r^\top W r`,35),
      eqn('intNormal',547,equilibrium,41,teal),
      eqn('intPoisson',659,raw`\underbrace{B^\top W B}_{L}\,u=B^\top Wd`,43),
      eqn('intAnchor',752,raw`u_A=0`,30,muted)],
      tr('Set every free derivative to zero. The weighted graph Laplacian L couples each vertex to its neighbors.',
         '자유로운 정점마다 미분값을 0으로 둡니다. 가중 그래프 라플라시안 L은 각 정점과 그 이웃의 값을 연결합니다.'),2180,
      {title:tr('The normal equations give a Poisson problem','정규방정식은 푸아송 방정식이 됩니다'),
       timeline:{tracks:[{target:'intNormal',from:140,to:925},{target:['intPoisson','intAnchor'],from:990,to:2010}]}});
    const solution=[label('intEqual',236,tr('EQUAL WEIGHTS','가중치가 모두 같을 때'),teal),
      eqn('intSol',320,raw`u_B=u_D=\tfrac12u_C,\quad u_A=0`,36),
      eqn('intMean',412,raw`u_C=\tfrac{2.4+1.6}{2}=2.0`,41,teal),rule()];
    const adjusted=stop([patch({a:[fixed,fixed],solved:true}),solution,
        label('intSq',533,tr('SUM OF SQUARED ERRORS','오차의 제곱합')),
        eqn('intSavings',621,raw`4(0.2)^2=0.16<0.8^2=0.64`,35),
        T('intCompare',1174,713,tr('Four small changes cost less than one large one.','한 변만 0.8만큼 고칠 때보다 오차가 작습니다.'),26,muted,centered)],
      tr('Each upper edge loses 0.2 and each lower edge gains 0.2. Both faces now agree everywhere along AC.',
         '위쪽 두 변은 0.2씩 줄이고 아래쪽 두 변은 0.2씩 늘리면 대각선 AC 전체에서 두 면의 높이가 같아집니다.'),2910,
      {title:tr('How do we close the gap?','두 면의 틈을 어떻게 메울까요?'),captionAt:.78,
        beats:[{at:.34,nodes:[patch(),solution]},{at:.76,nodes:[patch({a:[fixed,fixed]}),solution]}]});
    const triangles=stop([patch({a:[fixed,fixed],solved:true}),
        label('intGeneral',220,tr('LINEAR ON EACH TRIANGLE','각 삼각형 안에서는 선형'),teal),
        eqn('intBasis',305,raw`\nabla_M u_f=\sum_{i\in f}u_i\nabla_M\phi_i`,35),
        eqn('intIntegral',411,raw`\min_u\sum_f A_f\,\|\nabla_M u_f-\mathbf g_{u,f}\|^2`,36),
        rule(),label('intInterior',534,tr('INTERIOR OF THE CHART','차트 내부의 방정식')),
        eqn('intPDE',628,raw`\Delta_M u=\operatorname{div}_M\mathbf g_u`,45,teal),
        eqn('intPDEv',716,raw`\Delta_M v=\operatorname{div}_M\mathbf g_v`,35,muted)],
      tr('On a mesh, weight each triangle’s gradient error by its area. The solve must also obey boundary and seam conditions.',
        '실제 메시에서는 삼각형마다 기울기의 제곱 오차에 면적을 곱합니다. 좌표는 경계와 이음매 조건도 만족해야 합니다.'),1900,
      {title:tr('From edge differences to surface gradients','모서리의 차이에서 곡면의 기울기로'),
        timeline:{tracks:[{target:'intIntegral',from:400,to:1120},{target:['intPDE','intPDEv'],from:1000,to:1820}]}});
    // One contractible loop in a chart versus a circuit whose *surface*
    // endpoints agree. Both copies of the seam survive the next click.
    const small=close([[2*dx,5*H/rows],[4*dx,5*H/rows],[4*dx,6*H/rows]].map(p=>pixels(...p)));
    const onStrip=(a,b)=>[
      lattice(.31),boundaries(),
      P('intCircuit',small,teal,5,{draw:a}),marker('intCircuitHead',small[0],9,teal,{follow:'intCircuit'}),
      rimWalk(b),
      L('intLeader',small[1],[612,small[1][1]],teal,2.3,{opacity:a}),
      rect('intPanel',612,269,687,93,{fill:paper,rx:5}),
      T('intLocal',638,315,tr('Inside the chart','차트 안의 작은 고리'),27,teal,{maxWidth:293}),
      M('intLoop',1105,315,raw`\oint du=0`,36,teal,{...mid,opacity:a}),
      rect('intPanel2',400,536,800,101,{fill:paper,rx:5}),
      T('intGlobal',439,586,tr('Around the sleeve','원통 둘레 한 바퀴'),28,coral,{maxWidth:313}),
      M('intCycle',948,586,raw`u(p^-)-u(p^+)=\,?`,36,coral,{...mid,opacity:b}),
      [left,right].map((x,i)=>M('copy'+i,x,bottom+43,i?raw`p^-`:raw`p^+`,32,coral,mid))];
    const period=stop(onStrip(1,1),
      tr('A small loop returns to its starting value. Around the sleeve, the two seam copies can differ by a period.',
         '작은 고리는 출발한 값으로 돌아옵니다. 원통을 한 바퀴 돌면 이음매의 다른 복사본에 닿아 주기만큼 값이 달라질 수 있습니다.'),3050,
      {title:tr('What happens around the whole sleeve?','원통을 한 바퀴 돌면 어떻게 될까요?'),captionAt:.78,
       beats:[{at:.35,nodes:onStrip(0,0)},{at:.61,nodes:onStrip(1,0)}]});
    return [{id:'integrability',eyebrow:heading(6,'INTEGRABILITY','적분 가능성'),title:first,
      steps:[initial,split,incidence,balance,normal,adjusted,triangles,period]}];
  })();

  // Two different examples. First show a broken cycle, then replay the
  // article's 32-face solve. Each row is an observed re-solve, not an
  // inference of a hidden Hessian or a claim of global optimality.
  const mixed=(()=>{
    const cx=465,unit=314,levels=[274,404,534,664];
    const cycle=[.4,.4,-.8],naive=cycle.map(round);
    check(abs(sum(cycle))<1e-9&&sum(naive)===-1,'Seam cycle');
    const eq=(key,y,value,size=41,color=ink,opts={})=>
      M('mi'+key,1175,y,value,size,color,{...mid,maxWidth:665,...opts});
    const side=(key,y,en,ko,opt={})=>T('mi'+key,1175,y,tr(en,ko),29,muted,
      {...mid,lineHeight:43,maxWidth:650,...opt});
    function walk(z,state){
      const reset=state===2,col=state===1?coral:teal;
      const pos=[0];z.forEach(a=>pos.push(pos.at(-1)+a));
      const pts=pos.map((v,i)=>[cx+unit*v,levels[i]]);
      const head=reset?tr('MIXED-INTEGER QUADRATIC PROGRAM  /  MIQP','혼합 정수 이차 계획법'):
        tr('TRANSLATIONS ONLY','평행이동만 있는 경우');
      return [
        [-1,0,1].map((x,i)=>[
          L('miRuler'+i,[cx+unit*x,247],[cx+unit*x,714],i===1?old:quiet,2,{dash:'6 7'}),
          T('miTick'+i,cx+unit*x,203,String(x),25,muted,mid)]),
        pts.map((p,i)=>[
          L('miRow'+i,[122,p[1]],[812,p[1]],quiet,1.8),
          M('miChart'+i,94,p[1],['A','B','C','A'][i],32,ink,mid)]),
        P('miWalk',pts,col,5),
        pts.map((p,i)=>marker('miPosition'+i,p,10,i===3?col:ink)),
        z.map((v,i)=>N('miJump'+i,(pts[i][0]+pts[i+1][0])/2+34,(levels[i]+levels[i+1])/2,v,29,col,{precision:1})),
        note('miCaption',1175,209,head,{...mid,fill:teal,maxWidth:640,tracking:1.4}),
        reset?[
          eq('Objective',310,tex`\min_{x,z}\;\tfrac12 x^\top Hx+c^\top x`,44),
          eq('Closure',458,tex`Ax+Bz=b`,41,teal),
          eq('Domain',539,tex`x\in\mathbb R^p,\quad z\in\mathbb Z^q`,37),
          side('Body',673,'x holds the UV coordinates.\nOnly selected variables in z must be integers.',
            'x에는 UV 좌표를 모읍니다.\nz로 지정한 변수만 정수로 제한합니다.')
        ]:[
          eq('Loop',343,tex`t_{AB}+t_{BC}+t_{CA}=0`,43),
          // These equalities describe different walks. Show each whole sum
          // only while its three displacements have the stated values.
          eq(state===1?'Rounded':'Original',463,state===1?tex`0+0-1=-1`:tex`0.4+0.4-0.8=0`,47,col),
          side('Body',632,state===1?'The return point misses the origin\nby a full cell.':'Follow one point across three seams.\nIt comes back to the same coordinate.',
            state===1?'돌아온 위치가 시작점에서\n정확히 한 칸 어긋납니다.':'한 점을 따라 이음매 세 개를 건너면\n처음과 같은 좌표로 돌아옵니다.')
        ]
      ];
    }
    // Stored precision matches the article and its original animation.
    const log=[
      [4.914,.692,6.628,1.911],
      [5,.692,6.628,1.955],
      [5,.692,6.628,2],
      [5,1,6.471,2],
      [5,1,6,2]
    ];
    const order=[0,3,1,2],lows=[4,0,6,1],symbols=['t_u','t_v','c_u','c_v'];
    const energies=[4.904531,4.905699,4.906447,4.921409,5.003745];
    for(let k=0;k<4;k++){
      const dist=i=>abs(log[k][i]-round(log[k][i]));
      const free=order.slice(k);
      check(dist(order[k])===Math.min(...free.map(dist))&&
        order.slice(0,k+1).every(i=>log[k+1][i]===round(log[k][i])),'Incorrect fixing order');
    }
    const X=v=>214+503*v;
    function solveAt(k){
      const highlight=k<3?order[k]:2;
      return [
        note('miRun',101,191,tr('32 FACES    /    FOUR INTEGER VARIABLES','삼각형 32개    /    정수 변수 4개'),{fill:teal,tracking:1.2}),
        log[k].map((v,i)=>{
          const fixed=order.indexOf(i)<k,y=levels[i]+17,lo=lows[i];
          const color=fixed?teal:highlight===i?coral:ink;
          return [
            M('miVar'+i,126,y,symbols[i],37,color,mid),
            L('miRow'+i,[X(0),y],[X(1),y],old,3),
            range(11).map(j=>L('miBar'+i+'-'+j,[X(j/10),y-(j%5?5:13)],[X(j/10),y+(j%5?5:13)],j===5?old:quiet,2.5)),
            [0,1].map(j=>T('miEnd'+i+'-'+j,X(j),y+39,String(lo+j),23,muted,mid)),
            i===2&&T('miHalf',X(.5),y+39,'6.5',25,coral,mid),
            i===2&&L('miBisector',[X(.5),y-28],[X(.5),y+17],coral,2,{dash:'4 4'}),
            L('miMeter'+i,[X(0),y],[X(v-lo),y],fixed?teal:old,4.5),
            marker('miPoint'+i,[X(v-lo),y],fixed?12:11,color),
            N('miValue'+i,779,y,v,30,color,{...mid,precision:3}),
            fixed&&P('miLock'+i,[[851,y],[858,y+8],[872,y-10]],teal,4)
          ];
        }),
        note('miCaption',1180,208,tr('CoMISo   /   GREEDY FIXING','CoMISo   /   정수 하나씩 고정하기'),{...mid,fill:teal}),
        eq('Objective',309,tex`F(z)=\min_x\;\tfrac12 x^\top Hx+c^\top x`,33,ink,{morph:'groups'}),
        eq('Closure',444,tex`Ax=b-Bz`,36,teal,{morph:'groups'}),
        L('miRule',[923,489],[1462,489],quiet,2),
        side('Body',570,...[
          ['Relax the integer constraints.\nThe nearest integer to 6.628 is 7.','정수 조건을 잠시 풉니다.\n6.628에서 가장 가까운 정수는 7입니다.'],
          ['Fix the horizontal shift at 5.\nThe vertical corner coordinate moves.','가로 이동량을 5로 고정하자\n꼭짓점의 세로 좌표가 바뀝니다.'],
          ['The corner now lies on row 2.\nTwo variables remain free.','꼭짓점의 세로 좌표는 2입니다.\n아직 두 변수가 남았습니다.'],
          ['The corner crosses 6.5.\nNow 6 is closer than 7.','꼭짓점이 6.5를 넘어갑니다.\n이제 7보다 6이 가깝습니다.'],
          ['The seam shift is (5, 1).\nThe corner lands at (6, 2).','이음매 이동량은 (5, 1),\n꼭짓점의 좌표는 (6, 2)입니다.']
        ][k],{size:28,maxWidth:565}),
        M('miCostLetter',1102,704,'E=',37,ink,end),
        N('miCost',1120,704,energies[k],35,teal,{precision:6})
      ];
    }
    function reveal(k,title,caption,duration=1950){
      // Fix only the highlighted variable first. The other gauges still
      // show the previous solve until this choice has landed. Report the
      // new cost and its interpretation only at the next sampled solution.
      const picked=order[k-1],settle=log[k].some((x,i)=>i!==picked&&x!==log[k-1][i])?.39:.54;
      const gauges=i=>solveAt(i).flat(Infinity).filter(n=>n&&!['miCost','miCostLetter','miBody'].includes(n.id));
      const start=gauges(k-1),finish=gauges(k);
      const selected=['miVar','miMeter','miPoint','miValue'].map(prefix=>prefix+picked);
      const fixed=start.map(n=>selected.includes(n.id)?finish.find(m=>m.id===n.id):n);
      const prompt=k===4?tr('Which variable is closest to an integer?','정수에 가장 가까운 변수는 무엇일까요?'):title;
      return stop(solveAt(k),caption,duration,{title,captionAt:.8,beats:[
        {at:.12,title:prompt,nodes:start},
        {at:settle,title:prompt,nodes:fixed},
        {at:.76,nodes:finish,timeline:{tracks:[
          {target:'miLock'+picked,to:205,label:'Lock the integer'}
        ]}}
      ],expect:[
        {target:'miValue'+picked,at:settle,equals:log[k][picked]},
        {target:'miMeter'+picked,anchor:'end',at:.25,distanceTo:'miPoint'+picked,equals:0},
        // A meter at its lower bound has zero length. Check the ruler there.
        {target:'miPoint'+picked,at:[settle,.67],
          distanceTo:{target:'miRow'+picked,anchor:log[k][picked]===lows[picked]?'start':'end'},equals:0},
        {target:'miBody',at:.7,visible:false},{target:'miCost',at:.72,visible:false},
        {target:'miCost',equals:energies[k],after:'miLock'+picked},
        ...(k===3?[{target:'miValue2',at:settle,equals:6.628},{target:'miValue2',at:.76,equals:6.471}]:[])
      ]});
    }
    return {id:'mixed-integer',eyebrow:heading(9,'MIXED-INTEGER PROGRAMMING  /  MIP','혼합 정수 계획법  /  MIP'),
      title:tr('What if three seams must agree?','이음매 세 개가 맞물려야 한다면?'),
      steps:[
        stop(walk(cycle,0),tr('The sleeve had one period. Here a cycle of three chart changes must return to its starting coordinate.',
          '원통에서는 주기 하나를 골랐습니다. 여기서는 세 좌표계를 거쳐 같은 좌표로 돌아와야 합니다.'),1250,
          {transition:'dissolve',transitionReason:'Introduce a separate three-chart cycle with no prescribed period.'}),
        stop(walk(naive,1),tr('Rounding the shifts separately breaks a constraint that the real-valued solution satisfied.',
          '각 이동량을 따로 반올림하면 실수 해에서 성립하던 조건이 깨집니다.'),2180,
          {title:tr('Rounding each shift breaks the loop','따로 반올림하면 고리가 닫히지 않습니다'),
            timeline:{cues:{walk:290,arrive:1560},tracks:[
              {target:'miOriginal',to:'walk',label:'Set aside the continuous sum'},
              {target:['miWalk','miPosition1','miPosition2','miPosition3','miJump0','miJump1','miJump2'],
                from:'walk',to:'arrive',label:'Round the three shifts'},
              {target:['miRounded','miBody'],from:'arrive',to:2010,label:'Check the return point'}
            ]},captionAt:.85,expect:[{target:'miRounded',at:.6,visible:false},{target:'miRounded',contains:'0+0-1=-1'}]}),
        stop(walk([0,1,-1],2),tr('One compatible choice is (0, 1, −1). We minimize distortion while enforcing seam constraints like this one.',
          '합이 0인 조합 중 하나는 (0, 1, −1)입니다. 이런 제약을 지키면서 왜곡이 작은 해를 찾습니다.'),1960,
          {title:tr('Solve for the shifts and the coordinates together','이동량과 좌표를 함께 결정합니다'),
            timeline:{tracks:[
              {target:'miRounded',to:370,label:'Clear the rounded result'},
              {target:['miWalk','miPosition1','miPosition2','miPosition3','miJump0','miJump1','miJump2'],
                from:370,to:1400,label:'Close the seam loop'},
              {target:'miLoop',from:250,to:730,label:'Generalize closure'},
              {target:['miObjective','miClosure','miDomain'],from:690,to:1430,stagger:160,label:'Build the constrained problem'}
            ]},captionAt:.82}),
        stop(solveAt(0),tr('On a 32-face patch, t is a seam shift and c is a designated corner. Start with all four variables free.',
          '삼각형 32개로 된 예시입니다. t는 이음매의 이동량, c는 지정한 꼭짓점의 좌표입니다. 처음에는 넷 다 실수로 풉니다.'),1700,
          {title:tr('Which variable is closest to an integer?','정수에 가장 가까운 변수는 무엇일까요?')}),
        reveal(1,tr('Fix one variable, then solve again','하나만 고정하고 다시 풉니다'),
          tr('Fix the horizontal shift at 5. Minimize over all remaining variables, including the UV coordinates.',
            '정수에 가장 가까운 가로 이동량을 5로 고정합니다. 나머지 변수를 다시 최적화합니다.')),
        reveal(2,tr('Use the updated solution','갱신한 해에서 다음 후보를 고릅니다'),
          tr('The last solve moved the vertical corner coordinate to 1.955. Its nearest integer is now only 0.045 away.',
            '다시 푼 뒤 꼭짓점의 세로 좌표는 1.955가 됐습니다. 정수까지 거리가 0.045밖에 남지 않았습니다.')),
        reveal(3,tr('One choice changes another','한 변수를 고정하자 다른 선택이 바뀝니다'),
          tr('Fix the vertical shift at 1. The new solution moves the horizontal corner coordinate from 6.628 to 6.471.',
            '세로 이동량을 1로 고정하면 꼭짓점의 가로 좌표가 6.628에서 6.471로 이동합니다.'),2500),
        reveal(4,tr('The last choice is 6','마지막으로 고른 정수는 6입니다'),
          tr('Greedy fixing yields a feasible solution. A different order may yield a lower energy.',
            '이렇게 얻은 해는 제약을 만족합니다. 다른 순서로 고정했다면 에너지가 더 낮은 해를 얻을 수도 있습니다.'))
      ]};
  })();

  return {title:tr('Quad remeshing','사각형 메시 다시 만들기'),lang:'en',languages:['en','ko'],appearance,
    theme:{font:'"Quad KR", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif'},
    fonts:[{family:'Quad KR',weight:[100,900],src:file('QuadKR.ttf'),license:readFileSync(file('OFL.txt'),'utf8')}],
    scenes:[intro,tube,field,...transportChapters,...poissonChapters,trial,solve,mixed,extracted,topology,outro]};
}
