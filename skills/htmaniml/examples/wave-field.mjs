// The side view measures a chord of the surface along one arrow's heading.
// Keep its horizontal run fixed. Only the heights change between the two
// sampled waves, so the chord's slope interpolates on the same clock.
export default function({points3d,vectors3d,view3d,text,numberText,line,circle,link}){
  const bi=(ko,en)=>({ko,en}), title=bi('수면 위의 벡터장','A vector field on water');
  const row=32*50+14,run=.14;
  function sheet(t){
    const wave=(x,z)=>.38*Math.cos(1.85*x+z-t)+.19*Math.sin(3.2*z+.7*x+.5*t);
    const field=(w,h,bias=0)=>Array.from({length:w*h},(_,i)=>{
      const x=8*((i%w+.5)/w-.5),z=4*((Math.floor(i/w)+.5)/h-.5);
      return [x,wave(x,z)+bias,z];
    });
    const start=field(50,40,.085);
    const end=start.map(([x,,z])=>{
      const theta=.76*Math.sin(.85*x)+.53*z;
      x+=run*Math.cos(theta);z+=run*Math.sin(theta);
      return [x,wave(x,z)+.085,z];
    });
    return {slope:(end[row][1]-start[row][1])/run,objects:[
      points3d('surface',field(250,200),{color:'$accent',size:1.75}),
      vectors3d('flow',start,end,{color:'$accent2',width:1.8})]};
  }
  const atRest=sheet(0),crest=sheet(2.7);
  const witness=end=>({view:'water',point:{object:'flow',index:row,end}});
  // An orthographic side view of the same arrow, at the same horizontal
  // scale and on the same level line even when the audience orbits the wave.
  const side=slope=>[
    text('side',1350,236,bi('화살표의 옆모습','Arrow from the side'),{size:27,weight:650,align:'middle'}),
    line('level',1196,426,1504,426,{stroke:'$muted',strokeWidth:2.5}),
    line('rise',1450,426,1450,426-200*slope,{stroke:'$accent',strokeWidth:3,dash:'6 6'}),
    line('profile',1250,426,1450,426-200*slope,{stroke:'$accent2',strokeWidth:6,arrow:true}),
    circle('base',1250,426,7,{fill:'$ink'}),
    numberText('slope',1350,625,slope,{prefix:bi('기울기  ','Slope  '),precision:2,size:32,weight:700,align:'middle'})
  ];
  const captions=[
    bi('원 안의 화살표를 보세요. 파도가 지나가면 기울기의 부호가 바뀔까요?',
      'Watch the circled arrow. Will its slope change sign as the wave passes?'),
    bi('화살표가 아래를 향합니다. 화면을 옆으로 옮겨도 기울기가 바뀔까요?',
      'The arrow now points downhill. Will sliding the view change its slope?'),
    bi('화면을 옮겨도 기울기는 그대로입니다. 파도가 돌아오면 어떻게 될까요?',
      'The slide left the slope unchanged. What happens when the wave returns?'),
    bi('화살표가 다시 위를 향합니다. 파도를 드래그해 다른 각도에서도 확인해 보세요.',
      'The arrow points uphill again. Drag the wave to check from another angle.')
  ];
  function step(i,{objects,slope},yaw,pitch,shift){
    const slide=i===2,back=i===3;
    const duration=slide?2100:4200;
    const tilt=back?{from:1440,to:3500}:{from:120,to:2080};
    const orbit=back?{from:80,to:1290}:{from:2220,to:3530};
    const timeline=i?{tracks:[
      ...(slide?[{target:'water',from:100,to:1400,label:'Translate the surface'}]:[
        {target:'water',channel:'objects',...tilt,label:'Tilt the field'},
        {target:['profile','rise','slope'],...tilt,label:'Read the same slope from the side'},
        {target:'water',channel:'camera',...orbit,label:'Orbit a still wave'},
        ...(back?[{target:'water',...orbit,label:'Restore the framing'}]:[])
      ]),
      {target:'caption',from:slide?1450:3570,label:'Answer after the motion'}
    ]}:undefined;
    const samples=[.15,.5,.83,1];
    return {duration,timeline,expect:[
      {target:'witness',anchor:'start',at:i?samples:1,distanceTo:'locator',equals:0},
      {target:'witness',anchor:'end',at:i?samples:1,distanceTo:'tip',equals:0},
      {target:'profile',anchor:'end',at:i?samples:1,distanceTo:{target:'rise',anchor:'end'},equals:0},
      {target:'slope',at:slide?[.1,.5,.9,1]:i===1?[.5,.72,1]:1,equals:slope,tolerance:.005},
      ...(i?[{target:'caption',at:.64,equals:captions[i-1]}]:[])
    ],nodes:[
      text('headline',88,98,title,{size:49,weight:720}),
      text('cloud',1145,94,bi('점 50,000개','50,000 points'),{align:'end',fill:'$accent',size:27,weight:600}),
      text('vectors',1512,94,bi('벡터 2,000개','2,000 vectors'),{align:'end',fill:'$accent2',size:27,weight:600}),
      line('rule',88,141,1512,141,{stroke:'$line',strokeWidth:1.5}),
      view3d('water',12+shift,151,1140,600,{renderScale:1,objects,interactive:true,
        camera:{yaw,pitch,distance:10,fov:32},label:'Wave surface with a vector field'}),
      circle('locator-halo',0,0,29,{pin:witness('from'),fill:'$bg',opacity:.87}),
      circle('locator',0,0,27,{pin:witness('from'),fill:'none',stroke:'$ink',strokeWidth:2.5}),
      circle('tip',0,0,1,{pin:witness('to'),fill:'$accent2'}),
      link('witness','locator','tip',{sourceSide:'center',targetSide:'center',gap:0,
        stroke:'$accent2',strokeWidth:3.5,arrow:true}),
      ...side(slope),
      text('caption',800,823,captions[i],{align:'middle',size:29,fill:'$muted',maxWidth:1440})
    ]};
  }
  return {title,lang:'en',languages:['en','ko'],appearance:'auto',scenes:[{title,bare:true,steps:[
    step(0,atRest,-17,26,0),step(1,crest,21,33,0),step(2,crest,21,33,96),step(3,atRest,-17,26,0)
  ]}]};
}
