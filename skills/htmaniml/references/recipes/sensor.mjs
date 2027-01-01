// Simulated readings in hundredths of a degree. Each pair has a random
// spread about a known center, which rises from 25.5 °C to 28.5 °C.
export function readings(){
  const data=[];
  let seed=295;
  for(let i=0;i<500;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    const center=i<150?2550:2850,spread=seed%249;
    data.push(center-spread,center+spread);
  }
  return data;
}

export default ({expr,rect,line,text,numberText,circle})=>{
  const {lookup,bucket,choose,paint,fixed,add,sub,mul}=expr;
  const tr=(en,ko)=>({en,ko});
  const data=readings(),bins=Array.from({length:8},()=>[]),counts=bins.map(()=>0);
  let sum=0;
  // Do the aggregation once, while building the deck. A seek only needs
  // one row of [count, mean] and one count for each of the eight bars.
  const rows=data.map((v,i)=>{
    sum+=v;
    counts[Math.floor(v/100)-23]++;
    bins.forEach((column,j)=>column.push(counts[j]));
    return [i+1,sum/(100*(i+1))];
  });
  const labels=[tr('Below 27 °C','27 °C 미만'),tr('At least 27 °C','27 °C 이상')];
  const left=170,base=700,width=111,scale=1.85;
  const derive={
    row:lookup('index',rows),
    shown:fixed(expr.y('row'),2),
    band:bucket('shown',[27]),
    ink:paint('band',['$accent','$accent2']),
    status:choose('band',labels),
    meanX:add(left,mul(width,sub('shown',23)))
  };
  const small={size:25,fill:'$muted'},center={align:'middle'};
  const nodes=[
    text('countAxis',left,253,tr('Readings per 1 °C interval','1 °C 구간별 측정 횟수'),small),
    [0,50,100,150,200].map(n=>[
      line('grid'+n,left,base-scale*n,left+8*width,base-scale*n,{stroke:'$line',strokeWidth:2}),
      text('count'+n,left-24,base-scale*n,String(n),{...small,align:'end'})
    ]),
    bins.map((column,i)=>{
      const h=mul(scale,lookup('index',column));
      return rect('bin'+i,left+i*width+5,0,width-10,0,{
        fill:'$muted',opacity:.68,bind:{y:sub(base,h),h}
      });
    }),
    Array.from({length:9},(_,i)=>text('degree'+i,left+i*width,742,String(23+i),{
      ...small,...center,...(i===4?{fill:'$ink',weight:800}:{})
    })),
    text('unit',left+8*width+33,742,'°C',small),
    line('meanLine',0,316,0,base,{strokeWidth:6,bind:{x1:'meanX',x2:'meanX',stroke:'ink'}}),
    circle('meanTip',0,316,10,{bind:{x:'meanX',fill:'ink'}}),
    text('meanLabel',1320,337,tr('Running mean','누적 평균'),{...small,...center,size:29}),
    numberText('mean',1320,414,0,{...center,size:65,weight:750,precision:2,suffix:' °C',
      bind:{number:'shown',fill:'ink'}}),
    text('status',1320,492,'',{...center,size:32,weight:700,bind:{text:'status',fill:'ink'}}),
    numberText('samples',1320,641,0,{...center,size:32,suffix:tr(' readings','회 측정'),bind:{number:expr.x('row')}})
  ];
  // Stop halfway inside each sample's interval. Moving to the next sample
  // then crosses the integer index exactly halfway through the click.
  const stop=(count,options={})=>({params:{index:count-.5},nodes,...options});
  const before=[0,.49999],after=[.5,.50001,1];
  const title=tr('When will the display reach 27.00 °C?','표시값이 언제 27.00 °C에 도달할까요?');
  return {title,languages:['en','ko'],appearance:'auto',ease:'linear',scenes:[{
    title,derive,
    subtitle:tr('This simulated sensor warms up after 300 readings. The line tracks the mean rounded to two decimal places.',
      '모의 센서는 300회 측정 후 따뜻해집니다. 세로선은 소수점 둘째 자리까지 반올림한 평균을 가리킵니다.'),
    steps:[
      stop(300),
      stop(598,{duration:2400,caption:tr('Will one more reading be enough?','한 번 더 측정하면 충분할까요?'),
        captionAt:.88,expect:[{target:'mean',equals:'26.99 °C'},{target:'status',equals:labels[0]}]}),
      stop(599,{duration:1200,captionAt:.65,
        caption:tr('At reading 599, the mean is about 26.9952 °C. The display rounds it to 27.00 °C.',
          '599회째의 평균은 약 26.9952 °C입니다. 반올림하면 27.00 °C가 표시됩니다.'),
        expect:[
          {target:'mean',at:before,equals:'26.99 °C'},{target:'mean',at:after,equals:'27.00 °C'},
          {target:'samples',at:before,equals:598},{target:'samples',at:after,equals:599},
          {target:'status',at:before,equals:labels[0]},{target:'status',at:after,equals:labels[1]},
          {target:'meanLine',anchor:'end',at:before,equals:[612.89,700],tolerance:.01},
          {target:'meanLine',anchor:'end',at:after,equals:[614,700],tolerance:.01}
        ]}),
      stop(1000,{duration:3100,captionAt:.8,
        caption:tr('The unrounded mean reached exactly 27 °C one reading later, at reading 600.',
          '반올림 전 평균이 정확히 27 °C가 된 시점은 한 번 더 측정한 600회째였습니다.'),
        expect:[{target:'mean',equals:'27.60 °C'},{target:'samples',equals:1000}]})
    ]
  }]};
};
