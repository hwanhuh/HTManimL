// A click is a legal move. Its three poses lift, cross and lower the same disk.
// Only a landing adds a term to the move count. The empty outlines are the goal.
export default ({rect, text, line, path, polyline, circle, group, math, tex})=>{
  const L=(en,ko)=>({en,ko}), title=L('Can two disks reach C in two moves?','원판 두 개를 두 번 만에 C로 옮길 수 있을까?');
  const pegs=[356,800,1244], floor=643, high=293, widths=[208,362];
  const colors=['#168365','#ce5723'], names=['small','large'];
  const appearance={
    '#168365':['#07745c','#70d9b9'], '#ce5723':['#b44b20','#ffa56e'],
    '#92dbbd':['#42b595','#a6ecd2'], '#ffbf90':['#ef9262','#ffd1b0'],
    '#405260':['#566d77','#8c9ba8']
  };
  const middle={align:'middle'};
  function oval(id,x,y,w,h,fill,opt={}){
    const a=w/2, b=h/2, c=.552285;
    const p=(u,v)=>[x+a*u,y+b*v].join(' ');
    return path(id,`M${p(-1,0)} C${p(-1,-c)} ${p(-c,-1)} ${p(0,-1)} C${p(c,-1)} ${p(1,-c)} ${p(1,0)} C${p(1,c)} ${p(c,1)} ${p(0,1)} C${p(-c,1)} ${p(-1,c)} ${p(-1,0)} Z`,{fill,stroke:'none',...opt});
  }
  function disk(i,[x,y]){
    const id=names[i], w=widths[i], color=colors[i], top=y-37;
    return group(id+'-body',[
      oval(id+'-rim',x,y+21,w,29,color),
      rect(id,x-w/2,top,w,58,{fill:color}),
      oval(id+'-face',x,top,w,29,i?'#ffbf90':'#92dbbd'),
      oval(id+'-groove',x,top,w-38,20,'none',{stroke:color,strokeWidth:1.5,opacity:.7}),
      oval(id+'-slot',x,top,38,9,'$bg'),
      text(id+'-number',x,y-1,String(i+1),{size:36,weight:800,fill:'$bg',...middle})
    ]);
  }
  // Each colored unit denotes a move of that physical disk. Repeated 1s
  // keep their identities when they shift left to make room for the sum.
  const plan=[[0,1],[1,2],[0,2]];
  function tally(n){
    const cost=plan.slice(0,n).map(([i],j)=>tex`\textcolor{${colors[i]}}{\term{move${j}}{1}}`);
    return [
      text('tally-label',1510,63,L('MOVES','이동 횟수'),{align:'end',font:'mono',size:19,tracking:2,fill:'$muted'}),
      math('tally',1510,130,n?cost.join('+')+(n===3?'=3':''):'0',{align:'end',size:49})
    ];
  }
  function pose(points,n,route){
    return [
      rect('base',134,678,1332,17,{fill:'$line',rx:9}),
      pegs.map((x,j)=>[
        oval('foot'+j,x,678,106,17,'$line'),
        rect('peg'+j,x-11,402,22,276,{fill:'#405260',rx:10}),
        line('shine'+j,x-5,412,x-5,660,{stroke:'$bg',strokeWidth:3,opacity:.32}),
        text('label'+j,x,746,'ABC'[j],{...middle,size:36,weight:700,fill:j===2?'$accent':'$ink'})
      ]),
      // Peg C is the only legal final stack. Each vacant slot disappears
      // as its disk arrives. These are destinations, never extra disks.
      widths.map((w,i)=>n<(i?2:3)&&
        rect('goal'+i,pegs[2]-w/2,floor-(i?0:82)-43,w,75,
          {fill:'none',stroke:colors[i],strokeWidth:3,dash:'9 9',rx:17,opacity:.55})),
      route,
      [1,0].map(i=>{
        const [x,y]=points[i];
        // Paint each pin through its own hole, behind the next disk.
        return [disk(i,points[i]),rect('stem'+i,x-11,y-58,22,24,
          {fill:'#405260',rx:4,opacity:y===high?0:1,group:names[i]+'-body'})];
      }),
      tally(n)
    ];
  }
  const stacks=[[1,0],[],[]];
  const positions=()=>names.map((_,i)=>{
    const j=stacks.findIndex(s=>s.includes(i));
    return [pegs[j],floor-82*stacks[j].indexOf(i)];
  });
  // Redirect the proposed move from C to the free peg B before takeoff.
  // Once a disk lands, cue the source of the next legal move.
  const departure=(j,x)=>circle('takeoff'+j,x,355,7,{fill:colors[plan[j][0]]});
  const steps=[{
    nodes:pose(positions(),0,[
      polyline('trail0',[[356,355],[356,high],[1244,high],[1244,355]],
        {stroke:'$muted',strokeWidth:3,arrow:true,dash:'8 9',fill:'none'}),
      departure(0,pegs[0])
    ]),
    caption:L('If disk 1 goes straight to C, can disk 2 go there next?',
              '1번이 바로 C로 가면, 2번을 C에 놓을 자리가 있을까요?'),
    expect:[{target:'tally',equals:0}]
  }];
  const captions=[
    L('To move disk 2 to C next, we have to park disk 1 on B.','다음에 2번을 C로 옮기려면 1번을 B에 놓아야 합니다.'),
    L('Disk 2 now has a clear path to C. Disk 1 is still on B.','이제 2번을 C로 옮길 수 있습니다. 1번은 아직 B에 있습니다.'),
    L('Disk 1 moves twice and disk 2 moves once. Three moves are necessary and sufficient.',
      '1번은 두 번, 2번은 한 번 움직여야 합니다. 따라서 최소 세 번이 필요합니다.')
  ];
  plan.forEach(([i,to],j)=>{
    const before=positions(), from=stacks.findIndex(s=>s.at(-1)===i);
    if(from<0||from===to||stacks[to].at(-1)<i)throw Error('Illegal Hanoi move');
    stacks[to].push(stacks[from].pop());
    const after=positions(), a=pegs[from], b=pegs[to], duration=j===0?2890:i?2360:2030;
    const flight=(x)=>before.map((p,k)=>k===i?[x,high]:p);
    const trail=progress=>[
      polyline('trail'+j,[[a,355],[a,high],[b,high],[b,355]],
        {fill:'none',stroke:colors[i],strokeWidth:4,dash:'8 9',draw:j===0?1:progress,arrow:true}),
      departure(j,a)
    ];
    const part=62/(124+b-a), target='$'+names[i]+'-body';
    const move=(label,from,to,ease)=>({target,label,from,to,ease});
    const draw={target:'trail'+j,channel:'draw',label:'Trace the move'};
    const next=j+1<plan.length?departure(j+1,after[plan[j+1][0]][0]):null;
    steps.push({duration,captionAt:.9,caption:captions[j],
      beats:[
        ...(j===0?[{at:.135,nodes:pose(before,j,trail(1))}]:[]),
        {at:.28,nodes:pose(flight(a),j,trail(part)),timeline:{tracks:[
          move('Lift',45,'end',[.3,0,.3,1]),{...draw,from:180,to:'end'}]}},
        {at:.72,nodes:pose(flight(b),j,trail(1-part)),timeline:{tracks:[
          move('Cross',65,'end-65','smooth'),{...draw,from:65,to:'end-65'}]}}
      ],
      nodes:pose(after,j+1,[...trail(1),next]),timeline:{cues:{land:duration*.16},tracks:[
        move('Lower',0,'land',[.36,0,.68,1]),{...draw,from:0,to:'land'},
        ...(next?[{target:next.id,from:'land',to:'end',label:'Find the next disk'}]:[]),
        {target:'tally',from:'land',to:'end',label:'Count the landing'}
      ]},
      expect:[
        ...(j===0?[{target:'trail0',at:.135,anchor:'end',equals:[pegs[1],355]}]:[]),
        ...(next?[{target:next.id,equals:[next.x,355]}]:[]),
        {target:names[i]+'-number',at:.5,equals:i+1},
        {target:'tally',contains:j===2?'=3':tex`\term{move${j}}{1}`}
      ]
    });
  });
  if(stacks[2].join()!=='1,0')throw Error('Incomplete tower');
  return {title,appearance,lang:'en',languages:['en','ko'],scenes:[{
    id:'hanoi',title,eyebrow:'TOWERS OF HANOI',
    subtitle:L('Move one top disk at a time. Never put the larger disk on the smaller one.',
      '맨 위 원판만 하나씩 옮깁니다. 큰 원판은 작은 원판 위에 놓을 수 없습니다.'),steps
  }]};
};
