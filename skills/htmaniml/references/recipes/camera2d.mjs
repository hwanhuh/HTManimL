// A 120-unit grid stays on screen. One square spans 1 / zoom on either axis.
// The parabola is a single exact quadratic Bézier in world coordinates.
export default ({circle,line,path,text,numberText,math,expr})=>{
  const {add,sub,mul,div,pow,neg}=expr;
  const u=120,anchor=[608,460],viewport=[128,190,960,540];
  const derive={
    zoom:pow(2,'level'),step:div(1,'zoom'),height:mul('x','x'),slope:mul(2,'x'),
    point:[mul(u,'x'),mul(-u,'height')]
  };
  const camera2d={anchor,viewport,bind:{center:'point',zoom:'zoom'}};
  const fixed={fixed:true},rule={...fixed,stroke:'$line',strokeWidth:1.5};
  const ticks=(axis,n)=>Array.from({length:2*n+1},(_,k)=>{
    const i=k-n,id=axis+i,x=anchor[0]+u*i,y=anchor[1]-u*i;
    const value=add(axis==='x'?'x':'height',mul(i,'step'));
    const label={...fixed,precision:3,size:22,fill:i?'$muted':'$ink',weight:i?500:750,bind:{number:value}};
    return axis==='x'?[
      line(id+'-grid',x,190,x,737,rule),
      numberText(id,x,765,0,{...label,align:'middle'})
    ]:[
      line(id+'-grid',121,y,1088,y,rule),
      numberText(id,106,y,0,{...label,align:'end'})
    ];
  });
  const onTangent=d=>add('point',[d,neg(mul(d,'slope'))]);
  // At a horizontal offset h, (x+h)^2 exceeds the tangent by h^2.
  const h=mul(u,'step'),base=onTangent(h),tip=sub(base,[0,mul(h,'step')]);
  const reading=(id,y,label,key,suffix,precision,fill)=>[
    text(id+'-label',1170,y,label,{...fixed,size:25,weight:650,fill:'$muted'}),
    numberText(id,1168,y+65,0,{...fixed,size:54,weight:720,precision,suffix,fill,bind:{number:key}})
  ];
  const nodes=[
    ticks('x',3),ticks('y',2),
    line('bottom',128,730,1088,730,rule),line('left',128,190,128,730,rule),
    line('tangent',0,0,0,0,{stroke:'$accent2',bind:{from:onTangent(-500),to:onTangent(500),strokeWidth:mul(4,'step')}}),
    path('curve','M -600 -3000 Q 0 3000 600 -3000',{stroke:'$accent',bind:{strokeWidth:mul(6,'step')}}),
    line('gap',0,0,0,0,{stroke:'$ink',bind:{from:base,to:tip,strokeWidth:mul(4,'step')}}),
    [base,tip].map((position,i)=>circle('end'+i,0,0,0,{fill:'$ink',bind:{position,r:mul(5,'step')}})),
    circle('point',0,0,0,{fill:'$accent',stroke:'$bg',bind:{position:'point',r:mul(12,'step'),strokeWidth:mul(3,'step')}}),
    line('curve-key',1170,234,1224,234,{...fixed,stroke:'$accent',strokeWidth:6}),
    math('equation',1250,234,'y=x^2',{...fixed,size:39,fill:'$accent'}),
    line('tangent-key',1170,307,1224,307,{...fixed,stroke:'$accent2',strokeWidth:4}),
    text('tangent-name',1250,307,'Tangent',{...fixed,size:31,fill:'$accent2',weight:650}),
    reading('zoom',416,'Magnification','zoom','×',1,'$ink'),
    reading('gap-size',588,'Gap in grid squares','step','',3,'$ink')
  ];
  const pose=(x,level,caption)=>({params:{x,level},camera2d,nodes,caption,
    duration:level?1600:2600,ease:'linear'});
  const zoom=(level,caption)=>({
    ...pose(.5,level,caption),
    expect:[
      {target:'point',at:[0,.23,.5,.81,1],equals:anchor,tolerance:.05},
      {target:'gap',anchor:'start',at:[.23,.81],equals:[728,340],tolerance:.05},
      {target:'gap',anchor:'end',at:[.23,.81],equals:t=>[728,340-u/2**(level-1+t)],tolerance:.05},
      {target:'gap-size',at:[.23,.81,1],equals:t=>1/2**(level-1+t),tolerance:.0005}
    ]
  });
  return {title:'A parabola up close',appearance:'auto',scenes:[{
    title:'Why does a curve look straight up close?',derive,steps:[
      pose(-.5,0,'Follow the green point. The tangent turns as the point moves.'),
      {...pose(.5,0,'Measure the vertical gap one grid square to the right of the point.'),
        expect:[{target:'point',at:[0,.17,.5,.83,1],equals:anchor,tolerance:.05}]},
      zoom(1,'At twice the magnification, the gap spans half a square.'),
      zoom(2,'At 4× the gap spans a quarter of a square. What happens at 8×?'),
      zoom(3,'The gap is down to an eighth of a square. Each doubling halves it again.')
    ]
  }]};
};
