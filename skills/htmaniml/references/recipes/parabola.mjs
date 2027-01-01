// One input. The curve is static, every moving mark uses the current x.
export default ({axes,plot,circle,line,numberText,math,expr})=>{
  const {add,mul}=expr;
  const chart=axes('plot',160,230,900,540,{
    xDomain:[-.5,2.5],yDomain:[-1,5],xTicks:[0,.5,1,1.5,2],yTicks:[0,1,2,3,4,5]
  });
  const curve=Array.from({length:129},(_,i)=>{
    const x=-.5+2.7*i/128;
    return [x,x*x];
  });
  const derive={height:mul('x','x'),slope:mul(2,'x')};
  const tangentAt=d=>chart.point(add('x',d),add('height',mul(d,'slope')));
  const reading=(id,y,label,name,fill)=>[
    math(id+'-label',1180,y,label,{size:38,fill}),
    numberText(id,1470,y,0,{precision:2,align:'end',size:43,fill,bind:{number:name}})
  ];
  const nodes=[
    chart.nodes,plot('curve',chart,curve,{strokeWidth:5}),
    line('tangent',0,0,0,0,{stroke:'$accent2',strokeWidth:5,
      bind:{from:tangentAt(-.44),to:tangentAt(.22)}}),
    circle('point',0,0,12,{fill:'$accent',stroke:'$bg',strokeWidth:3,
      bind:{position:chart.point('x','height')}}),
    reading('input',360,'x','x','$ink'),
    reading('height',490,'x^2','height','$accent'),
    reading('slope',620,'2x','slope','$accent2')
  ];
  return {title:'A moving tangent',appearance:'auto',scenes:[{
    title:'How steep is the parabola here?',derive,
    steps:[
      {params:{x:0},nodes},
      {params:{x:2},nodes,duration:1500,timeline:{tracks:[{target:'@param.x',ease:'linear'}]},
        // Check screen coordinates independently of the chart's transform.
        expect:[
          {target:'point',at:[.17,.5,.83],equals:t=>[310+600*t,680-360*t*t],tolerance:.5},
          {target:'tangent',anchor:'end',at:[.17,.5,.83],
            equals:t=>[376+600*t,680-360*t*t-79.2*t],tolerance:.5},
          {target:'height',at:[.17,.5,.83],equals:t=>4*t*t,tolerance:.005},
          {target:'slope',at:[.17,.5,.83],equals:t=>4*t,tolerance:.005}
        ]}
    ]
  }]};
};
