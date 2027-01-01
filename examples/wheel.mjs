// The wagon-wheel effect. Angles assume uniform rotation and a short exposure.
// Slow the presentation clock independently of the camera sampling rate.
import assert from 'node:assert/strict';

const spokes = 8, turnsPerSecond = 2, camera = 24;
const pitch = 360 / spokes, speed = turnsPerSecond * 360;
const repeats = spokes * turnsPerSecond;
const frame = fps => {
  const real = speed / fps, nearest = Math.round(real / pitch);
  return {fps, real, apparent: real - nearest * pitch};
};
const example = frame(camera);
const tests = [repeats, camera, camera * 2].map(frame);
const range = n => Array.from({length:n}, (_, i) => i);
const samples = range(5).map(i => ({i, real:example.real*i, apparent:example.apparent*i}));
const phase = a => ((a%360)+360)%360;
const orientations = a => range(spokes).map(i=>phase(a + pitch*i)).sort((a,b)=>a-b);
for (const s of [...samples, ...tests]) assert.deepEqual(orientations(s.real),orientations(s.apparent));
assert.deepEqual(tests.map(s=>s.apparent), [0,-15,15]);
assert.equal(example.real,30);
assert.equal(repeats*2,32);
const deg = a => (a>0?'+':a<0?'−':'') + Math.abs(a) + '°';
const rad = a => a*Math.PI/180;
const pt = (x,y,r,a) => [x+r*Math.sin(rad(a)), y-r*Math.cos(rad(a))];

