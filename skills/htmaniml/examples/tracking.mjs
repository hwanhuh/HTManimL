// Build with node scripts/deck.mjs build examples/tracking.mjs tracking.html
// Both cameras see the same motion. The left one interpolates two target poses.
export default ({view3d,sphere3d,box3d,mesh3d,circle,line,text,link})=>{
  const L=(en,ko)=>({en,ko});
  const height=460,cy=498,centers=[430,1170],views=['poses','live'];
  function shot(i,k){
    const id=views[i],cx=centers[i],orbit=k===2;
    const camera={...(i?{track:'ball'}:{target:'ball'}),distance:6,fov:orbit?38:44,
      yaw:orbit?-36:0,pitch:orbit?36:20,
      // Keep the left pan linear. The right keyframe inherits the live aim.
      ...(orbit?{keyframes:[{at:.55,yaw:-19,pitch:24,fov:41,...(i?{}:{target:[2-4*.55,0,0]})}]}:{})};
    const r=.7,depth=orbit?1.25:.85;
    const runway=mesh3d('runway',{
      positions:[-4,-r,-depth,-4,-r,depth,4,-r,depth,4,-r,-depth],
      faces:[[0,1,2,3]]
    },{morph:true,color:'$line'});
    // The midpoint of the near edge follows the widening quad.
    const zero={view:id,point:{object:'runway',triangle:0,weights:[0,.5,.5]}};
    const ticks=Array.from({length:15},(_,j)=>box3d('tick'+j,[(j-7)/2,-r+.005,depth-.3],
      [j===7?.045:.025,.01,j%2?.46:.18],{color:j===7?'$accent':'$muted'}));
    return [
      text(id+'-label',cx,261,i?L('Track the ball','공을 따라가기'):L('Aim between endpoints','두 위치 사이를 이동하기'),
        {size:30,weight:700,fill:i?'$accent':'$ink',align:'middle'}),
      view3d(id,cx-340,cy-height/2,680,height,{camera,interactive:true,
        label:i?'The camera follows the moving ball':'The camera moves between the start and end positions',
        objects:[runway,ticks,sphere3d('ball',[k===1?2:-2,0,0],r,{color:'$accent2'})]}),
      circle(id+'-zero',0,0,5,{pin:zero,fill:'$accent'}),
      text(id+'-origin',0,0,'0 m',{pin:zero,offset:[0,28],size:23,align:'middle',fill:'$accent'}),
      // A stationary sight and the projected center of the moving sphere.
      [0,1,2,3].map(j=>{
        const a=j*Math.PI/2,x=Math.cos(a),y=Math.sin(a);
        return line(id+'-sight'+j,cx+13*x,cy+13*y,cx+28*x,cy+28*y,{stroke:'$ink',strokeWidth:3});
      }),
      // Measure the actual image-space miss, even on the return orbit.
      // On the tracked side the endpoints coincide, so no line is visible.
      circle(id+'-aim',cx,cy,2,{fill:'$ink'}),
      link(id+'-miss',id+'-aim',id+'-dot',{sourceSide:'center',targetSide:'center',
        gap:0,stroke:'$ink',strokeWidth:3,dash:'7 5'}),
      circle(id+'-dot',0,0,6,{pin:{view:id,point:'ball'},fill:'$bg',stroke:'$ink',strokeWidth:2})
    ];
  }
  const pose=k=>({nodes:[shot(0,k),shot(1,k),line('divider',800,245,800,740,{stroke:'$line',strokeWidth:2})]});
  const move={duration:2000,ease:'linear',timeline:{tracks:[
    {target:views,channel:'objects',objects:['ball'],to:1000,label:'Move four meters'},
    {target:views,channel:'camera',to:2000,label:'Complete the shot'}
  ]}};
  const at=[.17,.36,.5,.74,.93,1];
  const drifting=at.slice(0,-1);
  const centered={target:'live',object:'ball',at,equals:[centers[1],cy],tolerance:.5};
  return {title:L('Keeping a moving subject in frame','움직이는 피사체 추적하기'),languages:['en','ko'],appearance:'auto',scenes:[{
    title:L('Why does the ball drift off center?','공이 왜 화면 중앙에서 벗어날까?'),
    subtitle:L('The ball travels four meters in one second. Each shot lasts two seconds.','공은 1초 동안 4 m를 움직입니다. 카메라의 이동 시간은 2초입니다.'),
    steps:[
      {...pose(0),caption:L('Watch the dot at the center of each crosshair. Which one will drift?','십자선 가운데 놓인 점을 보세요. 어느 쪽이 먼저 벗어날까요?')},
      {...pose(1),...move,captionAt:.56,caption:L('The ball stops after one second. The gap closes as the left camera catches up.','1초 만에 공이 멈춥니다. 왼쪽 카메라가 따라잡는 동안 점선이 짧아집니다.'),
        expect:[centered,
          {target:'poses-miss',anchor:'start',at:drifting,equals:[centers[0],cy],tolerance:.5},
          {target:'poses-miss',anchor:'end',at:drifting,distanceTo:'poses-dot',equals:0,tolerance:.5},
          {target:'poses-miss',at:1,visible:false},
          {target:'poses',object:'ball',at,tolerance:.5,
          equals:t=>[centers[0]+4*Math.min(t,1-t)*height/(12*Math.tan(22*Math.PI/180)),cy]}]},
      {...pose(2),...move,captionAt:.56,caption:L('On the return trip, the right camera keeps the ball centered as it turns and zooms.','오른쪽 카메라는 돌아가며 확대하는 동안에도 공을 화면 중앙에 둡니다.'),
        expect:[centered,{target:'live-dot',at,equals:[centers[1],cy],tolerance:.5}]}
    ]
  }]};
};
