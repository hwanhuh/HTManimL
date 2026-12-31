// One score pair, one common offset. Each fraction below is a single
// formula. The two identical shifts in the denominator get separate names
// so both can travel into the one common factor. The bar resizes on its own.
// Additional paints for diagrams, ordered light then dark.
const appearance={
  '#f3f4fc':'ink',
  '#a6b5c9':'muted',
  '#485970':'line',
  '#65758f':['#77868f','#768c99']
};
export default ({math,tex,text,numberText,line,circle})=>{
  const L=(ko,en)=>({ko,en}), gold='#ffc36f',mint='#67e5cb',gray='#a6b5c9';
  const title=L('두 점수에 5를 더하면 확률은?', 'Add five to both scores. What changes?');
  // Keep numerator and denominator scores distinct even when they print
  // the same value. In step three, 7 fans out into 2 and +5, and 6 into 1
  // and +5. The next step collects the two lower shifts into one factor.
  const power=(name,v,shift='')=>tex`e^{\term{${name}}{${v}}${shift?tex`{\color{#ffc36f}\term{${shift}}{+5}}`:''}}`;
  const fraction=(a,b,split=false)=>tex`\frac{${power('first',a,split&&'top')}}{${power('left',a,split&&'denA')}+${power('right',b,split&&'denB')}}`;
  const factor=name=>tex`{\color{#ffc36f}\term{${name}}{e^5}}`;
  const wide=[
    fraction(2,1), fraction(7,6), fraction(2,1,true),
    tex`\frac{${factor('top')}\,${power('first',2)}}{${factor('common')}\,(${power('left',2)}+${power('right',1)})}`,
    fraction(2,1)
  ];
  const probability=(a,b)=>Math.exp(a)/(Math.exp(a)+Math.exp(b));
  if(Math.abs(probability(2,1)-probability(7,6))>1e-12)throw Error('Check scores');
  const headlines=[title,L('두 점수가 함께 움직입니다.', 'Both scores move together.'),
    L('새 지수를 원래 점수와 5로 나눠 씁니다.', 'Write each exponent as the old score plus five.'),
    L('분자와 분모에 같은 인수가 생깁니다.', 'The same factor appears above and below.'),
    L('확률을 결정하는 건 두 점수의 차이입니다.', 'Only the gap between the two scores matters.')];
  const captions=[
    L('점수 2와 1을 소프트맥스에 넣었습니다. 첫 번째 점수를 따라가 봅시다.', 'Start with scores 2 and 1. Follow the probability of the first one.'),
    L('7과 6을 넣어도 첫 번째 확률은 같습니다. 왜 그럴까요?', 'At 7 and 6, the first probability stays the same. Why?'),
    L('주황색 부분만 새로 더해졌습니다.', 'The orange terms are the common shift.'),
    L('지수의 덧셈을 곱셈으로 풀면 위아래에서 같은 값을 약분할 수 있습니다.', 'Turn addition in each exponent into multiplication, then cancel the shared factor.'),
    L('7과 6에서 5를 빼면 처음의 2와 1입니다. 두 점수의 차이도, 확률도 그대로입니다.', 'Subtract five from 7 and 6 to recover 2 and 1. The gap and the probability stay the same.')
  ];
  function drawing(k){
    const x=i=>224+144*i;
    const start=k>0&&k<4?6:1;
    return [
      math('lhs',511,395,tex`p_1=`,{size:74,align:'end'}),
      math('ratio',789,395,wide[k],{align:'middle',size:82,maxWidth:500,morph:true,
        ...(k===2?{termFrom:{top:'first',denA:'left',denB:'right'}}:{}),
        ...(k===3?{termFrom:{common:['denA','denB']}}:{})}),
      math('rhs',1080,395,tex`\approx ${probability(2,1).toFixed(3)}`,{size:72,fill:mint}),
      line('axis',x(0),687,x(8),687,{stroke:'#485970',strokeWidth:2}),
      ...Array.from({length:9},(_,j)=>[
        line('tick'+j,x(j),679,x(j),698,{stroke:'#65758f',strokeWidth:2}),
        text('n'+j,x(j),735,j,{align:'middle',size:24,fill:gray,font:'mono'})]),
      line('gap',x(start),687,x(start+1),687,{stroke:mint,strokeWidth:5}),
      ...[0,1].map(i=>circle('point'+i,x(start+i),687,13,{fill:i?mint:'#f3f4fc',stroke:'#0d1421',strokeWidth:3})),
      ...[0,1].map(i=>numberText('reading'+i,x(start+i),618,start+i,
        {precision:1,align:'middle',size:27,font:'mono',fill:i?mint:'#f3f4fc'})),
      math('delta',x(start+.5),564,tex`\Delta=1`,{align:'middle',size:36,fill:mint})
    ];
  }
  return {title,appearance,lang:'en',languages:['en','ko'],theme:{bg:'#0d1421',accent:mint,accent2:gold},
    scenes:[{id:'shift',title,eyebrow:'SOFTMAX    /    SHIFT INVARIANCE',steps:wide.map((_,i)=>({
      title:headlines[i],caption:captions[i],nodes:drawing(i),
      expect:[{target:'rhs',contains:'0.731'},{target:'delta',contains:'=1'}],
      duration:i===1?2430:1840,...(i?{captionAt:.76,timeline:{
        cues:i===1?{move:190,exponents:1010,read:1800}:{rewrite:310,read:1300},
        tracks:[
          {target:'@title',to:930,label:'Question'},
          {target:'ratio',from:i===1?'exponents':'rewrite',to:'read',label:['','Exponents','Split','Factor','Cancel'][i]},
          ...([1,4].includes(i)?[{target:['gap','point0','point1','reading0','reading1','delta'],from:i===1?'move':'rewrite',to:i===1?'exponents':'read',
            label:'Translate together',ease:[.37,0,.24,1]}]:[])
        ]}}:{})
    }))}]};
};
