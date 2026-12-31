// Keep the operands. Clear the neighboring branch. Open their pipeline.
// A one-head example with unit gain, no bias, nonzero inputs and epsilon zero.
export default ({rect,math,tex,text,group,link})=>{
  const L=(en,ko)=>({en,ko}), title=L('Which vectors set the score?','어떤 벡터가 점수를 정할까?');
  const tokens=['q','k','v'],colors=['$accent','$accent2','$muted'],mid={align:'middle'};
  function input(i,open){
    const x=open?207:380+420*i,y=open?346+218*i:410,id=tokens[i],fill=colors[i];
    return group(id,[
      rect(id,x-106,y-72,212,144,{rx:12,fill:'$surface',stroke:fill,strokeWidth:2}),
      math(id+'-symbol',x,y,id,{size:open?77:61,...mid,fill}),
      text(id+'-name',x,y+105,[L('Query','쿼리'),L('Key','키'),L('Value','값')][i],{size:25,...mid,fill})
    ]);
  }
  const first={nodes:[tokens.map((_,i)=>input(i,false)),
    math('score',800,682,tex`s=q^\top k / \sqrt{d}`,{size:48,...mid})],
    caption:L('Only the query and key enter this dot product. The value is used later.','내적에는 쿼리와 키만 들어갑니다. 값은 이후에 사용합니다.')};
  function chain(id,i){
    const y=346+218*i;
    return [tex`\rho_${id}=\sqrt{\tfrac{1}{d}\sum_j ${id}_j^2}`,
      tex`\hat ${id}=${id}/\rho_${id}`,tex`R_${i?'n':'m'}\hat ${id}`].map((expression,k)=>{
      const x=561+372*k,key=id+'-'+k;
      return group('op'+k,[
        link(key+'-arrow',k?id+'-'+(k-1):id,key,{arrow:true,stroke:'$muted',gap:10}),
        rect(key,x-150,y-72,300,144,{rx:9,stroke:'$line',fill:'$surface'}),
        math(key+'-eq',x,y,expression,{size:40,maxWidth:262,...mid,fill:colors[i]})
      ],{delay:.50+k*.14,span:.135});
    });
  }
  const second={duration:3200,captionAt:.92,
    caption:L('Here the two rotation angles depend on the positions m and n.','두 회전 각도는 각각 위치 m과 n에 따라 달라집니다.'),
    title:L('Inside the query and key paths','쿼리와 키의 내부 연산'),
    subtitle:L('One RMS normalization and one position-dependent rotation per vector.','각 벡터에 RMS 정규화와 위치에 따른 회전을 적용합니다.'),
    nodes:[input(0,true),input(1,true),chain('q',0),chain('k',1),
      math('new-score',800,739,tex`s'=(R_m\hat q)^\top(R_n\hat k)/\sqrt{d}`,{size:42,...mid})],
    timeline:{cues:{focus:1664,score:2688},tracks:[
      {target:'@title',to:950,label:'Shift the question'},
      {target:'@subtitle',from:760,to:1340,label:'Name the two operations'},
      {target:['$q','$k'],to:'focus',label:'Keep both operands'},
      {target:['$v','score'],to:1250,label:'Clear the other branch'},
      {target:'new-score',from:'score',to:'end',label:'Read the transformed score'}
    ]}};
  return {title,lang:'en',languages:['en','ko'],appearance:'auto',scenes:[
    {title,eyebrow:'ATTENTION    /    Q, K, V',steps:[first,second]}]};
};
