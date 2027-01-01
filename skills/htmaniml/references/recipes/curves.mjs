// Add a separate sampling study to the complete tangency example.
import tangency from '../../examples/tangency.mjs';
export default kit=>{
  const {sampleCurve,line,text,math}=kit,deck=tangency(kit);
  const branches=sampleCurve('inverse',x=>[735+142*x,485-65/x],{
    domain:[-4,4],breaks:[0],gap:.25,tolerance:.25,style:{strokeWidth:5}
  });
  const L=(en,ko)=>({en,ko});
  return {...deck,title:L('Following a curve','곡선 따라가기'),scenes:[...deck.scenes,{
    eyebrow:L('02   /   DISCONTINUITY','02   /   불연속'),title:L('Why does the reciprocal split into two branches?','역수 그래프가 두 갈래로 나뉘는 이유는?'),
    subtitle:L('The function has no value at zero. Each branch gets its own stroke.','0에서는 역수가 정의되지 않습니다. 두 곡선은 따로 그립니다.'),
    steps:[{duration:1100,transition:'dissolve',transitionReason:'Switch to an independent function plot.',
      nodes:[
        line('axis',125,485,1345,485,{stroke:'$muted',strokeWidth:2}),
        line('asymptote',735,218,735,754,{stroke:'$accent2',dash:'7 9',strokeWidth:3}),
        text('zero',735,786,'x = 0',{align:'middle',fill:'$accent2',size:27}),
        math('equation',1055,314,'y=\\frac{1}{x}',{size:51,fill:'$accent'}),
        branches.nodes
      ],expect:[
        {target:'inverse-0',anchor:'end',equals:[699.5,745]},
        {target:'inverse-1',anchor:'start',equals:[770.5,225]}
      ]}]
  }]};
};
