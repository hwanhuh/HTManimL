// A perspective camera, a reference ring, and a sequence of equal gates.
// Coordinates are in metres. Three.js runs once, while building the deck.
// Additional paints for diagrams, ordered light then dark.
const appearance={
  '#adbfcb':'muted',
  '#ffc172':['#a94616','#ffac68'],
  '#84bcff':['#2458ae','#84bcff']
};
export default ({THREE,fromThree,view3d,dollyZoom,text,numberText,line,math,tex,circle,link})=>{
  const L=(ko,en)=>({ko,en}), mint='#72f2d8', gold='#ffc172', muted='#adbfcb';
  const title=L('돌리 줌은 왜 배경만 당겨 보일까?', 'Why does the background move in a dolly zoom?');
  const studio=new THREE.Group(), box=new THREE.BoxGeometry();
  function add(name,geometry,color,x=0,y=0,z=0){
    const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color}));
    mesh.name=name;
    mesh.position.set(x,y,z);
    studio.add(mesh);
    return mesh;
  }
  add('ring',new THREE.TorusGeometry(1.4,.036,10,96),gold);
  add('knot',new THREE.TorusKnotGeometry(.64,.193,132,16,2,3),mint).rotation.set(.3,-.38,.52);
  for(let i=0;i<6;i++){
    const z=-4-i*3.8, shade=['#5789ac','#3e7397','#336283','#294f70','#264765','#243e56'][i];
    for(const sign of [-1,1]){
      add('post'+i+sign,box,shade,sign*3.06,0,z).scale.set(.12,4.8,.18);
      add('beam'+i+sign,box,shade,0,sign*2.46,z).scale.set(6.24,.12,.18);
    }
  }
  const objects=fromThree('set',studio);
  const wide={yaw:0,pitch:0,distance:5,fov:55,target:'set:ring'};
  const long=dollyZoom(wide,20);
  const cameras=[
    {yaw:-32,pitch:16,roll:-3,fov:42,target:[0,0,-3.36],distance:11.2},
    {...wide,keyframes:[{at:.38,yaw:-23,pitch:4,roll:2,distance:8.2,fov:45,target:[0,0,-.58]}]},
    long,wide,{...wide,distance:long.distance},long
  ];
  // The left post stays clear of the knot as the oblique shot turns head-on.
  // Place both pins a little way inside it, on the beams.
  // Its vertical extent is 4.92 m, 4 m behind the 2.8 m ring.
  const blue='#84bcff', gate=y=>[-2.85,y*2.46,-4];
  const framing=2.8/(2*wide.distance*Math.tan(wide.fov*Math.PI/360));
  const labels=[
    [L('고리를 그대로 두고\n배경만 키울 수 있을까?', 'Can we enlarge\njust the backdrop?'),
     L('고리 뒤로 똑같은 문틀 여섯 개가 있습니다.\n첫 문틀의 파란 두 점을 따라가 보세요.', 'Six identical gates stand behind the ring.\nFollow the blue dots on the first gate.')],
    [L('두 높이가 거의\n같아 보입니다.', 'Start with a\nnear match.'),
     L('지름 2.8 m인 고리에서 5 m 떨어져 있습니다.\n고리와 문틀이 화면 높이의 절반쯤 됩니다.', 'Stand 5 m from the 2.8 m ring.\nBoth spans fill about half the view.')],
    [L('뒤로 물러나며\n줌 인하면?', 'Pull back and\nzoom in.'),
     L('고리는 눈금에 그대로 걸려 있습니다.\n4 m 뒤의 문틀은 화면의 74%를 채웁니다.', 'The ring still meets both marks.\nThe gate 4 m behind it now fills 74%.')],
    [L('처음 자리로\n돌아오면?', 'Move back to\nthe starting point.'),
     L('고리까지는 5 m, 문틀까지는 9 m입니다.\n4 m 차이가 가까이서 더 크게 작용합니다.', 'The ring is 5 m away, the gate 9 m.\nThat 4 m gap matters more up close.')],
    [L('화각을 그대로 두고\n물러나면?', 'Pull back with\nthe lens fixed.'),
     L('화각은 여전히 55도입니다.\n고리는 처음 크기의 3분의 1로 줄어듭니다.', 'At 55° both spans shrink. The ring\nis about a third of its original size.')],
    [L('이번엔 렌즈만\n바꾸면?', 'Now change\nonly the lens.'),
     L('두 높이가 같은 비율로 커집니다.\n문틀과 고리의 크기 비는 거리가 정합니다.', 'Both spans grow by the same factor.\nTheir ratio depends on camera position.')]
  ];
  // Reuse the projection law with a new physical height and a new depth.
  // The angular factor stays in place as the witness changes.
  const projection=rear=>{
    const color=rear?blue:gold;
    const tint=(name,value)=>tex`{\color{${color}}\term{${name}}{${value}}}`;
    return tex`${tint('span',rear?'s_G':'s_R')}=\frac{${tint('height',rear?'4.92':'2.8')}}{2\term{depth}{${rear?'(d+4)':'d'}}\term{lens}{\tan(\theta/2)}}`;
  };
  function drawing(i){
    const camera=cameras[i], rear=i===2||i===3;
    const scale=140/(camera.distance*Math.tan(camera.fov*Math.PI/360));
    const read=(id,x,y,initial,property,opts)=>numberText(id,x,y,initial,{
      size:26,fill:mint,font:'mono',readout:{view:'studio',property},...opts
    });
    const T=(id,x,y,value,size,o={})=>text(id,x,y,value,{size,...o});
    return [
      view3d('studio',608,132,944,620,{objects,camera,interactive:true,label:'A gold ring in front of six blue gates'}),
      T('kicker',80,68,'PERSPECTIVE     /     DOLLY ZOOM',21,{font:'mono',fill:mint,tracking:1.3}),
      T('lens',1520,68,['SETUP','REFERENCE','DOLLY + ZOOM','REVERSE','DOLLY ONLY','ZOOM ONLY'][i],20,{font:'mono',fill:muted,align:'end'}),
      line('top',80,107,1520,107,{stroke:'$line',strokeWidth:1.5}),
      T('headline',78,231,labels[i][0],56,{weight:720,lineHeight:77,tracking:-2,maxWidth:526,span:.32}),
      T('description-'+i,81,371,labels[i][1],28,{lineHeight:45,fill:muted,maxWidth:516}),
      i>0&&T('frontal',81,470,rear?L('첫 문틀의 높이 · 정면 투영','First gate · front view'):L('고리의 지름 · 정면 투영','Ring diameter · front view'),23,{fill:rear?blue:gold}),
      i===0?T('question',81,558,L('카메라와 렌즈만 움직여 봅시다.', 'Move the camera. Change the lens.'),31,{fill:gold,maxWidth:510}):
        math('framing',81,553,projection(rear),{size:44,maxWidth:500}),
      ...(i===0?[]:[-1,1].flatMap(side=>{
        const y=442+side*310*framing;
        return [line('left'+side,944,y,1043,y,{stroke:gold,strokeWidth:2}),
          line('right'+side,1117,y,1216,y,{stroke:gold,strokeWidth:2})];
      })),
      // The white center of each pin stays glued to the physical rim.
      // The two pairs of screen-space marks retain the original framing.
      ...[-1,1].map(side=>circle('rim'+side,0,0,7.5,{fill:'$bg',stroke:gold,strokeWidth:3.5,
        pin:{view:'studio',point:[0,1.4*side,0]},opacity:i?1:0})),
      [-1,1].map(side=>circle('beam'+side,0,0,7.5,{fill:'$bg',stroke:blue,strokeWidth:3.5,
        pin:{view:'studio',point:gate(side)}})),
      link('gate-span','beam1','beam-1',{sourceSide:'center',targetSide:'center',gap:9,stroke:blue,strokeWidth:2.2,dash:'5 8'}),
      i>0&&circle('ring-key',91,661,7,{stroke:gold,strokeWidth:3,fill:'$bg'}),
      i>0&&circle('gate-key',91,713,7,{stroke:blue,strokeWidth:3,fill:'$bg'}),
      i>0&&read('fraction',117,661,scale,'heightPercent',{
        readout:{view:'studio',property:'heightPercent',points:[[0,-1.4,0],[0,1.4,0]]},
        precision:1,prefix:L('현재 시점 · 화면 높이의 ','Current view · '),suffix:L('%','% of frame height'),size:22,fill:gold
      }),
      i>0&&read('gate-height',117,713,246/((camera.distance+4)*Math.tan(camera.fov*Math.PI/360)),'heightPercent',{
        readout:{view:'studio',property:'heightPercent',points:[gate(-1),gate(1)]},
        precision:1,prefix:L('첫 문틀 · 화면 높이의 ','First gate   · '),suffix:L('%','% of frame height'),size:22,fill:blue
      }),
      line('bottom',80,776,1520,776,{stroke:'$line',strokeWidth:1.5}),
      read('distance',80,832,camera.distance,'distance',{prefix:'$d =$ ',suffix:' m',precision:2}),
      read('lens-angle',330,832,camera.fov,'fov',{prefix:'$\\theta =$ ',suffix:'°',precision:1}),
      T('hint',1520,832,L('드래그로 회전  ·  더블클릭으로 시점 복원','Drag to inspect  ·  Double-click to restore the camera'),23,{align:'end',fill:muted})
    ];
  }
  function shot(camera,i){
    const nodes=drawing(i);
    if(!i)return {nodes,duration:0};
    const stop=[0,1800,2470,2040,1850,1860][i];
    const expect=[
      {target:'fraction',equals:i===4?18.2:53.8,tolerance:.05},
      {target:'gate-height',equals:[0,52.5,74.4,52.5,25.2,74.4][i],tolerance:.05},
      {target:'lens-angle',equals:i===2||i===5?20:55},
      {target:'framing',contains:i===2||i===3?'(d+4)':'2.8'},
      // Independently measure the physical pins. Their screen separation
      // stays fixed on the ring, even while the gate grows behind it.
      {target:'beam1',distanceTo:'beam-1',equals:620*4.92/((camera.distance+4)*2*Math.tan(camera.fov*Math.PI/360))},
      ...(i===2||i===3?[{target:'fraction',at:[.23,.45,.74],equals:53.8,tolerance:.05},
        {target:'rim1',at:[.23,.45,.74],distanceTo:'rim-1',equals:620*framing}]:[]),
      ...(i===5?[{target:'distance',at:.55,equals:14.76,tolerance:.005}]:[])
    ];
    return {nodes,expect,duration:stop+700,timeline:{
      cues:{move:260,measure:stop,read:'measure+260'},
      tracks:[
        {target:'headline',to:920,label:'Question'},
        {target:'studio',channel:'camera',from:'move',to:'measure',ease:[.4,0,.35,1],label:'Camera and lens'},
        {target:['rim-1','rim1'],from:100,to:450,label:'Rim markers'},
        ...(i===1?[{target:['fraction','ring-key','gate-height','gate-key'],from:'measure-100',to:'read',label:'Two projected spans'}]:[]),
        {target:['framing','frontal'],from:i===1?'measure-390':100,to:i===1?'read':1080,label:'Projection law'},
        {target:'description-'+(i-1),to:'move',label:'Release observation'},
        {target:'description-'+i,from:'measure',to:'end-40',label:'Observation'},
        ...(i===1?[{target:['left-1','left1','right-1','right1'],from:'measure-300',to:'read',label:'Reference'}]:[])
      ]}};
  }
  return {title,appearance,inlineMath:true,lang:'en',languages:['en','ko'],theme:{bg:'#09131e',ink:'#f5f4ee',accent:mint,line:'#304456'},
    scenes:[{id:'zoom',bare:true,title,steps:cameras.map(shot)}]};
};
