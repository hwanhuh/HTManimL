// A continuously growing SVG semicircle. Its point has a shorter clock.
export default ({expr,parametric,sampleCurve,path,line,polyline,circle,text,math,numberText})=>{
  const {add,sub,mul,neg,cos,sin}=expr;
  const normal=u=>[neg(cos(u)),neg(sin(u))],direction=u=>[sin(u),neg(cos(u))];
  const {nodes,point}=parametric('rim',u=>mul('radius',normal(u)),{
    domain:[0,Math.PI],at:'theta',style:false,trace:{strokeWidth:2.5},
    tangent:{direction,length:78,strokeWidth:1.6},marker:{r:4.6,strokeWidth:1.2}
  });
  const inward=mul(-8,normal('theta')),along=mul(8,direction('theta'));
  const read=(id,label,y,value,suffix='')=>[
    text(id+'-label',1110,y,label,{size:26,fill:'$muted',fixed:true}),
    numberText(id,1470,y,0,{fixed:true,align:'end',size:46,weight:650,
      precision:1,suffix,bind:{number:value}})
  ];
  const pose=(radius,degrees)=>({
    camera2d:{center:[0,0],anchor:[552,673],zoom:3.2},params:{radius,degrees},nodes:[
      line('diameter',-133,0,133,0,{stroke:'$line',strokeWidth:.8}),
      path('arc',`M ${-radius} 0 A ${radius} ${radius} 0 0 1 ${radius} 0`,{stroke:'$muted',strokeWidth:1.6}),
      line('spoke',0,0,0,0,{stroke:'$ink',strokeWidth:1,bind:{to:point}}),
      circle('center',0,0,2.2,{fill:'$ink'}),
      text('origin',0,12,'O',{align:'middle',size:10,weight:650}),
      polyline('square',[],{stroke:'$accent2',strokeWidth:.9,bind:{points:[
        add(point,inward),add(point,inward,along),add(point,along)]}}),
      nodes,text('label',0,0,'P',{align:'middle',size:11,weight:750,fill:'$accent',
        bind:{position:add(point,mul(14,normal('theta')))}}),
      read('radius','Radius',345,'radius'),read('angle','Sweep',450,'degrees','°'),
      line('rule',1110,523,1470,523,{fixed:true,stroke:'$line',strokeWidth:2}),
      text('key',1110,596,'Tangent at P',{fixed:true,size:32,fill:'$accent2',weight:650}),
      text('relation',1110,646,'Perpendicular to OP',{fixed:true,size:28})
    ]});
  const at=[.08,.31,.499,.5,.501,.72,.92];
  // Compute expected *screen* positions independently of the point helper.
  const expected=(t,offset=0,along=0)=>{
    const a=(155-130*Math.max(0,Math.min(1,(t-.125)/.75)))*Math.PI/180;
    const r=(60+60*t+offset)*3.2;
    return [552+r*Math.cos(a)+along*3.2*Math.sin(a),673-r*Math.sin(a)+along*3.2*Math.cos(a)];
  };
  const branches=sampleCurve('inverse',x=>[735+142*x,485-65/x],{
    domain:[-4,4],breaks:[0],gap:.25,tolerance:.25,style:{strokeWidth:5}
  });
  return {title:'Following a curve',appearance:'auto',ease:'linear',scenes:[{
    eyebrow:'01   /   TANGENCY',title:'What stays perpendicular as the circle grows?',
    subtitle:'The radius grows throughout the move. The angle starts changing later and stops sooner.',
    derive:{theta:mul('degrees',Math.PI/180)},steps:[pose(60,25),{
      ...pose(120,155),duration:2400,timeline:{tracks:[
        {target:['arc','@param.radius'],ease:'linear'},
        {target:'@param.degrees',from:300,to:2100,ease:'linear'}
      ]},
      expect:[
        {target:'rim-marker',at,equals:t=>expected(t)},
        {target:'label',at,equals:t=>expected(t,14)},
        {target:'rim-trace',anchor:'end',at,distanceTo:'rim-marker',equals:0},
        {target:'rim-tangent',at,distanceTo:'rim-marker',equals:0},
        {target:'rim-tangent',anchor:'end',at,equals:t=>expected(t,0,39)},
        {target:'arc',anchor:'start',at,equals:t=>[360-192*t,673]},
        {target:'radius',at,equals:t=>60+60*t,tolerance:.051}
      ]
    }]
  },{
    eyebrow:'02   /   DISCONTINUITY',title:'Why does the reciprocal split into two branches?',
    subtitle:'The function has no value at zero. Each branch gets its own stroke.',
    steps:[{duration:1100,transition:'dissolve',transitionReason:'Switch to an independent function plot.',
      nodes:[
        line('axis',125,485,1345,485,{stroke:'$muted',strokeWidth:2}),
        line('asymptote',735,218,735,754,{stroke:'$accent2',dash:'7 9',strokeWidth:3}),
        text('zero',735,786,'x = 0',{align:'middle',fill:'$accent2',size:27}),
        math('equation',1055,314,'y=\\frac{1}{x}',{size:51,fill:'$accent'}),
        branches.nodes
      ],expect:[
        {target:'inverse-0',anchor:'end',equals:[699.5,745]},
        {target:'inverse-1',anchor:'start',equals:[770.5,225]}
      ]}]
  }]};
};
