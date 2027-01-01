// A sampled height field with short arrows joining two points just above it.
// The two keyframes share the same row order. Both endpoints of every
// arrow interpolate with the grid. This is an illustration of a vector field.
export default function({points3d,vectors3d,view3d,text,line}){
  const bi=(ko,en)=>({ko,en}), title=bi('수면 위의 벡터장','A vector field on water');
  function sheet(t){
    const wave=(x,z)=>.38*Math.cos(1.85*x+z-t)+.19*Math.sin(3.2*z+.7*x+.5*t);
    const field=(w,h,bias=0)=>Array.from({length:w*h},(_,i)=>{
      const x=8*((i%w+.5)/w-.5),z=4*((Math.floor(i/w)+.5)/h-.5);
      return [x,wave(x,z)+bias,z];
    });
    const start=field(50,40,.085);
    const end=start.map(([x,,z])=>{
      const theta=.76*Math.sin(.85*x+t)+.53*z;
      x+=.14*Math.cos(theta);z+=.14*Math.sin(theta);
      return [x,wave(x,z)+.085,z];
    });
    return [points3d('surface',field(250,200),{color:'$accent',size:1.75}),
      vectors3d('flow',start,end,{color:'$accent2',width:1.8})];
  }
  const atRest=sheet(0),crest=sheet(2.7);
  function step(objects,yaw,pitch,shift,caption,move){
    const slide=move==='slide';
    const duration=slide?2100:4200;
    // Show the change in slope from a stable viewpoint before orbiting.
    // On the next click only the panel and its caption need to move.
    const timeline=move?{tracks:[
      {target:'caption',from:80,to:730,label:'Read the cue'},
      ...(slide?[{target:'water',from:280,to:1870,label:'Translate the panel'}]:[
        {target:'water',channel:'objects',from:180,to:3240,label:'Tilt the field'},
        {target:'water',channel:'camera',from:980,to:3990,label:'Orbit the wave'}
      ])
    ]}:undefined;
    return {duration,timeline,caption,nodes:[
      text('headline',88,98,title,{size:49,weight:720}),
      text('cloud',1145,94,bi('점 50,000개','50,000 points'),{align:'end',fill:'$accent',size:27,weight:600}),
      text('vectors',1512,94,bi('벡터 2,000개','2,000 vectors'),{align:'end',fill:'$accent2',size:27,weight:600}),
      line('rule',88,141,1512,141,{stroke:'$line',strokeWidth:1.5}),
      view3d('water',80+shift,151,1440,600,{renderScale:1,objects,interactive:true,
        camera:{yaw,pitch,distance:9.3,fov:32},label:'Wave surface with a vector field'}),
      text('caption',800,823,caption,{align:'middle',size:29,fill:'$muted'})
    ]};
  }
  return {title,lang:'en',languages:['en','ko'],appearance:'auto',scenes:[{title,bare:true,steps:[
    step(atRest,-17,26,0,bi('수면을 드래그해 파도를 옆에서 보세요.','Drag to see the waves from the side.')),
    step(crest,21,33,0,bi('파도의 경사가 바뀌면 화살표도 함께 기울어집니다.','The arrows tilt with the changing slope of the water.'),'orbit'),
    step(crest,21,33,76,bi('시점을 고정하면 수면을 다시 그리지 않고 통째로 옮길 수 있습니다.','With the view fixed, the entire surface can slide without a redraw.'),'slide'),
    step(atRest,-17,26,0,bi('탐색 막대를 뒤로 끌면 같은 파동을 거꾸로 볼 수 있습니다.','Drag the timeline back to reverse the wave.'),'orbit')
  ]}]};
}