const copy=(en,ko)=>({en,ko});
// Additional paints for diagrams, ordered light then dark.
const appearance={
  '#142e3a':['#263944','#405360'],
  '#7e969e':['#6a828b','#92a8af'],
  '#b4c4c6':['#b1c1c4','#8d9fa8'],
  '#d4dddb':['#d4dddb','#b5c6cd'],
  '#dbe5e2':'surface',
  '#ffffff':'bg'
};
export default ({circle, rect, text, line, polyline, math, tex, numberText}) => {
  const theme = {
    bg:'#F6F5EF', ink:'#132F3C', surface:'#E4EAE7', muted:'#49636C', line:'#BDCBC9',
    accent:'#006F66', accent2:'#C44127', steel:'#7E969E', hub:'#D4DDDB',
    rim:'#B4C4C6', rubber:'#142E3A', white:'#FFFFFF', pale:'#DBE5E2',
    font:'"Pretendard", "Apple SD Gothic Neo", "Noto Sans CJK KR", "Malgun Gothic", "Noto Sans KR", Arial, sans-serif',
    mono:'"SFMono-Regular", Consolas, "Liberation Mono", monospace'
  };
  const formula=(id,x,y,value,size,options={})=>math(id,x,y,value,{align:'middle',size,...options});
  const gr='$accent', red='$accent2', ink='$ink', muted='$muted';
  const txt = (id,x,y,v,size,fill=ink,o={}) =>
    text(id,x,y,v,{size,weight:600,fill,tracking:-.6,...o});
  const mid = (id,x,y,v,size,fill=ink,o={}) => txt(id,x,y,v,size,fill,{align:'middle',...o});
  const rule = (id,x1,y1,x2,y2,stroke='$line',strokeWidth=2,o={}) =>
    line(id,x1,y1,x2,y2,{stroke,strokeWidth,...o});
  const ring = (id,x,y,r,stroke,strokeWidth,o={}) =>
    circle(id,x,y,r,{stroke,strokeWidth,fill:'none',...o});
  const spot = (id,x,y,r,fill,o={}) => circle(id,x,y,r,{fill,...o});
  const arc = (id,x,y,r,a,b,color,w,o={}) => {
    const points=range(45).map(i=>pt(x,y,r,a+(b-a)*i/44));
    return polyline(id,points,{stroke:color,strokeWidth:w,...o});
  };
  const arrow = (id,x,y,r,a,b,color,w=5,head=16,o={}) => {
    const dir=Math.sign(b-a), [ex,ey]=pt(x,y,r,b), t=rad(b);
    const tip = sign=>[ex-dir*head*Math.cos(t)+sign*head*.58*Math.sin(t),
                       ey-dir*head*Math.sin(t)-sign*head*.58*Math.cos(t)];
    return [arc(id+'-arc',x,y,r,a,b,color,w,o),
      polyline(id+'-head',[tip(1),[ex,ey],tip(-1)],{stroke:color,strokeWidth:w,...o})];
  };
  // A spoke pair is one diameter. Rotating a diameter around its midpoint keeps
  // every spoke rigid, including when the player reverses or scrubs a transition.
  function wheel(id,x,y,r,a=0,options={}) {
    const {spoke='$steel',timing={}}=options;
    const m=(suffix,f,c,w=0)=>circle(id+suffix,x,y,r*f,{fill:c,...(w?{stroke:'$ink',strokeWidth:w}:{}),...timing});
    const pair=(suffix,i,half,width,color) => rule(id+suffix+i,x,y-r*half,x,y+r*half,color,r*width,
       {angle:a+i*pitch,...timing});
    return [
      m('-tyre',1,'$rubber'),ring(id+'-groove',x,y,.955*r,'$muted',r*.012,timing),
      ring(id+'-wall',x,y,.894*r,'$muted',r*.007,timing),
      m('-alloy',.842,'$rim'),m('-inner',.797,'$ink'),m('-air',.765,'$surface'),
      range(spokes/2).map(i=>pair('-edge-',i,.791,.103,ink)),
      range(spokes/2).map(i=>pair('-spoke-',i,.783,.064,spoke)),
      range(spokes/2).map(i=>pair('-glint-',i,.763,.012,'$hub')),
      m('-axle',.204,ink),m('-bearing',.149,'$rim'),m('-hub',.097,ink),m('-nut',.043,'$bg')
    ];
  }
  // The mark and its spoke share a center, even while the wheel moves.
  function dot(id,x,y,r,a,color,scale=1,o={}) {
    return spot(id,x,y-.745*r,Math.max(8,r*.060)*scale,color,
      {stroke:'$bg',strokeWidth:Math.max(2,r*.013),pivot:[x,y],angle:a,...o});
  }
  function tick(id,x,y,r,angle,stroke=muted,w=3,o={}) {
    return rule(id,...pt(x,y,r+8,angle),...pt(x,y,r+26,angle),stroke,w,o);
  }
  const head=(key,chapter,title,sub)=>[
    txt('kicker',80,66,copy(key+'     /     '+chapter.en,key+'     /     '+chapter.ko),24,gr,{weight:730,tracking:1}),
    rule('top-rule',80,100,1520,100,'$line',2),
    txt('heading',78,156,title,50,ink,{matchWords:key==='04'||key==='05',weight:800,tracking:-1.7,maxWidth:1440}),
    sub && txt('sub',80,224,sub,29,muted,{weight:500,maxWidth:1440})
  ];
  const footer = (copy,id='takeaway')=>[
    rule('foot-rule',80,785,1520,785,'$line',2),
    mid(id,800,834,copy,32,ink,{weight:650,maxWidth:1440})
  ];
  function step(title,nodes,caption='',duration=950) {
    return {title,caption,nodes,duration};
  }
  function chapter(id,title,steps) {return {bare:true,id,title,steps};}
  const coverTitle=copy('Why do wheels spin backward on film?','앞으로 도는 바퀴가 왜 거꾸로 보일까?');
  const X=1128,Y=450,R=269;
  const cover = [
    txt('intro-tag',82,102,copy('PHYSICS ON FILM     /     THE WAGON-WHEEL EFFECT','영상 속 물리     /     수레바퀴 효과'),26,gr,{tracking:.8,weight:700}),
    rule('intro-rule',82,156,713,156,'$line',2),
    txt('intro-a',76,337,copy('Why do wheels','앞으로 도는 바퀴가'),77,ink,{weight:800,tracking:-3,maxWidth:685}),
    txt('intro-b',76,442,copy('spin backward?','왜 거꾸로 보일까?'),82,ink,{weight:800,tracking:-3,maxWidth:696}),
    txt('intro-c',81,578,copy('One film. Two possible motions.','같은 필름에 담긴 두 가지 회전.'),34,muted,{weight:580,tracking:-1}),
    txt('intro-d',82,647,copy('8 spokes   ·   24 frames per second','바퀴살 8개   ·   초당 24프레임'),24,gr,{tracking:.2,weight:660}),
    wheel('real',X,Y,R,0),
    range(72).map(i=>rule('dial-'+i,...pt(X,Y,R+15,5*i),...pt(X,Y,R+(i%9===0?36:24),5*i),
        i%9===0?'$steel':'$line',i%9===0?3:2)),
    arrow('cover-real',X,Y,317,-61,61,gr,8,24),
    arrow('cover-apparent',X,Y,317,239,121,red,8,24),
    mid('cover-mark1',X,79,copy('Actual','실제 회전'),31,gr,{weight:760}),
    mid('cover-mark2',X,816,copy('Apparent','영상 속 회전'),31,red,{weight:760})
  ];

  function sampling(advanced) {
    const a=advanced?example.real:0, x=393, y=515, r=221;
    const l=765, gap=219, t=680;
    const own=copy('A camera takes 24 pictures a second','카메라는 1초에 24장의 사진을 찍습니다');
    const cap=advanced?copy('The camera misses everything between frames.','두 사진 사이의 움직임은 기록되지 않습니다.'):copy('Sampling means recording a continuous motion at regular intervals.','일정한 시간 간격으로 순간을 골라 기록하는 과정을 샘플링이라고 합니다.');
    return step(own,[
      head('01',copy('SAMPLING','시간 샘플링'),own,copy('The wheel turns twice a second. Assume a short exposure and count clockwise angles as positive.','바퀴는 초당 2바퀴씩 일정하게 돕니다. 시계 방향을 (+)로 두고, 노출 시간은 아주 짧다고 가정합니다.')),
      wheel('real',x,y,r,a),
      tick('index',x,y,r,0),
      advanced && arrow('turn-real',x,y,r+34,0,example.real,gr,5,15,{delay:.20,span:.7}),
      dot('real-dot',x,y,r,a,gr),
      txt('sample-rl',l-29,329,copy('Spin rate','회전 속도'),26,muted),txt('sample-r',l-29,387,copy(speed+'°/s',speed+'°/초'),48,gr,{weight:780}),
      rule('speed-split',1045,312,1045,416),
      txt('sample-fl',1122,329,copy('Frame rate','촬영 속도'),26,muted),txt('sample-f',1122,387,camera+' fps',48,ink,{weight:780}),
      rule('sample-rule',l-29,448,1492,448),
      txt('sample-ask',l-29,507,copy('How far does it turn in one frame?','한 프레임 동안 얼마나 돌까요?'),32,ink,{weight:650}),
      formula('sample-equation',l-29,579,tex`\term{speed}{${speed}^\circ}\div \term{fps}{${camera}} =`,47,{align:'start'}),
      formula('sample-answer',1122,579,advanced?tex`+${a}^\circ`:'?',53,{align:'start',fill:gr,morph:false}),
      rule('timeline',l-12,t,1491,t,'$steel',3,{arrow:true}),
      range(4).map(i=>[
        rule('sample-tick-'+i,l+i*gap,t-13,l+i*gap,t+13,'$steel',3),
        mid('sample-label-'+i,l+i*gap,t+51,i===0?copy('0 s','0초'):copy(i+'/24 s',i+'/24초'),25,muted)
      ]),
      rule('passed',l,t,l+(advanced?gap:0),t,gr,6),
      spot('sample-time',l+(advanced?gap:0),t,11,gr,{stroke:'$bg',strokeWidth:3}),
      footer(cap)
    ],cap,advanced?1500:1050);
  }

  const alias=tex`\textcolor{#006F66}{\term{motion}{${example.real}^\circ}}-\term{pitch}{${pitch}^\circ}=\textcolor{#C44127}{\term{alias}{${example.apparent}^\circ}}`;
  const centers=[418,1182], cy=486, radius=192;
  function comparison(state) {
    const turned=state>0, merged=state===2;
    const title=[copy('If every spoke looks alike, which one do you follow?','바퀴살이 모두 같다면 어느 살을 따라갈까요?'),
                 copy('Two different rotations put the spokes in the same place','두 방향으로 돌려도 바퀴살은 같은 자리에 옵니다'),
                 copy('Remove the markers and overlay the wheels','표시를 지우고 두 바퀴를 겹쳐 봅시다')][state];
    const sub=[copy('Eight identical spokes sit 45° apart. The colored dots help us track them.','똑같은 바퀴살 8개가 45° 간격으로 놓여 있습니다. 색 점은 움직임을 설명하기 위한 표시입니다.'),
               copy('Follow one spoke on the left. On the right, pick the spoke nearest the starting point.','왼쪽에서는 같은 살을 추적하고, 오른쪽에서는 처음 위치에 가장 가까운 살을 고릅니다.'),
               copy('The two rotations look identical to the camera.','카메라에 보이는 모양만으로는 두 회전을 구별할 수 없습니다.')][state];
    const cap=[copy('Both markers start at the top.','두 바퀴 모두 맨 위의 살에서 출발합니다.'),
               copy('The next spoke starts at −45°. It moves forward 30° and lands at −15°.','처음에 왼쪽으로 45° 떨어져 있던 이웃 살이 앞으로 30° 움직여 −15°에 도착합니다.'),
               copy('A difference of 45° shifts every spoke exactly one position.','바퀴살 한 칸인 45°만큼 차이가 나면 전체 무늬가 일치합니다.')][state];
    return step(title,[
      head('02',copy('SYMMETRY','반복되는 무늬'),title,sub),
      centers.map((cx,i)=>{
        const x=merged?800:cx, y=cy, r=radius;
        const id=i?'near':'real', color=i?red:gr, a=turned?(i?example.apparent:example.real):0;
        return [
          wheel(id,x,y,r,a),
          tick(i?'index-near':'index',x,y,r,0),
          !merged&&dot(id+'-dot',x,y,r,a,color),
          !turned&&arrow(id+'-pitch',x,y,r+33,0,pitch,muted,3.2,14),
          !turned&&tick(id+'-next',x,y,r,pitch),
          !turned&&mid(id+'-pitch-label',x+195,y-211,pitch+'°',30,muted,{weight:700}),
          turned&&!merged&&arrow('turn-'+id,x,y,r+33,0,a,color,5,14,{delay:.25,span:.7}),
          !merged&&mid(id+'-which',cx,735,i?copy('Nearest spoke','가장 가까운 살'):copy('Same spoke','실제로 움직인 살'),33,color,{weight:750}),
          turned&&!merged&&mid(id+'-value',cx+(i?-253:253),331,deg(a),47,color,{weight:780,font:'mono',delay:.5})
        ];
      }),
      merged&&[
        mid('first-turn',373,437,deg(example.real),68,gr,{weight:800,font:'mono',delay:.72}),
        mid('first-turn-label',373,527,copy('Actual','실제 회전'),30,muted,{delay:.72}),
        mid('second-turn',1227,437,deg(example.apparent),68,red,{weight:800,font:'mono',delay:.72}),
        mid('second-turn-label',1227,527,copy('Apparent spin','겉보기 회전'),30,muted,{delay:.72}),
        formula('equation',800,730,alias,41),
      ],
      footer(cap)
    ],cap,state===1?1650:1250);
  }

  function sequence(apparent) {
    const title=apparent?copy('Following the nearest spoke reverses the spin','가까운 살을 이으면 거꾸로 도는 듯 보입니다'):copy('The wheel turns forward 30° per frame','실제로는 매번 30°씩 앞으로 돕니다');
    const sub=copy('Five frames at 24 fps. The short tick marks the starting position.','초당 24장으로 촬영한 다섯 프레임입니다. 위쪽의 짧은 눈금은 처음 위치입니다.');
    const cap=apparent?copy('When different motions produce identical frames, we call it temporal aliasing.','서로 다른 움직임이 똑같은 프레임으로 기록되는 현상을 시간 에일리어싱(aliasing)이라고 합니다.'):
      copy('The green dot tracks the spoke that started at the top.','초록색 점은 첫 프레임에서 맨 위에 있던 살을 계속 따라갑니다.');
    const x0=224, gap=288, y=484, r=112;
    return step(title,[
      head('03',copy('ALIASING','에일리어싱'),title,sub),
      rect('film',64,305,1472,358,{fill:'$pale',rx:12}),
      [322,646].map((yy,j)=>range(45).map(i=>rect('film-'+j+'-'+i,85+i*32,yy-6,21,12,{fill:'$bg',rx:3}))),
      samples.map(({i,real,apparent:near})=>{
        const x=x0+i*gap;
        const late={delay:.10+i*.13,span:.30};
        return [
          wheel(i===1?'real':'frame-'+i,x,y,r,real),
          tick(i===1?'index':'frame-origin-'+i,x,y,r,0,ink,3),
          mid('frame-num-'+i,x,271,copy('Frame '+(i+1),(i+1)+'번째'),25,muted),
          !apparent&&dot('film-real-'+i,x,y,r,real,gr,1.28,{delay:.50+i*.07,span:.20}),
          apparent&&dot('film-near-'+i,x,y,r,near,red,1.28,late),
          mid('frame-angle-'+i,x,719,deg(apparent?near:real),39,apparent?red:gr,{font:'mono',weight:770}),
          i<4&&rule('frame-flow-'+i,x+127,y,x+gap-127,y,muted,3,{arrow:true})
        ];
      }),
      footer(cap)
    ],cap,apparent?1900:1350);
  }

  // Two continuous paths through the same five sampled patterns. At the
  // four shutter instants either orientation yields the same unmarked image.
  // The central wheel is a held exposure, never a tween between photographs.
  const playTitle=copy('Which motion fits all five frames?','다섯 장의 사진에 맞는 회전은 어느 쪽일까?');
  const startText=copy('Watch both markers when the shutter opens.','셔터가 열릴 때 두 점의 위치를 비교해 보세요.');
  const finishText=copy('Every exposure matches. Between exposures the two wheels turn in opposite directions.',
    '찍힌 모습은 매번 일치해도 두 바퀴는 사진과 사진 사이에 반대로 돕니다.');
  const replayHead=head('03',copy('ALIASING','에일리어싱'),playTitle,
    copy('Two possible paths, shown in slow motion. The middle wheel holds the last photograph.',
      '가능한 두 움직임을 느리게 재생합니다. 가운데에는 가장 최근에 찍은 사진이 남습니다.'));
  const stillId=i=>i===1?'real':'frame-'+i;
  const cueX=i=>565+117.5*i;
  function projectorFrame(i){
    const {real,apparent}=samples[i];
    return [
      replayHead,
      // Keeping all five wheels pre-rotated prevents interpolated photographs.
      rect('film',593,292,414,375,{fill:'$pale',rx:18}),
      [315,644].map((yy,j)=>range(11).map(k=>rect('film-'+j+'-'+k,613+35*k,yy-6,22,12,{fill:'$bg',rx:3}))),
      samples.map((s,j)=>wheel(stillId(j),800,480,127,s.real,{timing:{opacity:i===j?1:0}})),
      mid('shutter',800,266,copy('Recorded at 24 fps','초당 24장으로 촬영'),25,muted),
      samples.map((s,j)=>[
        j<4&&rule('frame-flow-'+j,cueX(j),715,cueX(j+1),715,'$line',3),
        spot('sample-point-'+j,cueX(j),715,5,muted),
        mid('frame-num-'+j,cueX(j),750,String(j+1),24,muted,{font:'mono'})
      ]),
      ring('playhead',cueX(i),715,13,ink,3),
      [real,apparent].map((a,k)=>{
        const x=k?1284:316, y=490, r=175, c=k?red:gr, id=k?'rewind':'forward';
        return [
          wheel(id,x,y,r,a),dot(id+'-dot',x,y,r,a,c),tick(id+'-zero',x,y,r,0),
          mid(id+'-motion',x,265,k?copy('−15° per frame','프레임당 −15°'):copy('+30° per frame','프레임당 +30°'),30,c),
          numberText(id+'-angle',x,725,a,{suffix:'°',font:'mono',align:'middle',fill:c,size:42,weight:720})
        ];
      }),
      footer(i===4?finishText:startText)
    ];
  }
  const projectorStart=step(playTitle,projectorFrame(0),startText,2020);
  const shutterTracks=i=>[
    ...[i-1,i].map(j=>({
      target:new RegExp('^'+stillId(j)+'-'),
      label:'Shutter '+(i+1),from:920,to:960
    })),
    ...(i===4?[{target:'takeaway',from:1010,to:1550,label:'Same pattern'}]:[])
  ];
  const projectPose=i=>{
    const nodes=projectorFrame(i);
    const ids=nodes.flat(Infinity).filter(Boolean).map(n=>n.id);
    const tracks=shutterTracks(i).map(tr=>tr.target instanceof RegExp?
      {...tr,target:ids.filter(id=>tr.target.test(id))}:tr);
    tracks.push({target:ids.filter(k=>/^(forward|rewind)-(spoke|edge|glint|dot|angle)/.test(k)||k==='playhead'),
      to:940,label:'Rotation '+i,ease:'linear'});
    return {nodes,timeline:{tracks}};
  };
  const runDuration=3*960+1550;
  const projectorRun={title:playTitle,caption:finishText,duration:runDuration,ease:'linear',
    beats:[1,2,3].map(i=>({at:i*960/runDuration,caption:startText,...projectPose(i)})),...projectPose(4),
    expect:[{target:'forward-angle',equals:120},{target:'rewind-angle',equals:-60},
      {target:'frame-4-tyre',visible:true},{target:'frame-0-tyre',visible:false},
      {target:'takeaway',after:'frame-4-tyre'}]};
  function rates(turned) {
    const title=turned?copy('One wheel, three apparent speeds','같은 바퀴가 멈추거나, 뒤로 돌거나, 앞으로 돕니다'):copy('What changes with the frame rate?','촬영 속도만 바꾸면 어떻게 보일까요?');
    const cap=turned?copy('At 45° per frame, the spokes trade places and the pattern stays still.','바퀴살 한 칸은 45°입니다. 프레임 사이에 한 칸을 정확히 돌면 무늬가 제자리에 옵니다.'):
      copy('Keep the wheel at two turns per second and wait for each camera to take its next picture.','초당 2바퀴로 회전 속도를 고정하고, 각 카메라가 다음 한 장을 찍을 때까지 기다립니다.');
    const sub=turned?copy('The orange dots track the nearest spoke in each new frame.','가장 가까운 살을 기준으로 읽은 방향입니다. 주황색 점은 영상에서 같은 살로 보이는 위치를 표시합니다.'):
      copy('A faster camera leaves less time between frames. The wheel turns through a smaller angle.','촬영 속도가 빨라지면 사진 사이의 시간이 짧아지고, 그동안 바퀴가 도는 각도도 작아집니다.');
    const names=['정지','역회전','정회전'];
    return step(title,[
      head('04',copy('FRAME RATE','촬영 속도 비교'),title,sub),
      tests.map(({fps,real,apparent},i)=>{
        const x=319+i*481,y=493,r=141;
        const id='speed-'+fps;
        // Move the final exposure and its two explanations into the three
        // comparison slots. Reset each undistinguished pattern by only 15°.
        const wheelId=['forward','frame-4','rewind'][i], base=[135,135,-45][i];
        return [
          mid(id+'-fps',x,292,fps+' fps',39,ink,{font:'mono',weight:780}),
          wheel(wheelId,x,y,r,base+(turned?apparent:0)),
          tick(i===1?'timewheel-2-zero':id+'-zero',x,y,r,0),
          dot(i===1?'last-neighbor':id+'-mark',x,y,r,turned?apparent:0,red,1.25),
          turned&&apparent!==0&&arrow(id+'-reading',x,y,r+29,0,apparent,red,4.5,12,{delay:.15,span:.84}),
          mid(id+'-step',x,684,copy('Actual  '+deg(real),'실제  '+deg(real)),29,muted),
          mid(id+'-direction',x,741,turned?copy(['Still','Reverse','Forward'][i]+'   '+deg(apparent),names[i]+'   '+deg(apparent)):copy('Apparent  ?','겉보기  ?'),35,turned?(i===1?red:i===2?gr:ink):ink,
               {weight:750})
        ];
      }),
      footer(cap)
    ],cap,turned?1450:1100);
  }

  function denser(extra) {
    const title=extra?copy('One extra frame changes the nearest match','중간 사진 한 장으로 가장 가까운 살이 바뀝니다'):copy('What happens between frames at 24 fps?','24 fps에서 두 프레임 사이에 무슨 일이 일어날까요?');
    const cap=extra?copy('At 48 fps the wheel advances 15° per frame. The nearest spoke is now the one we started with.','48 fps에서는 15°씩 전진합니다. 가장 가까운 살을 이어도 실제 방향과 일치합니다.'):
      copy('Beyond half the spacing between spokes, or 22.5°, a different spoke can land closer to the start.','한 칸의 절반인 22.5°보다 많이 돌면, 이웃한 살이 출발점에 더 가까울 수 있습니다.');
    const xx=[400,883,1366], y=480,r=141;
    return step(title,[
      head('05',copy('SAMPLE INTERVAL','샘플링 간격'),title,extra?copy('The pattern repeats 16 times per second. Above 32 fps the wheel turns less than half a spoke per frame.','같은 무늬가 초당 16번(8개 × 2바퀴) 반복됩니다. 그 두 배인 32 fps를 넘으면 한 번에 반 칸보다 적게 돕니다.'):
         copy('The nearest spoke appears 15° behind us. The original spoke has moved forward 30°.','처음 위치에서 더 가까운 쪽은 뒤로 15°입니다. 프레임 사이의 실제 이동은 앞으로 30°입니다.')),
      txt('compare-fps',81,y-16,(extra?48:24)+' fps',41,ink,{weight:790,font:'mono'}),
      txt('compare-interval',83,y+42,extra?copy('Every 1/48 s','1/48초 간격'):copy('Every 1/24 s','1/24초 간격'),25,muted),
      rule('time-track',xx[0],685,1505,685,'$steel',3,{arrow:true}),
      xx.map((x,i)=>{
        const seen=i!==1 || extra;
        const a=i*example.real/2, id='timewheel-'+i;
        const displayAngle=i===2?example.apparent:a;
        return [
          seen&&wheel(i===2?'frame-4':id,x,y,r,displayAngle+(i===2?135:0)),
          seen&&tick(id+'-zero',x,y,r,0),
          // The two outside photographs never change. Leave the old match
          // on the last exposure so the viewer can compare both candidates.
          i===2&&dot('last-neighbor',x,y,r,displayAngle,red,1.24,
            extra?{fill:'none',stroke:red,strokeWidth:3.4,opacity:.7}:{}),
          i===2&&!extra&&arrow('speed-24-reading',x,y,r+29,0,displayAngle,red,4.5,12),
          seen&&(i!==2||extra)&&dot(id+'-real',x,y,r,a,extra?gr:red,1.24),
          !seen&&ring('missing',x,y,r-3,'$line',3,{dash:'10 12'}),
          !seen&&mid('missing-label',x,y,copy('No frame','기록 없음'),29,muted),
          spot('sample-'+i,x,685,seen?10:7,seen?ink:'$bg',{stroke:seen?'$bg':'$steel',strokeWidth:3}),
          mid('time-'+i,x,733,[copy('0 s','0초'),copy('1/48 s','1/48초'),copy('1/24 s','1/24초')][i],27,muted)
        ];
      }),
      !extra&&[
        rule('jump',xx[0]+136,325,xx[2]-136,325,red,4,{arrow:true}),
        mid('jump-num',xx[1],283,copy('Apparent  −15°','겉보기  −15°'),32,red,{weight:770})
      ],
      extra&&[0,1].map(i=>[
        rule('half-'+i,xx[i]+169,y,xx[i+1]-169,y,gr,4,{arrow:true,delay:.54+i*.12}),
        mid('half-angle-'+i,(xx[i]+xx[i+1])/2,y-49,'+15°',36,gr,{weight:770,delay:.54+i*.12})
      ]),
      footer(cap,'interval-note')
    ],cap,extra?1700:1150);
  }

  // At exactly half the pitch the nearest-spoke rule has two answers.
  const tieFps=2*repeats, half=pitch/2;
  assert.equal(speed/tieFps,half);
  assert.deepEqual(orientations(half),orientations(-half));
  const tieTitle=copy('What happens at exactly 32 fps?','정확히 32 fps로 찍으면 어떻게 보일까?');
  const tieCap=copy('The two spokes tie. To track this wheel by nearest match, the camera must run faster than 32 fps.',
    '두 살이 똑같이 가깝습니다. 가장 가까운 살로 회전 방향을 잡으려면 32 fps를 넘어야 합니다.');
  const tieStep={title:tieTitle,caption:tieCap,duration:3430,nodes:[
    head('05',copy('SAMPLE INTERVAL','샘플링 간격'),tieTitle,
      copy('Half a spoke interval leaves two equally short paths from the top.',
        '한 프레임 동안 바퀴살 간격의 절반만큼 돌면, 맨 위에서 가까운 살이 두 개입니다.')),
    wheel('frame-4',432,523,197,half-pitch+135),tick('timewheel-2-zero',432,523,197,0),
    dot('timewheel-2-real',432,523,197,half,gr,1.12),
    dot('last-neighbor',432,523,197,-half,red,1.12),
    arrow('final-real',432,523,227,0,half,gr,5,13),
    arrow('final-near',432,523,227,0,-half,red,5,13),
    mid('final-near-label',244,312,deg(-half),36,red,{weight:750}),
    mid('final-real-label',620,312,deg(half),36,gr,{weight:750}),
    txt('half-label',843,324,copy('Half the spoke spacing','바퀴살 간격의 절반'),28,muted),
    formula('half-rule',842,401,tex`\frac{360^\circ}{2\cdot 8}=\term{half}{${half}^\circ}`,47,{align:'start'}),
    txt('limit-label',843,535,copy('To keep the same spoke nearest','원래 살이 가장 가까우려면'),28,muted),
    formula('limit-rule',841,627,tex`\frac{${speed}^\circ}{f}<\term{half}{${half}^\circ}`,47,{align:'start'}),
    formula('limit',1198,627,tex`\Rightarrow f>${tieFps}\ \mathrm{fps}`,41,{align:'start',fill:gr}),
    footer(tieCap)
  ],timeline:{cues:{tie:1170,derive:1770,read:2600},tracks:[
    {target:['final-real-arc','final-real-head','final-near-arc','final-near-head'],
      from:820,to:'tie',label:'Two distances'},
    {target:['final-near-label','final-real-label'],from:980,to:'tie+240',label:'Equal angles'},
    {target:['half-label','half-rule'],from:'tie',to:1530,stagger:120,label:'Half pitch'},
    {target:['limit-label','limit-rule'],from:'derive',to:2120,stagger:100,label:'Track one spoke'},
    {target:'limit',from:2200,to:'read',label:'Strict inequality'},
    {target:'takeaway',from:'read',label:'Tie'}
  ]},expect:[{target:'limit',contains:'f>32',after:'limit-rule'},{target:'takeaway',after:'limit'}]};
  const closing=copy('Why backward?','왜 거꾸로 보일까요?');
  const end = [
    txt('intro-tag',82,102,copy('WAGON-WHEEL EFFECT     /     TEMPORAL ALIASING','수레바퀴 효과     /     시간 에일리어싱'),26,gr,{tracking:.8,weight:700}),
    rule('intro-rule',82,156,713,156,'$line',2),
    txt('intro-a',78,263,closing,62,ink,{weight:800,tracking:-2.3,maxWidth:725}),
    txt('end-line-1',82,390,copy('The wheel turns forward 30°.','사진 사이에 바퀴가 앞으로 30° 돌면,'),35,ink,{weight:550}),
    txt('end-line-2',82,451,copy('The next spoke lands 15° behind.','옆의 살이 15° 뒤에 나타납니다.'),35,ink,{weight:550}),
    txt('end-line-3',82,559,copy('Mistake it for the first one','두 살을 같은 살로 보면'),37,ink,{weight:660}),
    txt('end-line-4',82,626,copy('and the wheel spins backward.','바퀴가 거꾸로 도는 듯 보입니다.'),40,red,{weight:800,maxWidth:716}),
    txt('end-setting',82,792,copy('8 spokes   ·   2 turns per second   ·   24 fps','바퀴살 8개   ·   초당 2바퀴   ·   24 fps'),27,muted),
    wheel('frame-4',X,Y,R,example.apparent+135),
    tick('timewheel-2-zero',X,Y,R,0),
    dot('timewheel-2-real',X,Y,R,example.real,gr),
    dot('last-neighbor',X,Y,R,example.apparent,red),
    arrow('final-real',X,Y,R+38,0,example.real,gr,7,18),
    arrow('final-near',X,Y,R+38,0,example.apparent,red,7,17),
    mid('final-near-label',988,100,copy('Apparent  −15°','겉보기  −15°'),33,red,{weight:780}),
    mid('final-real-label',1322,139,copy('Actual  +30°','실제  +30°'),33,gr,{weight:780}),
    formula('equation',X,798,alias,39)
  ];

  const deck = {
    title:coverTitle, appearance,inlineMath:true,lang:'en', languages:['en','ko'], theme,
    scenes:[
      chapter('question',coverTitle,[step(coverTitle,cover,copy('The spin we see on film can differ from the actual rotation.','영상에서 보이는 바퀴의 회전 방향은 실제와 다를 수 있습니다.'))]),
      chapter('sample',copy('One frame at a time','한 프레임 사이의 회전각'),[sampling(false),sampling(true)]),
      chapter('symmetry',copy('Two rotations, one pattern','두 회전이 만드는 같은 무늬'),[comparison(0),comparison(1),comparison(2)]),
      chapter('alias',copy('Aliasing in five frames','다섯 프레임으로 보는 에일리어싱'),[sequence(false),sequence(true),projectorStart,projectorRun]),
      chapter('change-rate',copy('16, 24 and 48 fps','16, 24, 48 fps 비교'),[rates(false),rates(true)]),
      chapter('insert',copy('The missing frame','중간 프레임이 보여 주는 방향'),[denser(false),denser(true),tieStep]),
      chapter('answer',closing,[step(closing,end,copy('A 30° forward turn and a 15° backward turn give the same picture.','앞으로 30° 회전한 바퀴와 뒤로 15° 회전한 바퀴의 무늬가 같습니다.'),1350)])
    ]
  };
  // Separate the two interpretations, then superimpose the evidence.
  const ids=(pose,re)=>pose.nodes.flat(Infinity).filter(n=>n&&re.test(n.id)).map(n=>n.id);
  projectorStart.timeline={cues:{isolate:440,photo:1190},tracks:[
    {target:ids(projectorStart,/^(real|frame-[1234])-(tyre|groove|wall|alloy|inner|air|edge|spoke|glint|axle|bearing|hub|nut)/),
     channel:'opacity',to:'isolate',label:'Keep the first frame'},
    {target:ids(projectorStart,/^(frame-0-|film)/),from:140,to:'photo',label:'First exposure'},
    {target:ids(projectorStart,/^(forward-|rewind-)/),from:'photo',to:'end',label:'Two possible motions'},
    {target:'takeaway',from:'photo',label:'Track both'}
  ]};
  const tieDrawing=ids(tieStep,/^(frame-4-|timewheel-2-|last-neighbor)/);
  tieStep.timeline.tracks.unshift({target:tieDrawing,to:950,label:'Half a pitch'});
  const expose=deck.scenes[1].steps[1];
  Object.assign(expose,{duration:1920,timeline:{cues:{capture:1100,answer:1550},tracks:[
    {target:[...ids(expose,/^real-(spoke|glint|edge|dot)/),'passed','sample-time'],to:'capture',ease:'linear',label:'One frame'},
    {target:['turn-real-arc','turn-real-head'],from:460,to:'capture',label:'30 degrees'},
    {target:'sample-answer',from:'capture',to:'answer',label:'Measure'},
    {target:'takeaway',from:'answer',label:'Sampling'}
  ]},expect:[{target:'sample-answer',contains:'+30'},{target:'takeaway',after:'sample-answer'}]});
  const [,turn,overlay]=deck.scenes[2].steps;
  Object.assign(turn,{duration:2960,timeline:{cues:{forward:160,reverse:1200,read:2320},tracks:[
    ...['real','near'].flatMap((id,i)=>{
      const from=i?'reverse':'forward';
      const spinning=ids(turn,new RegExp('^'+id+'-(spoke|glint|edge|dot)'));
      return [{target:spinning,from,to:from+'+790',label:i?'Nearest spoke':'Same spoke'},
        {target:'turn-'+id+'-arc',from,to:from+'+790',label:'Angle'},
        {target:['turn-'+id+'-head',id+'-value'],from:from+'+600',to:from+'+940',label:'Measure'}];
    }),
    {target:'takeaway',from:'read',label:'Compare'}
  ]}});
  Object.assign(overlay,{expect:[{target:'equation',contains:'{alias}{-15'}],duration:2100,timeline:{cues:{merge:400,match:1360},tracks:[
    {target:ids(overlay,/^(real-|near-|index)/),from:'merge',to:'match',label:'Align wheels'},
    {target:['first-turn','second-turn','first-turn-label','second-turn-label','equation'],
      from:'match',to:'end-100',label:'Same pattern'},
    {target:'takeaway',from:'match',label:'Result'}
  ]}});
  // The superimposed pattern is the second exposure. Seat it in its
  // actual slot before showing the frames on either side.
  const [strip,replay]=deck.scenes[3].steps;
  Object.assign(strip,{duration:2100,timeline:{cues:{seat:1030,read:1640},tracks:[
    {target:ids(overlay,/^(near-|index-near|first-turn|second-turn|equation)/),to:310,label:'Release the overlay'},
    {target:ids(strip,/^(real-|index$)/),from:250,to:'seat',label:'Place frame 2'},
    {target:ids(strip,/^film($|-\d)/),from:260,to:780,label:'Film strip'},
    {target:ids(strip,/^frame-[0234]-/),from:'seat-80',to:'seat+410',label:'Other exposures'},
    {target:ids(strip,/^film-real-/),from:'seat+200',to:'seat+480',stagger:90,label:'Same spoke'},
    {target:'takeaway',from:'read',label:'Follow the dot'}
  ]},expect:[{target:'real-hub',at:.5,equals:[512,484]},{target:'frame-3-hub',at:.44,visible:false}]});
  Object.assign(replay,{duration:2640,timeline:{cues:{track:320,read:2010},tracks:[
    ...['film-real-','film-near-','frame-angle-'].map((prefix,i)=>({
      target:range(5).map(j=>prefix+j),label:['Release','Nearest spoke','Angle'][i],
      from:100+i*140,to:390+i*140,stagger:315})),
    {target:'takeaway',from:'read',label:'Aliasing'}
  ]}});
  const speeds=deck.scenes[4].steps[1];
  Object.assign(speeds,{duration:1850,timeline:{tracks:[
    {target:ids(speeds,/^((frame-4|forward|rewind)-(edge|glint|spoke)|speed-\d+-mark|last-neighbor)/),
      to:890,label:'Nearest matches'},
    {target:ids(speeds,/-reading-/),from:430,to:920,label:'Read the angles'},
    {target:ids(speeds,/-direction$/),from:860,to:1320,label:'Three directions'},
    {target:'takeaway',from:1270,label:'One full pitch'}
  ]}});
  const [interval,insert]=deck.scenes[5].steps;
  const exposure=ids(interval,/^(frame-4-|timewheel-2-zero|last-neighbor|speed-24-reading)/);
  Object.assign(interval,{duration:2130,timeline:{cues:{place:1240},tracks:[
    {target:ids(speeds,/^(forward-|rewind-|speed-(16|48)-|speed-24-(fps|step|direction))/),
      to:450,label:'Isolate 24 fps'},
    {target:exposure,from:250,to:'place',label:'Carry the last exposure'},
    {target:ids(interval,/^(timewheel-0-|time-|sample-|compare-|missing)/),from:740,to:'place+90',label:'Show the missing frame'},
    {target:['jump','jump-num'],from:'place',to:1670,label:'One interval'},
    {target:'takeaway',to:410,label:'Release the 16 fps reading'},
    {target:'interval-note',from:1540,label:'Half the spacing'}
  ]},expect:[{target:'last-neighbor',at:[.1,.35,.5,.75,1],distanceTo:'frame-4-hub',equals:.745*141},
    {target:'frame-4-hub',equals:[1366,480]}]});
  Object.assign(insert,{duration:2420,timeline:{cues:{insert:450,trace:1170,read:1830},tracks:[
    {target:['missing','missing-label','jump','jump-num','speed-24-reading-arc','speed-24-reading-head'],to:'insert',label:'Gap'},
    {target:ids(insert,/^timewheel-1/),from:'insert',to:'trace',label:'Extra frame'},
    {target:['half-0','half-angle-0'],from:800,to:'trace+170',label:'First half'},
    {target:['half-1','half-angle-1'],from:'trace+140',to:'read',label:'Second half'},
    {target:'last-neighbor',from:'trace',to:'read',label:'Keep the old match'},
    {target:'timewheel-2-real',from:'trace',to:'read',label:'Next spoke'},
    {target:'interval-note',from:'read',label:'Direction'}
  ]},expect:[{target:'last-neighbor',at:[.3,.7,1],equals:pt(1366,480,.745*141,-15)},
    {target:'timewheel-2-real',equals:pt(1366,480,.745*141,30),after:'timewheel-1-real'}]});
  // Keep both candidates attached to the same physical spokes as the
  // camera changes from the tie back to the opening 24 fps example.
  const answer=deck.scenes[6].steps[0];
  Object.assign(answer,{duration:2730,timeline:{cues:{land:1340},tracks:[
    {target:ids(tieStep,/^(half-|limit)/),to:430,label:'Clear the threshold'},
    {target:ids(answer,/^(frame-4-|timewheel-2-|last-neighbor)/),from:250,to:'land',label:'Return to 24 fps'},
    {target:ids(answer,/^final-(real|near)-(arc|head|label)/),from:250,to:'land',label:'Compare the angles'},
    {target:['end-line-1','end-line-2'],from:'land-100',to:'land+390',stagger:230,label:'Read the two spokes'},
    {target:'equation',from:'land+350',to:'land+850',label:'Subtract one pitch'},
    {target:['end-line-3','end-line-4'],from:'land+700',to:'end-180',stagger:180,label:'Why backward'}
  ]},expect:[{target:'equation',contains:'{alias}{-15'},{target:'end-line-4',after:'equation'}]});
  return deck;
};
