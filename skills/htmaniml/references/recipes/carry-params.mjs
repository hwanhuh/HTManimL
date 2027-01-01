// One continuous two-second move. Each scene owns its own copy of the relationship.
export default ({axes,plot,circle,numberText,expr})=>{
  const title='Halfway from 0 to 2, is the point halfway up?';
  const chart=axes('axes',280,300,800,400,{xDomain:[0,2],yDomain:[0,4],yTicks:[1,2,3,4]});
  const curve=Array.from({length:101},(_,i)=>[i/50,(i/50)**2]);
  const derive={height:expr.mul('u','u')};
  const nodes=[
    chart.nodes,plot('curve',chart,curve,{stroke:'$muted',strokeWidth:5}),
    circle('point',0,0,14,{fill:'$accent',bind:{position:chart.point('u','height')}}),
    numberText('input',1180,445,0,{prefix:'u = ',size:40,precision:2,bind:{number:'u'}}),
    numberText('height',1180,525,0,{prefix:'u² ≈ ',size:40,precision:2,fill:'$accent',bind:{number:'height'}})
  ];
  const at=[.25,.5,.75,1];
  return {title,appearance:'auto',scenes:[
    {title,derive,steps:[{nodes,params:{u:0}}]},
    {title,derive,steps:[{
      nodes,params:{u:2},carryParams:['u'],duration:2000,ease:'linear',
      captionAt:.8,caption:'At the midpoint, the height was 1. That’s a quarter of the final height.',
      expect:[
        {target:'point',at,equals:t=>[280+800*t,700-400*t*t],tolerance:.5},
        {target:'height',at,equals:t=>4*t*t,tolerance:.005}
      ]
    }]}
  ]};
};
