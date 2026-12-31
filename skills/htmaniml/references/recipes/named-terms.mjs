// A single MathJax expression. Each wire, its source and the marker above
// the selected copy stay together when two identical symbols swap places.
export default ({math,tex,link,circle,text})=>{
  const L=(en,ko)=>({en,ko}),mid={align:'middle'},colors=['#147963','#B95727'];
  const term=(name,color)=>tex`\term{${name}}{\textcolor{${color}}{x_1}}`;
  const a=term('a',colors[0]),b=term('b',colors[1]);
  const twice=tex`2\term{input}{x_1}`;
  const values=[twice,tex`${a}+${b}`,tex`${b}+${a}`,twice];
  const headings=[
    L('Two readers share one input','두 곳에서 같은 입력을 읽습니다'),
    L('Each reader gets a copy','두 곳에 입력을 하나씩 보냅니다'),
    L('What happens if we swap the terms?','두 항의 순서를 바꾸면 어떻게 될까요?'),
    L('Both copies came from the same input','두 항의 원래 입력은 같습니다')
  ];
  function pose(value,i){
    const split=i===1||i===2;
    const termFrom=i===1?{a:'input',b:'input'}:i===3?{input:['a','b']}:undefined;
    return {title:headings[i],duration:2200,nodes:[
      math('sum',800,358,value,{size:116,...mid,termFrom}),
      circle('watch',0,0,8,{fill:split?colors[0]:'$ink',
        pin:{math:'sum',term:split?'a':'input'},offset:[0,-67]}),
      colors.map((color,k)=>{
        const x=520+520*k,id=k?'B':'A';
        return [
          circle(id,x,650,69,{fill:'$surface',stroke:color,strokeWidth:3}),
          text('label-'+id,x,650,id,{size:48,weight:700,fill:color,...mid}),
          link('wire-'+id,'sum',id,{sourceTerm:split?(k?'b':'a'):'input',
            sourceSide:'bottom',targetSide:'top',stroke:color,gap:15,arrow:true,strokeWidth:3})
        ];
      })
    ]};
  }
  return {title:headings[0],languages:['en','ko'],lang:'en',
    appearance:{[colors[0]]:'accent',[colors[1]]:'accent2'},
    scenes:[{title:headings[0],eyebrow:L('TERM TRACKING','수식 항 추적'),steps:values.map(pose)}]};
};
