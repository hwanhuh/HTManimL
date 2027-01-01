// Two different paths between closed surfaces. A triangle count is an
// input fact. The intermediate shapes illustrate two interpolation rules.
const copy=(en,ko)=>({en,ko});
// Additional paints for diagrams, ordered light then dark.
const appearance={
  '#33515b':'line',
  '#ffb16f':'accent2',
  '#37515a':'line',
  '#779099':'muted',
  '#233942':['#e6ebec','#24323a'],
  '#2c444d':['#d3dddf','#34464e'],
  '#34615b':['#dcf1eb','#27564d'],
  '#a5c5e1':['#7aacca','#a5c5e1'],
  '#8cdbcc':['#65c8b1','#8cdbcc'],
  '#90e3ca':['#6dc7b0','#90e3ca']
};
export default function({view3d,mesh3d,THREE,fromThree,math,tex,circle,text,numberText,line,polyline,group}){
  const ink='#f5f3e9',paper='#101a20',mint='#92ebcd',gold='#ffbd7d',muted='#a5b8bf';
  const theme={bg:paper,ink,muted,accent:mint,accent2:gold,line:'#35505a',
    font:'"Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", Arial, sans-serif'};
  const range=n=>Array.from({length:n},(_,i)=>i);
  const T=(id,x,y,value,size,fill=ink,o={})=>text(id,x,y,value,{size,fill,weight:550,...o});
  const M=(id,x,y,value,size,fill)=>math(id,x,y,value,{size,fill,maxWidth:648,morph:false});
  const L=(id,x,y,u,v,c=muted,w=2,o={})=>line(id,x,y,u,v,{stroke:c,strokeWidth:w,...o});
  const mid={align:'middle'},mono={font:'mono',tracking:.7};
  const marker=(id,x,y,r,fill)=>circle(id,x,y,r,{fill});
  const ring=(id,x,y,r,c,w)=>circle(id,x,y,r,{fill:'none',stroke:c,strokeWidth:w});
  const model=g=>fromThree('body',g)[0].geometry;
  const box=model(new THREE.BoxGeometry(1.45,1.45,1.45));
  const sphere=model(new THREE.SphereGeometry(1,48,32));
  const major=.718,tube=.324;
  const torus=model(new THREE.TorusGeometry(major,tube,32,72));
  // Compare the continuum model with the sampled zero set. Normalizing
  // the outer radius to 1 makes the two center readings comparable.
  const radius=(major-tube)/(major+tube);
  if(Math.abs(radius-.37812)>.0001)throw Error('Check the torus radii');
  const shapes=[box,sphere,torus,sphere];
  const angles=[[33,24],[-29,13],[16,-26],[-18,21]];
  const colors=['#a5c5e1','#8cdbcc','#ffb16f','#90e3ca'];
  const names=['CUBE','SPHERE','TORUS','SPHERE'];
  function object(k){
    const [yaw,pitch]=angles[k];
    const camera={yaw,pitch,fov:32,distance:[5.61,5.14,5.20,5.16][k],target:[0,0,0]};
    if(k===1)camera.keyframes=[{at:.45,yaw:9,pitch:18,distance:5.48,roll:-4}];
    if(k===3)camera.keyframes=[{at:.38,yaw:4,pitch:-12,distance:4.97},{at:.61,yaw:0,pitch:0,distance:4.95}];
    if(k===2)camera.keyframes=[{at:.46,yaw:0,pitch:0,distance:5.08,roll:-5},{at:.7,yaw:0,pitch:0,roll:-5,distance:5.08}];
    return view3d('model',737,74,796,755,{camera,interactive:true,label:'Interactive 3D shape',
      objects:[mesh3d('shape',shapes[k],{color:colors[k],morph:'auto',resolution:k>=2?44:22})]});
  }
  const framing=[
    ring('orbit',1135,451,335,'#2c444d',1.5),ring('orbit-in',1135,451,305,'#233942',1.4),
    range(60).map(i=>{
      const t=i*Math.PI/30,c=Math.cos(t),s=Math.sin(t),r=i%5?344:352;
      return L('tick'+i,1135+337*c,451+337*s,1135+r*c,451+r*s,i%5?'#37515a':'#779099',i%5?1.2:2);
    })
  ];
  const titles=[copy('Which vertices\nshould we pair?','정점 수가 다르면\n어디를 잇지?'),copy('One ray,\ntwo surfaces','같은 방향으로\n표면을 찾는다'),copy('How does a\nhole open?','구에 어떻게\n구멍을 낼까?'),copy('Watch the\nhole close','구멍이 닫히는\n순간을 늦춰 보면')];
  const details=[
    copy('A cube has eight corners. Our sphere has\nthousands of triangles. Which points match?','꼭짓점 여덟 개로 만든 정육면체입니다.\n다음 모양은 삼각형 수천 개로 만든 구입니다.'),
    copy('Cast a ray from each center in the same direction.\nPair the two points where the rays hit.','두 물체의 중심에서 같은 방향으로 쏩니다.\n각각 한 점에 닿으면 두 점을 짝지을 수 있습니다.'),
    copy('A ray down the axis misses the torus. Blend\nthe fields and watch the center cross zero.','축 방향의 광선은 고리에 닿지 않습니다.\n거리장을 섞으며 중심값이 0을 지날 때를 보세요.'),
    copy('Reverse the blend. When the center turns\nnegative, it is back inside the solid.','보간을 되돌립니다. 중심값이 다시 음수가 되면\n중심은 물체 안에 있고 구멍은 닫힙니다.')
  ];
  // The sphere center becomes the first reading on the signed-distance
  // scale. Its coordinates already stand for d_S(0) = −1 when the axis opens.
  const center=[173,665],rho=75;
  function diagram(k){
    // A ray through a square cross section and a circle cross section.
    const from=center;
    const pts=range(97).map(i=>{
      const t=2*Math.PI*i/96,c=Math.cos(t),s=Math.sin(t);
      const r=k?rho:rho/Math.max(Math.abs(c),Math.abs(s));
      return [from[0]+r*c,from[1]-r*s];
    });
    const a=Math.PI/6,dx=Math.cos(a),dy=-Math.sin(a),r=k?rho:rho/dx;
    return [
      k===1&&polyline('original',[[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]].map(([a,b])=>[from[0]+a*rho,from[1]+b*rho]),
        {stroke:muted,strokeWidth:2,dash:'6 5',opacity:.72}),
      polyline('outline',pts,{stroke:mint,strokeWidth:3}),
      L('ray',...from,from[0]+dx*125,from[1]+dy*125,gold,2.8,{arrow:true}),
      circle('center-dot',...from,k?10:6,{fill:ink,stroke:paper,strokeWidth:3}),
      k===1&&ring('first-hit',from[0]+rho,from[1]+dy*rho/dx,5,muted,2),
      marker('hit',from[0]+dx*r,from[1]+dy*r,6.8,gold),
      T('caption',341,591,k?copy('Matched surface points','표면 위의 두 대응점'):copy('Triangles','삼각형 수'),24,muted),
      k?M('equation',338,670,tex`x_t=(1-t)x_A+t\,{\color{#ffbd7d}x_B}`,33,ink):
        T('counts',337,671,(box.indices.length/3)+'  →  '+(sphere.indices.length/3).toLocaleString('en-US'),39,ink,{...mono,weight:650})
    ];
  }
  function fields(k){
    // Fixed center probe. Only the two signed values mix. The surface is
    // the zero set of the complete field, sampled on a 44³ grid by the engine.
    const show=k>=2?1:0, [from,y]=center, to=665, zero=from+(to-from)/(1+radius);
    const val=k===2?radius:-1;
    return [
      group('field-axis',[
        M('field-law',88,555,tex`(1-t)\,d_S(x)+t\,d_T(x)=0`,35,ink),
        T('probe',90,616,copy('Ideal center · unit outer radius','이상적 중심값 · 바깥 반지름 1'),22,muted),
        L('inside',from,y,zero,y,mint,4),L('outside',zero,y,to,y,gold,4),
        L('threshold',zero,y-17,zero,y+16,ink,2),
        T('negative',from,y+43,copy('Inside','내부'),22,mint),
        T('zero',zero,y+43,'0',22,ink,mid),
        T('positive',to,y+43,copy('Outside','외부'),22,gold,{align:'end'})
      ].map(n=>({...n,opacity:show}))),
      group('probe-motion',[
        numberText('center-value',to,616,val,{font:'mono',precision:3,size:31,
          weight:650,align:'end',fill:ink,opacity:show}),
        k>=2&&circle('center-dot',k===2?to:from,y,11,{fill:ink,stroke:paper,strokeWidth:3})
      ])
    ];
  }
  const content=k=>[
    group('frame',[T('brand',86,71,'GEOMETRY     /     SURFACE INTERPOLATION',22,mint,mono),
      T('index',1515,71,copy('STEP '+(k+1)+' OF 4','단계 '+(k+1)+' / 4'),22,muted,{...mono,align:'end'}),
      L('rule',84,795,1516,795,'#33515b',1.5),
      T('keys',86,845,copy('R   Replay     ·     T   Timeline     ·     [  ]   Cues','R  다시 보기       T  시간축       [   ]  지점 이동'),21,muted),
      T('rotate',1515,845,copy('Drag to rotate   ·   Double-click to reset','드래그로 회전   ·   더블클릭으로 복원'),21,muted,{align:'end'})
    ],{fixed:true}),
    framing,object(k),
    T('headline',82,253,titles[k],65,ink,{weight:760,tracking:-2.4,lineHeight:87,maxWidth:640}),
    T('body',86,451,details[k],26,muted,{lineHeight:44,maxWidth:636}),
    L('accent',88,362,k===2?279:210,362,k===2?gold:mint,4),
    k<2&&diagram(k),k>=1&&fields(k),
    group('facts',[
      T('kind',1135,768,names[k],19,ink,{...mono,...mid,tracking:2}),
      T('mode',1135,134,['SOURCE','RADIAL MATCH','FIELD BLEND','FIELD BLEND'][k],18,k===2?gold:mint,{...mid,...mono,tracking:2})
    ])
  ];
  const ease=[.28,.04,.22,1];
  const motion=(k,duration,from,to,keys=[])=>({
    duration,nodes:content(k),
    expect:k===1?[{target:'equation',contains:'x_B'},{target:'hit'}]:
      k===2?[{target:'center-dot',at:[.04,.13],equals:center},
        {target:'center-value',at:.135,equals:-1},
        {target:'center-value',at:.5,equals:-.289,tolerance:.002},
        {target:'center-value',at:.79,equals:.276,tolerance:.002},
        {target:'center-value',equals:.378,tolerance:.001}]:
      [{target:'center-value',at:.35,equals:.096,tolerance:.001},
        {target:'center-value',at:.49,equals:.096,tolerance:.001},
        {target:'center-value',equals:-1}],
    timeline:{
      cues:{focus:from,shape:to,read:'shape+180',...(k===3?{hold:1280,resume:1930}:{})},
      tracks:[
        {target:'model',channel:'camera',label:'Camera',from:0,to:'read',ease:[.37,0,.54,1]},
        {target:'model',channel:'morph',label:'Surface',from:'focus',to:'shape',keys,ease:k===2?'linear':ease},
        {target:'model',channel:'objects',label:'Color',from:'focus',to:'shape'},
        {target:['headline','body'],label:'Explanation',from:100,to:'focus+310',stagger:140},
        {target:'mode',label:'Method',from:80,to:'focus+300'},
        {target:'kind',label:'New shape',from:'shape-200',to:'shape+380'},
        ...(k===1?[
            {target:['caption','equation'],label:'Correspondence',from:'focus-180',to:'focus+680',stagger:65},
            {target:['outline','hit'],label:'Ray intersection',from:'focus',to:'shape',ease},
            {target:['original','first-hit'],label:'Keep source',from:160,to:'focus+300'},
            {target:'center-dot',label:'Locate the center',from:'shape-120',to:'shape+420'}]
          :[{target:'$probe-motion',from:'focus',to:'shape',keys,ease:k===2?'linear':ease,label:'Center value'},
            ...(k===2?[
              {target:['ray','hit','outline','original','first-hit','caption','equation'],label:'Release ray',to:240},
              {target:'$field-axis',from:210,to:'focus',label:'Locate zero'},
              {target:'center-value',channel:'opacity',from:240,to:'focus',label:'Sample center'}
            ]:[])])
      ]
    }
  });
  return {title:copy('Two ways to morph a mesh','서로 다른 메시를 잇는 두 가지 방법'),appearance,lang:'en',languages:['en','ko'],theme,
    scenes:[{id:'match',bare:true,title:copy('Meshes with different vertex counts','정점 수가 다른 두 물체'),steps:[{duration:0,nodes:content(0),expect:[{target:'counts',contains:'2,976'}]},motion(1,2860,490,2320)]},
      {id:'field',bare:true,title:copy('Opening and closing a hole','구멍이 열리고 닫히는 순간'),steps:[motion(2,3550,480,2990),
        motion(3,3830,350,3300,[['hold',.205,'out'],['resume',.205,'linear']])]}]};
}
