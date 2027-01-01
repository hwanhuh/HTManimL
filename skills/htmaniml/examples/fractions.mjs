// Both stops point to the same typeset fraction. All three marks
// above the new bar travel from the original expression. Each wire ends on moving ink.
export default ({math,tex,link})=>{
  const L=(en,ko)=>({en,ko}),mid={align:'middle'};
  const colors=['#147963','#B95727'];
  const term=(id,letter,k)=>tex`\term{${id}}{\textcolor{${colors[k]}}{${letter}}}`;
  const left=tex`\frac{${term('num','A',0)}}{d}`,right=tex`\frac{${term('num','B',1)}}{d}`;
  const sum=tex`\frac{${term('a','A',0)}\term{join}{+}${term('b','B',1)}}{\term{den}{d}}`;
  const sources={a:{math:'left',term:'num'},b:{math:'right',term:'num'},join:{math:'plus',term:'op'}};
  const nodes=filled=>[
    math('left',420,340,left,{...mid,size:96}),
    math('plus',800,340,tex`\term{op}{+}`,{...mid,size:78}),
    math('right',1180,340,right,{...mid,size:96}),
    math('result',800,644,sum,{...mid,size:112,
      ...filled?{termFrom:sources}:{hiddenTerms:['a','join','b']}}),
    ['a','b'].map((id,i)=>link('arrow-'+id,sources[id].math,'result',{
      sourceTerm:'num',targetTerm:id,sourceSide:i?'left':'right',targetSide:i?'right':'left',
      arrow:true,stroke:colors[i],strokeWidth:3,gap:14,opacity:filled?1:0
    }))
  ];
  const title=L('Which part of the fraction changes?','분수의 어느 부분이 바뀔까요?');
  const track={target:'result',channel:'terms'};
  return {title,languages:['en','ko'],appearance:{[colors[0]]:'accent',[colors[1]]:'accent2'},
    scenes:[{title,eyebrow:L('ADDING FRACTIONS','분수의 덧셈'),
      subtitle:L('Both fractions have the same nonzero denominator.','분모는 서로 같고 0이 아닙니다.'),
      steps:[
        {nodes:nodes(false),caption:L('The new bar already has its denominator. What goes above it?',
          '아래 분수에는 이미 분모가 있습니다. 분수선 위에는 무엇이 올까요?')},
        {nodes:nodes(true),duration:3000,captionAt:.87,
          caption:L('Add the numerators and keep the common denominator.','분자끼리 더하고 공통 분모는 그대로 둡니다.'),
          timeline:{cues:{first:1160,second:1420,done:2580},tracks:[
            {...track,terms:'a',via:[692,280],to:'first'},
            {...track,terms:'join',from:'first-300',to:'second+300'},
            {...track,terms:'b',via:[908,280],from:'second',to:'done'},
            {target:['arrow-a','arrow-b'],channel:'opacity',from:390,to:570,stagger:1420}
          ]},
          expect:['a','b'].map((id,i)=>({target:'arrow-'+id,anchor:'end',at:i?[.68,.8,1]:[.2,.34,.6,1],
            distanceTo:{target:'result',term:id,anchor:i?'right':'left'},equals:14}))
        }
      ]}]};
};
