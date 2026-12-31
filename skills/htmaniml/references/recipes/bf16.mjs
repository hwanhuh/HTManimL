// Follow the same eight positive, normal BF16 samples through two marginal distributions.
// The first and last columns are 0.5 and 1.875. No model measurements are used.
export default ({rect,line,text,math,tex,group})=>{
  const L=(en,ko)=>({en,ko}), mid={align:'middle'};
  const samples=[0.5,0.5625,0.625,0.6875,0.75,0.8125,1.75,1.875];
  const fields=samples.map(x=>{
    const exponent=Math.floor(Math.log2(x)), E=exponent+127, F=128*(x/2**exponent-1);
    const word=(E<<7)|F;
    if(!Number.isInteger(F)||x!==2**((word>>7)-127)*(1+(word&127)/128))throw Error('BF16 round trip');
    return {E,F};
  });
  const bins=k=>[...new Set(fields.map(r=>r[k]))].map(v=>fields.filter(r=>r[k]===v).length);
  const H=k=>bins(k).reduce((s,n)=>s-n/fields.length*Math.log2(n/fields.length),0);
  // Independent checks for this specific experiment, including the assumption behind 8 × 1/8.
  if(bins('E').join()!=='6,2'||bins('F').length!==8||Math.abs(H('E')-.8112781244591328)>1e-12||H('F')!==3)
    throw Error('Check the frequencies and substitutions');
  const label=(id,x,y,value,opts)=>text(id,x,y,value,{...mid,size:25,...opts});
  const formula=(id,x,y,value,size,fill='$ink')=>math(id,x,y,value,{...mid,size,fill,maxWidth:655});
  function rows(phase){
    // Move vertically before stacking. A diagonal shortcut would cover the repeated values.
    const lifted=phase>0,stacked=phase>1,highlight=phase>2;
    return ['E','F'].map((k,j)=>{
      const color=j?'$accent2':'$accent',center=j?1150:450,counts=bins(k);
      const xFor=i=>center+(j?76:132)*(i-(counts.length-1)/2);
      const ids=[...new Set(fields.map(r=>r[k]))];
      return [
        formula('field'+k,center,247,j?tex`F\quad(7\,\mathrm{bits})`:tex`E\quad(8\,\mathrm{bits})`,36,color),
        lifted&&line('axis'+k,center-307,535,center+307,535,{stroke:'$line',strokeWidth:3}),
        fields.map((r,i)=>{
          const h=fields.slice(0,i).filter(t=>t[k]===r[k]).length;
          const x=stacked?xFor(ids.indexOf(r[k])):center+76*(i-3.5),y=lifted?512-40*h:426;
          return group('tiles',[rect(k+i,x-34,y-18,68,36,{fill:color,rx:5}),
            label('digit'+k+i,x,y,r[k],{fill:'$bg',font:'mono'})]);
        }),
        stacked&&group('counts'+k,counts.map((n,i)=>label('count'+k+i,xFor(i),570,n+'/'+fields.length,
          {fill:highlight?color:'$muted',weight:highlight?750:500})))
      ];
    });
  }
  const rule=formula('definition',800,653,tex`H(X)=-\sum_v p_v\log_2 p_v`,35);
  const sum=bins('E').map(n=>tex`-\tfrac{${n}}8\log_2\tfrac{${n}}8`).join('');
  const answers=[formula('evalE',450,758,tex`H(E)=${sum}\approx${H('E').toFixed(2)}`,36,'$accent'),
    formula('evalF',1150,758,tex`H(F)=-8\cdot\tfrac18\log_2\tfrac18=${H('F')}`,38,'$accent2')];
  return {title:L('BF16 and compression','BF16과 압축'),lang:'en',languages:['en','ko'],appearance:'auto',scenes:[
    {id:'fields',title:L('Which BF16 field repeats more often?','BF16의 어느 필드에서 값이 더 많이 반복될까?'),
      subtitle:L('Eight positive normal values, shown in order. E is the exponent field and F is the stored fraction.',
        '양의 정규수 여덟 개를 같은 순서로 나열했습니다. E는 지수 필드, F는 저장된 소수부입니다.'),
      steps:[{nodes:[rows(0),formula('value',800,649,tex`x=2^{E-127}(1+F/128)`,47)],
        caption:L('The first pair gives 0.5. The last gives 1.875. All eight sign bits are zero.',
          '첫 쌍은 0.5, 마지막 쌍은 1.875입니다. 부호 비트는 모두 0입니다.'),
        expect:[{target:'digitE0',equals:126},{target:'digitF7',equals:112}]}]},
    {id:'counts',title:L('Stack equal values','같은 값끼리 쌓으면?'),
      subtitle:L('Each tile is one sample. The fractions below give its relative frequency.',
        '한 칸은 표본 하나입니다. 열 아래에는 각 값이 나온 비율을 적었습니다.'),
      steps:[{duration:2500,beats:[{at:.4,nodes:rows(1)}],nodes:rows(2),captionAt:.87,
        timeline:{tracks:[{target:'$tiles',to:970,label:'Stack by value'},
          {target:['$countsE','$countsF'],from:970,to:1280,label:'Read frequencies'}]},
        caption:L('The exponent 126 occurs six times. Every fraction occurs once.',
          '지수 126은 여섯 번 나옵니다. 소수부는 여덟 값이 한 번씩 나옵니다.'),
        expect:[{target:'countE0',equals:'6/8'},{target:'countE1',equals:'2/8'},{target:'countF7',equals:'1/8'}]}]},
    {id:'entropy',title:L('How much information does each field carry?','두 필드의 정보량은 얼마나 다를까?'),
      subtitle:L('Compare empirical entropy in bits per symbol, treating the fields separately.',
        '두 필드를 따로 부호화한다고 가정하고 기호당 경험 엔트로피를 비트 단위로 비교합니다.'),
      steps:[
        {duration:1150,nodes:[rows(2),rule],
          caption:L('For each distinct value, multiply its information by its frequency and sum the terms.',
            '각 값의 정보량에 그 값이 나온 비율을 곱해 모두 더합니다.')},
        {duration:2650,nodes:[rows(3),rule,answers],captionAt:.8,
          timeline:{cues:{first:200,second:1080,read:2020},tracks:[
            {target:'$countsE',to:'first',label:'Highlight 6/8 and 2/8'},
            {target:'evalE',from:'first',to:850,label:'Substitute E'},
            {target:'$countsF',from:850,to:'second',label:'Highlight eight 1/8 bins'},
            {target:'evalF',from:'second',to:'read',label:'Substitute F'}
          ]},
          caption:L('The exponent has more room for compression here. A real file also needs a codebook or other metadata.',
            '이 예시에서는 지수의 압축 여지가 더 큽니다. 실제 파일에는 부호표 같은 부가 정보도 들어갑니다.'),
          expect:[{target:'definition',at:.5,contains:tex`\sum_v`},
            {target:'evalF',at:.32,visible:false},{target:'evalE',contains:tex`\approx0.81`},
            {target:'evalF',contains:'=3',after:'evalE'},{target:'@caption',after:'evalF'}]}
      ]}
  ]};
};
