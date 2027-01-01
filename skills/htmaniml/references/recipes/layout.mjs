// One speed, three clocks. The initial array is the return pose too.
// Change a label or switch languages. No card widths are authored here.
export default ({arrange,frame2d,nextTo,surround,math,text,link,circle,tex})=>{
  const L=(en,ko)=>({en,ko});
  const title=L('How far can you travel at 15 m/s?','초속 15 m로 얼마나 멀리 갈 수 있을까?');
  const seconds=[1,60,3600],speed=15;
  const clocks=[L('One second','1초'),L('One minute','1분'),L('One hour','1시간')];
  const places=[L('A bus','버스 한 대 길이'),L('Nine blocks','100 m 거리 아홉 구간'),L('A commute','장거리 통근')];
  function card(id,label,value,focus,y){
    const color=focus?'$accent':'$ink';
    const body=arrange(id+'-body',[
      text(id+'-label',0,0,label,{size:24,weight:600,fill:focus?'$accent':'$muted'}),
      math(id+'-value',0,0,value,{size:36,fill:color})
    ],{columns:1,gap:15});
    return frame2d(id,[
      surround(id+'-edge',id+'-body',{pad:[21,18],rx:12,fill:'$surface',
        stroke:focus?'$accent':'$line',strokeWidth:focus?3:1.5}),
      body
    ],{y});
  }
  const cards=split=>seconds.flatMap((t,i)=>{
    const d=t*speed,y=split?(i-1)*152:0;
    return [card('time'+i,clocks[i],tex`${t}\,\mathrm{s}`,false,y),
      card('length'+i,places[i],d<1000?tex`${d}\,\mathrm{m}`:tex`${d/1000}\,\mathrm{km}`,i===1,y)];
  });
  function pose(open,split=false){
    const table=arrange('pairs',cards(split),{x:800,y:475,columns:open?2:6,gap:open?235:40,
      rowGap:36,scale:open?1.10:1});
    return [
      table,
      seconds.map((_,i)=>link('wire'+i,'time'+i+'-edge','length'+i+'-edge',
        {gap:9,stroke:i===1?'$accent':'$muted',arrow:true,strokeWidth:2.5})),
      circle('tip',0,0,5,{fill:'$accent',follow:'wire1'}),
      nextTo(math('rule',0,0,tex`d=v\,t`,{size:42,fill:'$accent'}),'pairs',{side:'top',gap:36})
    ];
  }
  // Separate the three lanes before widening the arrows.
  const row=pose(false),lanes=pose(false,true);
  return {title,lang:'en',languages:['en','ko'],appearance:'auto',duration:2000,
    scenes:[{title,eyebrow:L('CONSTANT SPEED','등속 운동'),steps:[
      {nodes:row,caption:L('Read each arrow as a trip at the same speed.','각 화살표는 같은 속도로 이동한 거리를 보여 줍니다.')},
      {nodes:pose(true),beats:[{at:.42,nodes:lanes}],caption:L('In a minute you travel 60 × 15 = 900 metres. Each block here is 100 metres.',
        '1분 동안 60 × 15 = 900 m를 이동합니다. 한 구간의 길이는 100 m입니다.')},
      {nodes:row,beats:[{at:.58,nodes:lanes}],caption:L('An hour is 60 of those minutes, or 54 kilometres at this speed.',
        '1시간은 60분이므로 이 속도로 54 km를 이동합니다.')}
    ]}]};
};
