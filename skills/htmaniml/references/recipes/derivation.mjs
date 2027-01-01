// Keep the drawing and every completed line in view. Two copies of x
// travel from different rectangles, then meet in the middle coefficient.
export default ({alignTerms,frame2d,rect,math,tex})=>{
  const L=(en,ko)=>({en,ko}),title=L('Why does the middle term double?','가운데 항은 왜 두 배가 될까?');
  const colors=['#147963','#b95727'],mid={align:'middle'};
  const ink=(term,body,i)=>tex`\term{${term}}{\textcolor{${colors[i]}}{${body}}}`;
  const unit=110,x=3,side=x*unit,full=side+unit;
  const area=(x+1)**2;
  const diagram=frame2d('square',[
    rect('base',0,0,full,full,{fill:'$surface',stroke:'$line',strokeWidth:2}),
    rect('top-strip',0,0,side,unit,{fill:colors[0],opacity:.14}),
    rect('side-strip',side,unit,unit,side,{fill:colors[1],opacity:.14}),
    rect('inside',0,unit,side,side,{stroke:'$line',strokeWidth:2}),
    rect('corner',side,0,unit,unit,{stroke:'$line',strokeWidth:2}),
    math('top',side/2,unit/2,ink('area','x',0),{...mid,size:62}),
    math('side',side+unit/2,unit+side/2,ink('area','x',1),{...mid,size:62}),
    math('large',side/2,unit+side/2,'x^2',{...mid,size:78}),
    math('one',side+unit/2,unit/2,'1',{...mid,size:48}),
    math('width',side/2,full+38,'x',{...mid,size:36,fill:'$muted'}),
    math('extra',side+unit/2,full+38,'1',{...mid,size:33,fill:'$muted'}),
    math('height',-38,unit+side/2,'x',{...mid,size:36,fill:'$muted'}),
    math('strip',-38,unit/2,'1',{...mid,size:33,fill:'$muted'})
  ],{x:182,y:245});
  const eq=tex`\term{eq}{=}`,a=ink('a','x',0),b=ink('b','x',1);
  const rows=[
    ['square-area',tex`A(x)${eq}(x+1)^2`],
    ['parts',tex`A(x)${eq}x^2+${a}+${b}+1`],
    ['collect',tex`A(x)${eq}x^2+2\term{combined}{x}+1`],
    ['check',tex`A(${x})${eq}${x*x}+${2*x}+1=${area}`]
  ];
  const source=(math,term='area')=>({math,term});
  const copies={a:source('top'),b:source('side')};
  const merge={combined:[source('parts','a'),source('parts','b')]};
  const transfers=[null,copies,merge];
  const nodes=i=>[diagram,alignTerms('work',rows.slice(0,i+1).map(([id,value],j)=>{
    // A correspondence belongs only to the click that adds this line.
    const termFrom=j===i?transfers[i]:null;
    return math(id,0,0,value,{size:54,...(termFrom?{termFrom}:{})});
  }),{x:948,y:277,gap:76})];
  const part={target:'parts',channel:'terms',duration:1040};
  return {title,lang:'en',languages:['en','ko'],appearance:{[colors[0]]:'accent',[colors[1]]:'accent2'},
    scenes:[{title,eyebrow:L('GEOMETRY    /    SQUARES','기하    /    정사각형'),
      subtitle:L('A square of side x grows by one unit in each direction.',
        '한 변이 x인 정사각형의 가로와 세로를 각각 1만큼 늘립니다.'),
      steps:[
        {nodes:nodes(0),caption:L('What is the area of each shaded strip?','색칠한 두 직사각형의 넓이는 각각 얼마일까요?')},
        {nodes:nodes(1),duration:2450,captionAt:.83,
          caption:L('Each strip is one unit wide and x units long. Each contributes x.','두 직사각형 모두 폭이 1이고 길이가 x이므로 넓이는 각각 x입니다.'),
          timeline:{cues:{first:80,second:'first+710',finish:'second+1040'},tracks:[
            {...part,terms:'a',from:'first',swing:-16,via:[780,345]},
            {...part,terms:'b',from:'second',swing:16,via:[895,545]},
            {target:'parts',from:'finish-160',duration:420}
          ]}},
        {nodes:nodes(2),duration:1800,captionAt:.77,
          caption:L('The two equal areas add to 2x.','넓이가 같은 두 부분을 합하면 2x입니다.'),
          timeline:{tracks:[
            {target:'collect',channel:'terms',terms:'combined',duration:1080},
            {target:'collect',from:920,duration:410}
          ]}},
        {nodes:nodes(3),duration:1250,captionAt:.7,
          caption:L('For x = 3, the four pieces fill a 4 × 4 square.','x = 3일 때 네 조각이 4 × 4 정사각형을 채웁니다.'),
          timeline:{tracks:[{target:'check',from:180,duration:630}]},
          expect:[{target:'check',visible:false,at:.1},{target:'check',contains:'=16'}]}
      ]}]};
};
