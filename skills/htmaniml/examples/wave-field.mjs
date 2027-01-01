// A sampled height field with short arrows joining two points just above it.
// The two keyframes share the same row order. Both endpoints of every
// arrow interpolate with the grid. This is an illustration of a vector field.
export default function({points3d,vectors3d,view3d,text,line,circle,link}){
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
  // Stay on the same arrow through the change of slope, orbit and slide.
  const witness=end=>({view:'water',point:{object:'flow',index:30*50+11,end}});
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
    return {duration,timeline,caption,
      expect:move?[
        {target:'witness',anchor:'start',at:[.15,.5,.85,1],distanceTo:'locator',equals:0},
        {target:'witness',anchor:'end',at:[.15,.5,.85,1],distanceTo:'tip',equals:0}
      ]:undefined,nodes:[
      text('headline',88,98,title,{size:49,weight:720}),
      text('cloud',1145,94,bi('점 50,000개','50,000 points'),{align:'end',fill:'$accent',size:27,weight:600}),
      text('vectors',1512,94,bi('벡터 2,000개','2,000 vectors'),{align:'end',fill:'$accent2',size:27,weight:600}),
      line('rule',88,141,1512,141,{stroke:'$line',strokeWidth:1.5}),
      view3d('water',80+shift,151,1440,600,{renderScale:1,objects,interactive:true,
        camera:{yaw,pitch,distance:9.3,fov:32},label:'Wave surface with a vector field'}),
      // The highlight connects the actual projected endpoints of this row.
      circle('locator-halo',0,0,29,{pin:witness('from'),fill:'$bg',opacity:.87}),
      circle('locator',0,0,27,{pin:witness('from'),fill:'none',stroke:'$ink',strokeWidth:2.5}),
      circle('tip',0,0,1,{pin:witness('to'),fill:'$accent2'}),
      link('witness','locator','tip',{sourceSide:'center',targetSide:'center',gap:0,
        stroke:'$accent2',strokeWidth:3.5,arrow:true}),
      text('caption',800,823,caption,{align:'middle',size:29,fill:'$muted'})
    ]};
  }
  return {title,lang:'en',languages:['en','ko'],appearance:'auto',scenes:[{title,bare:true,steps:[
    step(atRest,-17,26,0,bi('원 안의 화살표를 보세요. 파도가 지나가면 어떻게 기울까요?','Watch the circled arrow. Which way will it tilt as the wave passes?')),
    step(crest,21,33,0,bi('시점이 돌기 전부터 수면의 경사에 따라 화살표가 기울어집니다.','The arrow tilts with the slope before the camera even turns.'),'orbit'),
    step(crest,21,33,76,bi('이번엔 화살표의 기울기와 시점을 고정하고 화면만 옮깁니다.','Now the whole view slides. The arrow keeps exactly the same tilt.'),'slide'),
    step(atRest,-17,26,0,bi('표시한 화살표가 처음 위치로 돌아왔습니다. 드래그해 옆에서도 보세요.','The arrow is back where it started. Drag to see the wave from the side.'),'orbit')
  ]}]};
}
