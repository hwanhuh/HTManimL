// Compare two edges of a triangular strip at fixed midpoints, before any contractions.
// Garland & Heckbert, Surface Simplification Using Quadric Error Metrics, §5.
export default ({THREE,view3d,mesh3d,rod3d,sphere3d,circle,link,text,math,tex})=>{
  const L=(en,ko)=>({en,ko}),fmt=x=>x.toFixed(2);
  // The two ramps rise by .6 and .2 over lengths 1 and 2.
  const profile=[[-4.5,0],[-3.5,0],[-2.4,0],[-1.6,.6],[-.4,.6],
    [Math.sqrt(4-.2**2)-.4,.8],[2.8,.8],[4,.8]];
  const n=profile.length,depths=[-1.6,-.8,0,.8,1.6];
  const vertices=depths.flatMap(z=>
    profile.map(([x,y])=>new THREE.Vector3(x,y,z)));
  const faces=[];
  for(let j=0;j<depths.length-1;j++)for(let i=0;i<n-1;i++){
    const a=j*n+i,b=a+n;
    faces.push([a,b,b+1],[a,b+1,a+1]);
  }
  // For m in homogeneous coordinates, mᵀ(Q_u + Q_v)m sums squared plane distances.
  // Shared triangles occur once per endpoint. Their distance here is zero.
  function edge(id,i,color){
    const u=vertices[i],v=vertices[i+1],m=u.clone().lerp(v,.5);
    const terms=[i,i+1].flatMap(k=>faces.filter(f=>f.includes(k)).map(f=>{
      const plane=new THREE.Plane().setFromCoplanarPoints(...f.map(j=>vertices[j]));
      return {f,plane,d:Math.abs(plane.distanceToPoint(m))};
    }));
    const active=terms.filter(t=>t.d>1e-9),cost=terms.reduce((s,t)=>s+t.d**2,0);
    // The horizontal faces give equal nonzero distances on this strip.
    if(!active.length||active.some(t=>Math.abs(t.d-active[0].d)>1e-9))throw Error('Check the ramp profile');
    return {id,color,u,v,m,length:u.distanceTo(v),active,cost};
  }
  const A=edge('A',2*n+2,'$accent2'),B=edge('B',2*n+4,'$accent');
  const {active}=A;
  const face=active.find(t=>t.f.includes(2*n+3)&&t.f.includes(2*n+4));
  const foot=face.plane.projectPoint(A.m,new THREE.Vector3()),blue='#2a5ec1';
  const positions=vertices.flatMap(p=>p.toArray());
  const parts=[[face.f],active.filter(t=>t!==face).map(t=>t.f),faces.filter(f=>!active.some(t=>t.f===f))];
  const pin=p=>({view:'mesh',point:p.toArray()});
  const dot=(id,p,r,fill)=>circle(id,0,0,r,{pin:pin(p),fill,stroke:'$bg',strokeWidth:2.5});
  const wire=(id,from,to,opts)=>link(id,from,to,{sourceSide:'center',targetSide:'center',gap:0,...opts});
  function model(close,all=false){
    const camera=close?{target:A.m.toArray(),yaw:-9,pitch:17,distance:3.3,fov:23}:
      {target:[-.18,.4,0],yaw:-12,pitch:30,distance:9.7,fov:25};
    return view3d('mesh',50,210,close?820:1500,close?550:464,{camera,interactive:true,
      objects:[
        parts.map((faces,i)=>mesh3d('patch'+i,{positions,faces},{
          color:close&&i===0?'#72a8fa':all&&i===1?'#a5c7ef':'#dce6e8',wire:'#8197a1',wireWidth:close?1.3:1.8
        })),
        [A,B].map(({id,u,v,color})=>[
          rod3d(id,u.toArray(),v.toArray(),close ? .022 : .055,{color}),
          sphere3d(id+'-u',u.toArray(),close ? .04 : .09,{color}),
          sphere3d(id+'-v',v.toArray(),close ? .04 : .09,{color})
        ])
      ]});
  }
  const mid=()=>dot('mid',A.m,9,A.color);
  function wide(done){
    return [model(false),[A,B].map(({id,m,length,cost,color,active},i)=>{
      const x=i?1060:520,opts={size:42,align:'middle',fill:color};
      const calculation=tex`${active.length}\cdot${fmt(active[0].d)}^2=${fmt(cost)}`;
      return [wire('leader'+id,i?'other':'mid','length'+id,{targetSide:'top',stroke:color,strokeWidth:2,gap:11}),
        i?dot('other',m,9,color):mid(),
        text('tag'+id,0,0,id,{pin:pin(m),offset:i?[40,-36]:[-24,-34],size:31,weight:800,align:'middle',fill:color}),
        math('length'+id,x,694,tex`\ell_${id}=${fmt(length)}`,opts),
        math('cost'+id,x,762,tex`E_${id}=${done?calculation:'?'}`,opts)];
    })];
  }
  const rows=[
    ['distance',L('Distance to the blue plane','파란 평면까지의 수직 거리'),
      tex`d=|${fmt(A.m.y)}-${fmt(foot.y)}|=\term{d}{${fmt(face.d)}}`],
    ['square',L('One face’s contribution','한 면의 비용'),
      tex`d^2=\term{d}{${fmt(face.d)}}^2=\term{sq}{${fmt(face.d**2)}}`],
    ['sum',L('Sum over both endpoints','두 끝점에 닿는 면의 비용 합'),
      tex`\term{definition}{E_A=\sum_i d_i^2}=${active.length}\cdot\term{sq}{${fmt(face.d**2)}}=${fmt(A.cost)}`]
  ];
  function detail(k){
    return [model(true,k===4),dot('top',A.v,3,A.color),
      wire('plane','top','foot',{stroke:blue,dash:'8 6'}),
      wire('normal','mid','foot',{stroke:blue,strokeWidth:5,draw:k?1:0}),
      dot('foot',foot,6,blue),mid(),
      math('point',0,0,tex`m_y=${fmt(A.m.y)}`,{pin:pin(A.m),offset:[-98,113],size:32}),
      math('height',0,0,tex`y=${fmt(foot.y)}`,{pin:pin(foot),offset:[-107,-51],size:32,fill:blue,align:'middle'}),
      k>0&&math('gap',0,0,'d',{pin:pin(A.m.clone().lerp(foot,.5)),offset:[-25,0],size:38,fill:blue,align:'middle'}),
      rows.slice(0,Math.max(0,k-1)).map(([id,label,value],j)=>{
        const y=273+j*175,term=j===1?'d':'sq';
        const termFrom=j&&j===k-2?{[term]:{math:rows[j-1][0],term}}:undefined;
        return [text(id+'-label',930,y,label,{size:28,weight:600,fill:'$muted'}),
          math(id,930,y+(j===2?91:68),value,{size:45,maxWidth:610,termFrom,fill:j===2?A.color:'$ink'})];
      })];
  }
  const title=L('Which edge would you collapse first?','어느 모서리를 먼저 접을까?');
  return {title,languages:['en','ko'],appearance:{[blue]:'blue','#72a8fa':['#72a8fa','#658ac6'],
    '#a5c7ef':['#a5c7ef','#41618d'],'#dce6e8':['#dce6e8','#374858'],'#8197a1':['#8197a1','#7189a0']},
    scenes:[{title,eyebrow:'QUADRIC ERROR METRICS    /    QEM',
      subtitle:L('For each edge, fix the replacement vertex at its midpoint.','각 모서리의 두 끝점을 합칠 위치를 중점으로 고정합니다.'),
      steps:[
        {nodes:wide(false),caption:L('A is shorter. Will it also cost less?','더 짧은 A의 비용도 더 작을까요?')},
        {title:L('How much error does collapsing A introduce?','A의 중점에서 비용은 얼마일까?'),
          subtitle:L('Extend each triangle touching either endpoint into a plane. Start with the blue one.',
            '두 끝점에 닿는 삼각형을 각각 평면으로 연장합니다. 파란 삼각형부터 살펴봅니다.'),
          duration:6600,beats:[.26,.41,.57,.76].map((at,k)=>({at,nodes:detail(k)})),nodes:detail(4),
          captionAt:.93,caption:L('Six of the twelve terms are zero. The other six each contribute 0.09.',
            '열두 항 중 여섯 항은 0이고, 나머지 여섯 항은 각각 0.09입니다.'),
          expect:[{target:'mid',at:[.12,.26,1],distanceTo:{target:'mesh',object:'A'},equals:0},
            {target:'normal',anchor:'end',at:.41,distanceTo:'foot',equals:0},
            {target:'distance',afterDraw:'normal'},{target:'square',after:'distance'},
            {target:'sum',after:'square',contains:'=0.54'}]},
        {nodes:wide(true),duration:2400,captionAt:.82,
          caption:L('Choose B. It is twice as long and costs one ninth as much.',
            'B를 먼저 접습니다. 길이는 두 배지만 중점에서의 비용은 A의 9분의 1입니다.'),
          expect:[{target:'mid',at:[.24,.65,1],distanceTo:{target:'mesh',object:'A'},equals:0},
            {target:'costA',contains:'=0.54'},{target:'costB',contains:'=0.06'},{target:'@caption',after:'costB'}]}
      ]}]};
};
