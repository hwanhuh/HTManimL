// A continuously growing SVG semicircle. Its point has a shorter clock.
export default ({expr,parametric,path,line,polyline,circle,text,math,numberText})=>{
  const L=(en,ko)=>({en,ko});
  const {add,mul,neg,cos,sin}=expr;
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
  const pose=(radius,degrees,proof=false)=>({
    camera2d:{center:[0,0],anchor:[552,673],zoom:3.2},params:{radius,degrees},nodes:[
      line('diameter',-133,0,133,0,{stroke:'$line',strokeWidth:.8}),
      path('arc',`M ${-radius} 0 A ${radius} ${radius} 0 0 1 ${radius} 0`,{stroke:'$muted',strokeWidth:1.6}),
      line('spoke',0,0,0,0,{stroke:'$ink',strokeWidth:1,bind:{to:point}}),
      circle('center',0,0,2.2,{fill:'$ink'}),
      text('origin',0,12,'O',{align:'middle',size:10,weight:650}),
      polyline('square',[],{stroke:'$accent2',strokeWidth:proof?1.65:.95,bind:{points:[
        add(point,inward),add(point,inward,along),add(point,along)]}}),
      nodes,text('label',0,0,'P',{align:'middle',size:11,weight:750,fill:'$accent',
        bind:{position:add(point,mul(14,normal('theta')))}}),
      proof?[
        math('circle-law',1080,329,'x^2+y^2=r^2',{fixed:true,size:44}),
        math('product',1080,437,"xx'+yy'=0",{fixed:true,size:44,fill:'$accent2'}),
      ]:[read('radius',L('Radius','반지름'),345,'radius'),read('angle',L('Sweep','회전각'),450,'degrees','°')],
      line('rule',1110,523,1470,523,{fixed:true,stroke:'$line',strokeWidth:2}),
      text('key',1110,596,L('Tangent at P','점 P에서의 접선'),{fixed:true,size:32,fill:'$accent2',weight:650}),
      text('relation',1110,646,proof?L('Perpendicular to OP','반지름 OP와 수직'):L('Watch the small square','작은 사각형을 보세요'),{fixed:true,size:28})
    ]});
  const at=[.08,.31,.499,.5,.501,.72,.92];
  // Compute expected *screen* positions independently of the point helper.
  const expected=(t,offset=0,along=0)=>{
    const a=(155-130*Math.max(0,Math.min(1,(t-.125)/.75)))*Math.PI/180;
    const r=(60+60*t+offset)*3.2;
    return [552+r*Math.cos(a)+along*3.2*Math.sin(a),673-r*Math.sin(a)+along*3.2*Math.cos(a)];
  };
  return {title:L('A moving tangent','움직이는 접선'),languages:['en','ko'],appearance:'auto',ease:'linear',scenes:[{
    eyebrow:L('01   /   TANGENCY','01   /   접선'),title:L('What stays perpendicular as the circle grows?','원이 커져도 직각을 이루는 두 선은?'),
    subtitle:L('The radius grows throughout the move. The angle starts changing later and stops sooner.','반지름은 계속 커집니다. 점 P는 조금 늦게 돌기 시작하고 먼저 멈춥니다.'),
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
    },{
      ...pose(120,50,true),duration:2600,
      title:L('Why a right angle?', '왜 직각일까?'),
      subtitle:L('Hold the radius fixed. Differentiate the circle equation as P moves.',
        '반지름을 고정하고, 점 P가 움직이는 동안 원의 방정식을 시간에 대해 미분해 봅시다.'),
      caption:L('The dot product of the radius and the velocity is zero. The tangent follows the velocity.',
        '반지름과 속도 벡터의 내적은 0입니다. 접선은 속도 벡터와 나란합니다.'),captionAt:.8,
      timeline:{tracks:[
        {target:['@title','@subtitle'],from:0,to:420},
        {target:'@param.degrees',from:420,to:2070,ease:'linear'},
        {target:['radius','radius-label','angle','angle-label'],to:310},
        {target:'circle-law',from:350,to:700},
        // The geometric witness cues the zero in the equation.
        {target:'square',from:900,to:1300},
        {target:'product',from:1250,to:1690},
        {target:'relation',from:1680,to:1990}
      ]},
      expect:[{target:'rim-marker',at,equals:t=>{
        const a=(25+105*Math.max(0,Math.min(1,(t*2600-420)/1650)))*Math.PI/180;
        return [552+384*Math.cos(a),673-384*Math.sin(a)];
      }}]
    }]
  }]};
};
