// The timing pair comes from Hwan Heo's Faster Inference, Fewer Bytes,
// slide 16. Both measurements cover the full inference workload.
export default ({rect,text,line})=>{
  const times=[9.250,7.184],names=['PyTorch','Naive CUDA'];
  const a='$accent',m='$muted';
  const label=(id,x,y,s,size=30,fill='$ink')=>text(id,x,y,s,{align:'middle',weight:640,size,fill});
  const outline=(id,x,y,w,h,stroke=a)=>rect(id,x,y,w,h,{rx:9,stroke,strokeWidth:3,fill:'none'});
  const operations=['RMS coefficient','Normalize','Rotate'];
  const origin=420,span=790,barY=i=>342+154*i;
  const track=(id,i)=>outline(id,origin,barY(i)-35,span,70,id==='focus'?m:a);
  const rails=[track('focus',0),track('copy',1)];
  const named=[rails,names.map((s,i)=>label('name'+i,235,barY(i),s))];
  const fill=(i,v)=>rect('fill'+i,origin,barY(i)-35,span*v/times[0],70,{fill:i?a:m,rx:8});
  const value=i=>label('value'+i,1345,barY(i),times[i].toFixed(3)+' s',34,i?a:'$ink');
  const setup=[
    operations.map((s,i)=>[
      rect('op'+i,214+i*406,398,360,100,{fill:'$surface',rx:8}),
      label('label'+i,394+i*406,448,s),
      i<2&&line('next'+i,581+i*406,448,612+i*406,448,{arrow:true,stroke:m,strokeWidth:3})]),
    outline('focus',178,360,1244,176),
    label('scope',800,613,'One kernel',35,a)
  ];
  return {title:'From a kernel to a stopwatch',appearance:'auto',scenes:[
    {title:'Which operations share a kernel?',steps:[{nodes:setup}]},
    {title:'How long did the whole model take?',subtitle:'End-to-end inference time in seconds, on the same workload.',
      steps:[
        {duration:3200,beats:[
          // The second outline appears over the first only after it lands.
          {at:.4,nodes:[track('focus',0),track('copy',0)],timeline:{tracks:[
            {target:'focus',from:190,to:1190},{target:'copy',from:1190,to:1280}]}},
          {at:.68,nodes:[named,fill(0,0)],timeline:{tracks:[
            {target:'copy',to:740},{target:['name0','name1'],from:330,to:850}]}}
        ],nodes:[named,fill(0,times[0]),value(0),fill(1,0)],
        timeline:{tracks:[{target:'fill0',to:720},{target:'value0',from:710,to:965}]},
        expect:[{target:'focus',at:[.24,.4,.55,.68]},{target:'value0',equals:'9.250 s'}]},
        {duration:1950,nodes:[named,times.map((v,i)=>[fill(i,v),value(i)])],
          timeline:{tracks:[{target:'fill1',to:1150},{target:'value1',from:1130,to:1480}]},
          captionAt:.8,caption:'Inference time fell by '+(100*(1-times[1]/times[0])).toFixed(1)+'% on this workload.',
          expect:[{target:'value1',equals:'7.184 s'}]}
      ]}
  ]};
};
