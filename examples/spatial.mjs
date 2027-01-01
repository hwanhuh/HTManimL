/*
 * An offline, bilingual htmaniml talk. Build with Node 20+:
 *   node /path/to/htmaniml/scripts/deck.mjs build spatial.mjs spatial.html
 *
 * Original discrete example. This is a counting model, not a benchmark.
 * The voxel-to-token idea is motivated by Xiang et al., §§3.1–3.2:
 * https://arxiv.org/html/2412.01506v1
 * Full self-attention follows Vaswani et al., §§3.2 and 4:
 * https://arxiv.org/html/1706.03762v7
 * The attention pattern here is an independent assumption. In particular,
 * the SLat VAE paper describes shifted windows in its encoder and decoder.
 */
// Additional paints for diagrams, ordered light then dark.
const appearance={
  '$accent':'blue',
  '#007967':'accent',
  '#ab4900':'accent2',
  '#b7c3c9':'line',
  '#d9e1e2':['#d9e1e2','#25323a'],
  '#e1e9e8':'surface',
  '#c4d3d7':'line'
};
export default function spatial({voxelTile, rect, text, line, path, voxels, math, tex, group}) {
  const L = (ko, en) => ({ko, en});
  const range = n => Array.from({length:n}, (_,i) => i);
  const fmt = n => n.toLocaleString('en-US');
  const color = {
    paper:'#f8f8f4', ink:'#142a3c', muted:'#506675', rule:'#bccbd0',
    blue:'#416ff2', blueInk:'#2551bf', teal:'#22bba5', tealInk:'#007967',
    orange:'#ff8a2a', orangeInk:'#ab4900', inside:'#b7c3c9', empty:'#d9e1e2'
  };
  const theme = {
    bg:color.paper, surface:'#e6eeef', ink:color.ink, muted:color.muted, line:color.rule,
    accent:color.blueInk, accent2:color.orange,
    font:'"Helvetica Neue", Arial, "Pretendard", "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif',
    mono:'"SFMono-Regular", Consolas, "Liberation Mono", monospace'
  };
  const t = (id,x,y,value,size,opt={}) => text(id,x,y,value,{size,weight:500,tracking:-.35,...opt});
  const mid = (id,x,y,value,size,opt={}) => t(id,x,y,value,size,{align:'middle',...opt});
  const mono = (id,x,y,value,size,opt={}) => t(id,x,y,value,size,{font:'mono',tracking:0,...opt});
  const rule = (id,x,y,xx,yy,c=color.rule,sw=1.5,opt={}) => line(id,x,y,xx,yy,{stroke:c,strokeWidth:sw,...opt});
  const stamp = (id,x,y,value,fill,options={}) => mono(id,x,y,value,23,{weight:700,fill,...options});
  const top = (chapter,title,subtitle,tag) => [
    rect('folio-mark',80,48,18,18,{fill:color.orange}),
    t('folio',113,57,chapter,22,{fill:color.muted,weight:650,tracking:.7,maxWidth:1030}),
    mono('folio-right',1520,57,tag,22,{fill:color.muted,align:'end',weight:600}),
    rule('head-rule',80,89,1520,89),
    t('headline',78,152,title,55,{matchWords:true,weight:750,tracking:-1.8,maxWidth:1445}),
    subtitle && t('subhead',81,220,subtitle,28,{fill:color.muted,maxWidth:1438})
  ];
  const endNote = (value,opt={}) => [
    rule('footer-rule',80,786,1520,786),
    t('takeaway',81,835,value,29,{weight:550,maxWidth:1438,...opt})
  ];

  // A and B have the same bounding box. A cell is active precisely when it is
  // occupied and a face-neighbor is unoccupied, including outside the grid.
  const R=6, H=R-1, d=64;
  const desc=range(R).reverse();
  const cube=desc.flatMap(z=>desc.flatMap(y=>desc.map(x=>[x,y,z])));
  const key=p=>p.join('_'), ends=p=>p.filter(a=>a===0||a===H).length;
  const neighbors=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  const subject=(id,name,fill,dark,occupied)=>{
    const interior = new Set(occupied.map(key));
    const live = occupied.filter(p=>neighbors.some(delta=>!interior.has(key(p.map((a,i)=>a+delta[i])))));
    const active=new Set(live.map(key)), counts=desc.map(z=>live.filter(p=>p[2]===z).length);
    return {id,name,fill,dark,occupied,interior,live,active,counts,N:live.length};
  };
  const A=subject('A',L('골조','Open frame'),color.blue,color.blueInk,cube.filter(p=>ends(p)>=2));
  const B=subject('B',L('꽉 찬 정육면체','Solid cube'),color.teal,color.tealInk,cube);
  const both=[A,B], witness=[H,H,2], picked=B.live.findIndex(p=>key(p)===key(witness));
  const ratio=(B.N/A.N).toFixed(2), factor=(B.N**2/A.N**2).toFixed(2);
  if(A.N!==8+12*(R-2) || B.N!==R**3-(R-2)**3 || picked<0 ||
     both.some(s=>s.N!==s.counts.reduce((a,b)=>a+b,0))) throw Error('Check surface enumeration');
  const isPick=(s,p)=>s===B && key(p)===key(witness);
  const paint=(s,p)=>isPick(s,p)?color.orange:s.active.has(key(p))?s.fill:color.inside;
  const cubeAt=(s,x,y,size,cut=false,prefix=s.id)=>{
    const pts=cut?s.occupied:s.live;
    return voxels(prefix,pts,{x,y,size,gap:size*.048,color:(_,p)=>paint(s,p),
      style:(_,p)=>cut&&p[2]>witness[2]?{opacity:0,span:.38}:{}
    });
  };
  const heroX=s=>s===A?435:1165;
  const twoLabels=(s,y,detail)=>[
    mid(s.id+'-hero-name',heroX(s),y,L(s.id+'    '+s.name.ko,s.id+'    '+s.name.en),34,
      {weight:700,fill:s.dark,maxWidth:625}),
    detail&&mid(s.id+'-detail',heroX(s),y+53,detail,26,{fill:color.muted,maxWidth:660})
  ];
  const chapter1=L('3D 생성   /   희소 토큰과 셀프 어텐션','3D GENERATION   /   SPARSE TOKENS AND SELF-ATTENTION');
  const chapter2=L('표면 복셀','SURFACE VOXELS');
  const chapter3=L('희소 토큰','SPARSE TOKENS');
  const chapter4=L('전역 셀프 어텐션','GLOBAL SELF-ATTENTION');
  const chapter5=L('연산량 비교','COMPUTE COMPARISON');
  const gridLabel='6 × 6 × 6';
  const introTitle=L('해상도는 같은데, 왜 연산량은 다를까?','Same resolution. Why does the work change?');
  const intro=[
    top(chapter1,introTitle,null,gridLabel),
    rule('split',800,254,800,751),
    both.map(s=>[cubeAt(s,heroX(s),460,41),twoLabels(s,758)]),
    mid('intro-caption',800,839,L('같은 격자에 놓인 두 형상의 가운데 단면을 보면 어느 쪽에 표면 칸이 더 많을까요?',
      'Both shapes span the same grid. Which one has more surface cells in a middle slice?'),28,{fill:color.muted,maxWidth:1450})
  ];

  // Expose a middle slice in place before spreading the six slices out.
  const cutTitle=L('어떤 칸이 표면에 놓일까?','Which cells lie on the surface?');
  const rowY=s=>s===A?353:615;
  const cut=[
    top(chapter2,cutTitle,L('물체가 차지한 칸 중 한 면이라도 빈 공간과 맞닿은 칸을 활성화합니다.',
      'An occupied cell is active if at least one face touches empty space.'),gridLabel),
    rule('slice-divider',80,493,1520,493),
    both.map(s=>{
      const y=rowY(s), n=s.counts[H-witness[2]];
      return [
        cubeAt(s,376,y-30,20.8,true),
        mono(s.id+'-badge',82,y-15,s.id,53,{weight:700,fill:s.dark}),
        t(s.id+'-name',83,y+37,s.name,24,{fill:s.dark,weight:650,maxWidth:158}),
        rule('cut-arrow-'+s.id,510,y,607,y,color.muted,2,{arrow:true,delay:.72}),
        cube.filter(p=>p[2]===witness[2]).map(p=>{
          const [x,b]=p, empty=!s.interior.has(key(p));
          return rect('cross-'+s.id+key(p),678+x*28,y-83+b*28,26,26,
            {fill:empty?'none':paint(s,p),stroke:empty?color.empty:'none',strokeWidth:1.5,delay:.72});
        }),
        t('cut-count'+s.id,935,y-33,L('활성 칸 '+n+'개',n+' active cells'),39,
          {weight:700,fill:s.dark,maxWidth:550}),
        t('cut-detail'+s.id,936,y+34,s===A?L('네 귀퉁이에만 물체가 있습니다.','Only the four corners are occupied.'):
          L('회색으로 표시한 내부 16칸은 제외합니다.','The 16 gray interior cells are excluded.'),
          27,{fill:color.muted,maxWidth:580})
      ];
    }),
    endNote(L('위쪽 세 층을 걷어 내고 원래 형상의 가운데 단면을 봅니다.',
      'We lift off the top three layers to see a middle slice of the original shape.'))
  ];
  // All layouts retain the very same three face IDs generated by voxels().
  // The top face becomes a square. Left and right faces fold into its edges.
  const tile=(s,p,x,y,w,h,opt={})=>voxelTile(s.id,p,x,y,w,h,{fill:paint(s,p),...opt});
  const layerX=i=>332+207*i;
  const side=25, layerWidth=R*side;
  // The opening pose is still isometric. Keep the painter order used by
  // voxels() until all six layers are flat, including the grey interior.
  const depth=([x,y,z])=>x+y+z;
  const backToFront=[...cube].sort((a,b)=>depth(a)-depth(b));
  const slices = s=>[
    mono(s.id+'-badge',82,rowY(s)-15,s.id,53,{weight:700,fill:s.dark}),
    t(s.id+'-name',83,rowY(s)+37,s.name,24,{fill:s.dark,weight:650,maxWidth:158}),
    backToFront.map(p=>{
      const [x,y,z]=p, l=H-z;
      const X=layerX(l)-layerWidth/2+x*side, Y=rowY(s)-layerWidth/2+y*side;
      if(s.interior.has(key(p))) return tile(s,p,X+1,Y+1,side-2,side-2,{delay:.085+.082*(H-l),span:.42});
      return rect('inactive-'+s.id+key(p),X+1,Y+1,side-2,side-2,
        {fill:'none',stroke:color.empty,strokeWidth:1.5});
    }),
    s.counts.map((count,i)=>mid('count-'+s.id+i,layerX(i),rowY(s)+105,String(count),28,
      {font:'mono',weight:700,fill:s.dark,delay:.7}))
  ];
  const sliceTitle=L('여섯 층을 펼치면 활성 칸이 보인다','Six slices reveal the active cells');
  const layers=[
    top(chapter2,sliceTitle,L('왼쪽부터 위층에서 아래층 순서입니다. 각 단면 아래에 활성 칸 수를 표시했습니다.',
      'Read from the top layer to the bottom. The number below each slice counts active cells.'),gridLabel),
    rule('slice-divider',80,493,1520,493),both.map(slices),
    rule('footer-rule',80,786,1520,786),
    [[80,color.blue,L('A 표면','A surface')],[350,color.teal,L('B 표면','B surface')],
     [630,color.orange,L('추적할 칸','Tracked cell')],[955,color.inside,L('물체 내부','Solid interior')],
     [1276,'none',L('빈 공간','Empty space')]].map(([x,c,word],i)=>[
       rect('legend-dot'+i,x,824,24,24,{fill:c,stroke:c==='none'?color.rule:'none',strokeWidth:2}),
       t('legend-name'+i,x+38,835,word,24,{fill:color.muted,maxWidth:210})])
  ];

  // Layers concatenate from top to bottom. Inside each layer we traverse
  // top-to-bottom, left-to-right, in the direction seen in the unfolded view.
  // Avoid implicit permutations: regenerate ranks in the displayed order.
  const sorted = s => [...s.live].sort(([x,y,z],[u,v,w])=>w-z || y-v || x-u);
  const rank=sorted(B).findIndex(p=>key(p)===key(witness));
  const qID=(s,i)=>'query-'+s.id+'-'+i;
  const x0=279, stride=7.96, bandY=s=>s===A?350:625;
  // Row-major rank fixes x before y collapses. The six rows cannot
  // exchange identity on the way from each slice to its packed strip.
  const lineOfTokens=(s,separate=false)=>{
    let start=0;
    return [
      mono(s.id+'-badge',82,bandY(s)-5,s.id,53,{weight:700,fill:s.dark}),
      t(s.id+'-name',83,bandY(s)+44,s.name,24,{fill:s.dark,weight:650,maxWidth:165}),
      sorted(s).map((p,i)=>tile(s,p,x0+i*stride,bandY(s)+(separate?(p[1]-2.5)*21-9:-29),
        stride-1.25,separate?18:58,separate?{delay:.035*(H-p[2]),span:.81}:{delay:.04*(H-p[2]),span:.38})),
      s.counts.map((count,i)=>{
        const l=x0+start*stride, r=l+count*stride-1.25;
        start+=count;
        return [
          rule('group'+s.id+i,l+2,bandY(s)+44,r-2,bandY(s)+44,s.dark,2),
          mid('count-'+s.id+i,(l+r)/2,bandY(s)+74,String(count),24,{font:'mono',fill:s.dark,weight:700})
        ];
      }),
      !separate&&math(s.id+'-total',x0,bandY(s)-72,tex`N=\term{length}{${s.N}}`,{size:35,fill:s.dark})
    ];
  };
  const tokensTitle=L('활성 칸 하나가 희소 토큰 하나가 된다','Each active cell becomes one sparse token');
  const tokenHead=top(chapter3,tokensTitle,L('각 층에서 활성 칸을 한 줄씩 읽어 자리를 정하고, 여섯 줄을 하나로 합칩니다.',
    'Assign each active cell a slot in row order, then bring all six rows together.'),'N');
  const ranked=[tokenHead,both.map(s=>lineOfTokens(s,true)),
    endNote(L('색이 있는 칸만 옮깁니다. 주황색 칸은 네 번째 층의 마지막 칸입니다.',
      'Only the colored cells move. The orange cell closes the fourth slice.'))];
  // The orange outline follows the query copy. At the split the original
  // cell and its copy coincide exactly, first in the strip, then above a column.
  const queryOutline=(x,y,w,h,opt={})=>rect('score-witness',x-3,y-3,w+6,h+6,
    {fill:'none',stroke:color.orangeInk,strokeWidth:2,...opt});
  const tokens=[
    tokenHead,both.map(s=>lineOfTokens(s)),
    rect(qID(B,rank),x0+rank*stride,bandY(B)-29,stride-1.25,58,{fill:color.orange,delay:.63,span:.15}),
    queryOutline(x0+rank*stride,bandY(B)-29,stride-1.25,58,{delay:.63,span:.15}),
    rule('matching',x0+A.N*stride,300,x0+A.N*stride,582,color.rule,2,{dash:'6 8'}),
    rule('delta',x0+A.N*stride+15,350,x0+B.N*stride-4,350,color.tealInk,2,{arrow:true}),
    mid('extra',1110,311,L('토큰 '+(B.N-A.N)+'개 추가',''+(B.N-A.N)+' more tokens'),28,
      {fill:B.dark,weight:700}),
    endNote(L('가능한 위치는 둘 다 216개이지만, B의 토큰 수는 A의 약 '+ratio+'배입니다.',
      'Both grids have 216 possible positions. B produces about '+ratio+'× as many tokens as A.'))
  ];

  // One score per ordered query–key pair. Individual rows and grid lines
  // preserve the full N×N count without requiring a DOM node per score.
  const pitch=3.05, base=742, leftB=985, leftA=445-A.N*pitch/2;
  const bottom=s=>base-s.N*pitch;
  function matrix(s,left,full,compare=false,placing=false){
    const X=left,Y=bottom(s),w=s.N*pitch;
    const seq=sorted(s);
    const visible=i=>full||i===rank;
    const queryBox=i=>placing&&i===rank?[X+i*pitch,Y-22,pitch-.27,14]:[X-22,Y+i*pitch,14,pitch-.27];
    const gridPath=range(s.N-1).map(k=>{
      const offset=(k+1)*pitch;
      return 'M'+(X+offset)+' '+Y+'v'+w+' M'+X+' '+(Y+offset)+'h'+w;
    }).join(' ');
    return [
      rect('matrix-bg'+s.id,X,Y,w,w,{fill:s===A?s.fill:'#e1e9e8',stroke:'#c4d3d7',strokeWidth:1}),
      // The keys become voxels again. Keep all score rows together above
      // them so a new depth order cannot pull rows over the area labels.
      seq.map((p,i)=>tile(s,p,X+i*pitch,Y-22,pitch-.27,14)),
      seq.map((p,i)=>{
        const tracked=isPick(s,p), yi=Y+i*pitch;
        const spread=s===B?Math.abs(i-rank)/s.N:0;
        const move=compare||tracked?{}:{delay:.38*spread,span:.36};
        return [
          rect(qID(s,i),...queryBox(i),
             {fill:paint(s,p),opacity:visible(i)?1:0,...move}),
          rect('scores'+s.id+i,X,yi,!placing&&visible(i)?w:0,pitch+.012,
            {fill:tracked?color.orange:s.fill,opacity:visible(i)?1:0,...(compare||tracked?{}:{delay:.10+.42*spread,span:.28})})
        ];
      }),
      path('matrix-lines'+s.id,gridPath,{stroke:color.paper,strokeWidth:.48,fill:'none',opacity:.65}),
      s===B&&queryOutline(...queryBox(rank)),
      !compare&&mid('keys',X+w/2,Y-54,L('키 '+s.N+'개',''+s.N+' keys'),25,{fill:s.dark,weight:700}),
      !compare&&full&&mid('queries',X-55,Y+w/2,L('쿼리 '+s.N+'개',''+s.N+' queries'),25,{angle:-90,fill:s.dark,weight:700})
    ];
  }
  const oneTitle=L('한 토큰은 몇 개의 점수를 만들까?','How many scores does one token produce?');
  const allTitle=L('모든 토큰이 한 번씩 쿼리가 된다','Every token takes a turn as the query');
  // Only the perimeter moves. Leave every score of B in place when
  // comparing matrix sizes, since A and B have different feature vectors.
  const sizeFrame=(x,y,s)=>rect('size-frame',x,y,s.N*pitch,s.N*pitch,
    {fill:'none',stroke:s.dark,strokeWidth:3});
  const attentionHead=full=>top(chapter4,full?allTitle:oneTitle,null,'$QK^\\top$');
  // The query copy and its original key meet on the diagonal. The row
  // grows linearly, so reveal the intersection only once it reaches rank.
  const selfX=leftB+(rank+.5)*pitch, selfY=bottom(B)+(rank+.5)*pitch;
  const attended=full=>[
    attentionHead(full),
    matrix(B,leftB,full),full&&sizeFrame(leftB,bottom(B),B),
    stamp('focus-id',82,292,full?L('B  /  전체 쿼리','B  /  ALL QUERIES'):L('B  /  주황색 토큰','B  /  ORANGE TOKEN'),full?B.dark:color.orangeInk),
    t('focus-text',80,386,full?L('쿼리마다 한 행이 생깁니다.\n행과 열의 수가 모두 N입니다.',
      'Each query adds one row.\nThere are N rows and N columns.'):
      L('주황색 토큰의 쿼리를 자기 자신을\n포함한 모든 토큰의 키와 비교합니다.',
        'The orange token queries every key,\nincluding its own.'),35,{weight:600,lineHeight:53,maxWidth:760}),
    math('score-eqn',79,528,tex`\textcolor{#ab4900}{\term{queries}{${full?B.N:1}}}\times\textcolor{#007967}{\term{keys}{${B.N}}}`,{size:57}),
    math(full?'score-count':'row-count',79,622,tex`= ${fmt(full?B.N**2:B.N).replaceAll(',','{,}')}`,{size:63,fill:full?B.dark:color.orangeInk,morph:false}),
    !full&&[
      rule('row-guide',707,selfY,946,selfY,color.orangeInk,2.7,{arrow:true}),
      rule('key-guide',selfX,bottom(B)-5,selfX,selfY-10,color.orangeInk,2,{dash:'6 6'}),
      rect('self-score',selfX-8,selfY-8,16,16,{fill:'none',stroke:color.orangeInk,strokeWidth:3}),
      mid('self-label',selfX,selfY+44,L('자기 자신과의 점수','Self-score'),23,{fill:color.orangeInk,weight:700})],
    endNote(full?L('한 헤드에서 쿼리와 키의 순서쌍은 $N^2$개입니다. 행렬의 한 칸이 점수 하나에 해당합니다.',
      'One head computes $N^2$ ordered query–key pairs. Each cell represents one score.'):
      L('주황색 한 행에 점수가 152개입니다. 토큰 152개가 모두 쿼리가 되면 점수는 몇 개일까요?',
        'One row holds 152 scores. How many scores will we have when all 152 tokens act as queries?'))
  ];

  const matrixTitle=L('토큰 수가 늘면 행과 열이 함께 늘어난다','More tokens add both rows and columns');
  // The small square moves onto B, so paint it above B from the outset.
  const [smallSquare,...smallGrid]=matrix(A,leftA,true,true);
  const scaleReference=[
    top(chapter5,matrixTitle,L('두 행렬은 같은 축척입니다. 정사각형의 넓이가 한 헤드의 점수 개수를 나타냅니다.',
      'Both matrices use the same scale. Each square’s area gives the score count for one head.'),'$N^2$'),
    rule('matrix-base',97,base+3,1500,base+3),
    matrix(B,leftB,true,true)
  ];
  const compare=[
    scaleReference,smallSquare,group('small-grid',smallGrid),sizeFrame(leftA,bottom(A),A),
    mid('comp-a',445,375,L('A    골조','A    Open frame'),32,{fill:A.dark,weight:650}),
    mid('comp-value-a',445,443,'$N = '+A.N+'$',42,{font:'mono',fill:A.dark,weight:700}),
    mid('ratio-number',777,550,'$\\approx '+factor+'\\times$',48,{weight:750,fill:color.ink}),
    rule('ratio-arrow',630,602,911,602,color.ink,2.5,{arrow:true}),
    mid('comparison-a',445,815,L('A    $56^2 =$ '+fmt(A.N**2)+'개','A    $56^2 =$ '+fmt(A.N**2)+' scores'),28,{weight:600,fill:A.dark}),
    mid('comparison-b',leftB+B.N*pitch/2,815,L('B    $152^2 =$ '+fmt(B.N**2)+'개','B    $152^2 =$ '+fmt(B.N**2)+' scores'),28,{weight:600,fill:B.dark})
  ];
  // Compare areas, not feature values. An A-sized square covers the first
  // 56 rows and columns of B purely to measure the two sequence lengths.
  const extra=B.N-A.N, cross=2*A.N*extra, corner=extra**2, added=B.N**2-A.N**2;
  if(cross+corner!==added||added!==19968)throw Error('Check the score partition');
  const partitionTitle=L('토큰 96개가 늘면 점수는 얼마나 늘어날까?','What do 96 extra tokens cost?');
  const partition=(()=>{
    const x=leftB,y=bottom(B),side=A.N*pitch,w=extra*pitch;
    const block=(id,X,Y,W,H,fill,expr)=>{
      const options={size:35,align:'middle',fill:'#ffffff',maxWidth:W-18};
      return [rect('area-'+id,X,Y,W,H,{fill,stroke:'$bg',strokeWidth:3}),
        math('area-label-'+id,X+W/2,Y+H/2,expr,options)];
    };
    return [
      top(chapter5,partitionTitle,L('점수 개수를 넓이로 비교합니다. B의 왼쪽 위에 A와 같은 크기의 정사각형을 놓습니다.',
        'Compare the areas. A square the size of A fits in the top left of B.'),'$N^2$'),
      matrix(B,leftB,true,true),
      // The square travels from the actual A matrix. Move the outlines first.
      rect('matrix-bgA',x,y,side,side,{fill:color.blue,stroke:'$bg',strokeWidth:3}),
      math('area-label-A',x+side/2,y+side/2,tex`${A.N}^2`,{size:37,align:'middle',fill:'#ffffff'}),
      block('right',x+side,y,w,side,'#376d75',tex`${A.N}\times ${extra}`),
      block('below',x,y+side,side,w,'#376d75',tex`${extra}\times ${A.N}`),
      block('corner',x+side,y+side,w,w,'#97501d',tex`${extra}^2`),
      stamp('bands-title',82,323,L('추가한 행과 열','TWO NEW STRIPS'),B.dark),
      math('bands-eqn',78,397,tex`2\cdot ${A.N}\cdot ${extra}=${fmt(cross).replace(',','{,}')}`,{size:48,fill:B.dark}),
      stamp('corner-title',82,505,L('두 띠 사이의 정사각형','THE REMAINING CORNER'),color.orangeInk),
      math('corner-eqn',78,575,tex`${extra}^2=${fmt(corner).replace(',','{,}')}`,{size:48,fill:color.orangeInk}),
      rule('sum-rule',81,649,721,649),
      math('score-delta',78,715,tex`\Delta S=${fmt(added).replace(',','{,}')}`,{size:49}),
      endNote(L('추가된 토큰은 서로 점수를 계산하고, 원래 있던 토큰과도 두 방향으로 점수를 계산합니다.',
        'The new tokens attend to one another and interact with the first 56 tokens in both directions.'))
    ];
  })();
  // Restore the complete score matrix before changing the unit. Each
  // product has the same MAC count, though only QK^T produces scores.
  const grouped=n=>fmt(n).replaceAll(',','{,}');
  const perProduct=B.N*B.N*d;
  const countProducts=[
    top(chapter5,L('점수 개수에서 연산량을 어떻게 구할까?','How do scores translate into work?'),
      L('B의 헤드 하나를 봅니다. 내적 한 번에 곱셈·누산(MAC)이 $d = 64$번 필요합니다.',
        'Take one head of B. A dot product of length $d = 64$ takes 64 multiply-accumulates (MACs).'),'$2N^2d$'),
    matrix(B,leftB,true,true),sizeFrame(leftB,bottom(B),B),
    stamp('dot-name',82,309,L('점수 행렬  /  B','SCORE MATRIX  /  B'),B.dark),
    math('matrix-count',80,377,tex`${B.N}^2=${grouped(B.N**2)}`,{size:47,fill:B.dark}),
    math('one-product',80,473,tex`QK^\top:\quad ${grouped(B.N**2)}\times${d}=${grouped(perProduct)}`,{size:41,maxWidth:819}),
    math('value-product',80,558,tex`PV:\quad ${B.N}\times${d}\times${B.N}=${grouped(perProduct)}`,{size:41,maxWidth:819}),
    rule('sum-rule',81,626,879,626),
    math('combined-products',80,700,tex`2\times${grouped(perProduct)}=${grouped(2*perProduct)}\ \mathrm{MACs}`,{size:44,fill:B.dark,maxWidth:820}),
    endNote(L('$PV$는 출력이 $N\\times d$개이고, 출력 하나에 MAC이 $N$번 필요합니다.',
      '$PV$ produces $N\\times d$ outputs. Each one combines $N$ values.'))
  ];
  const summaryTitle=L('토큰은 약 '+ratio+'배, 두 행렬곱의 연산량은 약 '+factor+'배',
    'About '+ratio+'× the tokens, '+factor+'× the work in $QK^\\top$ and PV');
  const summary=[
    top(chapter5,summaryTitle,L('$QK^\\top$와 PV는 각각 $N^2d$회의 곱셈·누산(MAC)이 필요합니다. P는 어텐션 가중치이며, 헤드 하나의 차원은 $d = 64$입니다.',
      '$QK^\\top$ and $PV$ each cost $N^2d$ multiply-accumulates (MACs) per head. $P$ holds the attention weights. Here $d = 64$.'),'$2N^2d$'),
    [ [83,L('형상','Shape')],[724,L('토큰  N','Tokens  N')],[1066,L('점수  $N^2$','Scores  $N^2$')],[1500,L('두 행렬곱  /  MAC','Both products  /  MACs')] ].map(([x,v],i)=>
      t('col'+i,x,315,v,24,{align:i?'end':'start',weight:650,fill:color.muted,maxWidth:i===3?395:315})),
    rule('table-top',80,352,1520,352,color.ink,2),
    both.map((s,i)=>{
      const y=443+i*178;
      return [
        group('restore-'+s.id,cubeAt(s,164,y,12)),
        t('result-name'+s.id,275,y,L(s.id+'   '+s.name.ko,s.id+'   '+s.name.en),31,{fill:s.dark,weight:700,maxWidth:304}),
        [s.N,s.N**2,2*s.N**2*d].map((value,j)=>mono('result-'+s.id+j,[724,1066,1500][j],y,fmt(value),45,
          {align:'end',weight:700,fill:s.dark,maxWidth:[175,255,387][j]})),
        rule('table-rule'+i,80,y+89,1520,y+89)
      ];
    }),
    t('scope',80,767,L('전역 어텐션의 두 행렬곱만 센 값입니다. 윈도우 어텐션은 비교 범위가 좁아지며, 실제 실행 시간은 구현에 따라 달라집니다.',
      'These counts cover two global attention products. Windowed attention limits the pairs. Runtime depends on the implementation.'),
      25,{weight:550,maxWidth:1440}),
    t('sources',80,841,L('참고 문헌     Xiang 외, 2024, §3.1  ·  arXiv:2412.01506       /       Vaswani 외, 2017, §3.2  ·  arXiv:1706.03762',
      'Sources     Xiang et al., 2024, §3.1  ·  arXiv:2412.01506       /       Vaswani et al., 2017, §3.2  ·  arXiv:1706.03762'),
      20,{fill:color.muted,maxWidth:1440})
  ];
  const step=(title,nodes,duration=1100,timeline,expect)=>({title,nodes,duration,timeline,expect});
  // Each cross section travels as a unit. A point that splits into a
  // query and a key keeps its original color as the two copies separate.
  const unfold={cues:{open:210,count:1420},tracks:[
    {target:'headline',to:540,label:'Layers'},
    ...both.flatMap(s=>[
      {target:range(R).map(i=>'count-'+s.id+i),from:'count',to:'count+320',stagger:86,label:'Count '+s.id},
      {target:s.id+'-name',to:620,label:'Shape'}
    ])
  ]};
  const pack={cues:{count:1390,compare:1830},tracks:[
    ...both.flatMap(s=>range(R).map(i=>({target:['count-'+s.id+i,'group'+s.id+i],
      from:330+115*i,to:1070+115*i,label:s.id+' layer '+(i+1)}))),
    {target:['A-total','B-total'],from:'count',to:'compare',label:'Sequence lengths'},
    {target:['matching','delta','extra'],from:'compare',to:2230,stagger:100,label:'Difference'},
    {target:'takeaway',from:'compare',to:'end',label:'Token ratio'}
  ]};
  const placeKeys=[attentionHead(false),matrix(B,leftB,false,false,true)];
  const row={cues:{split:90,query:760,dot:1410,read:1870},tracks:[
    {target:[qID(B,rank),'score-witness'],from:'split',to:'query',label:'Copy the orange key into its query row'},
    {target:['focus-id','focus-text'],to:'query',label:'One query'},
    {target:'row-guide',from:'query-180',to:'query+50',label:'Tracked token'},
    {target:'scoresB'+rank,from:'query',to:'dot',label:'All keys',ease:'linear'},
    {target:'key-guide',from:'query',to:'query+395',label:'Locate the original key'},
    {target:['self-score','self-label'],from:760+Math.ceil(650*(rank+1)/B.N),to:1430,stagger:90,label:'The query meets its own key'},
    {target:'score-eqn',from:'dot',to:'dot+300',label:'Dimensions'},
    {target:'row-count',from:'dot+300',to:'read+120',label:'Scores'},
    {target:'takeaway',from:'read',label:'One row'}
  ]};
  const expand={cues:{rows:230,filled:1450,answer:1900},tracks:[
    {target:['key-guide','self-score','self-label'],to:260,label:'Clear the diagonal construction'},
    {target:'headline',to:900,label:'Every query'},
    {target:range(B.N).filter(i=>i!==rank).map(i=>qID(B,i)),from:'rows',to:790,label:'Query column'},
    ...[0,1,2,3].map(k=>({
      target:range(B.N).filter(i=>i!==rank&&Math.floor(4*Math.abs(i-rank)/Math.max(rank+1,B.N-rank))===k)
        .map(i=>'scoresB'+i),
      from:380+160*k,to:910+160*k,label:'Dot products',ease:'linear'
    })),
    {target:'row-count',to:'rows',label:'Release row result'},
    {target:'score-eqn',from:'rows',to:1150,label:'Dimensions'},
    {target:'size-frame',from:'filled',to:'answer',label:'Outline the score matrix'},
    {target:'score-count',from:'filled',to:'answer',label:'Score count'},
    {target:'takeaway',from:'answer-150',label:'Quadratic cost'}
  ]};
  const compareAreas={
    ...step(matrixTitle,compare,2450,{tracks:[
      {target:['matrix-bgA','$small-grid','comp-a','comp-value-a'],to:435,label:'Fill the smaller matrix'},
      {target:['comparison-a','comparison-b'],from:390,to:720,label:'Count the scores'},
      {target:['ratio-arrow','ratio-number'],from:735,to:1110,stagger:90,label:'Compare the two counts'}
    ]},[
      {target:'size-frame',at:.5,equals:[445,base-A.N*pitch/2]},
      {target:'ratio-number',at:.75,visible:false},{target:'ratio-number',after:'comparison-a'}
    ]),
    beats:[{at:.16,nodes:[scaleReference,sizeFrame(leftB,bottom(B),B)]},
      {at:.5,nodes:[scaleReference,sizeFrame(leftA,bottom(A),A)]}]
  };
  const area={cues:{fit:800,bands:1060,corner:1920,sum:2720},tracks:[
    {target:['ratio-arrow','ratio-number','comparison-a','comparison-b','comp-a','comp-value-a'],to:240,label:'Clear comparison'},
    {target:'$small-grid',to:230,label:'Keep the area of A'},
    {target:'size-frame',to:230,label:'Release the outline'},
    {target:'matrix-bgA',from:230,to:'fit',label:'Fit the old square'},
    {target:['headline','subhead'],to:1040,label:'Compare areas'},
    {target:'area-label-A',from:700,to:980,label:'Old count'},
    {target:['area-right','area-below'],from:'fit',to:1260,stagger:220,label:'Strips'},
    {target:['area-label-right','area-label-below','bands-title','bands-eqn'],from:'bands',to:1510,stagger:115,label:'Cross terms'},
    {target:['area-corner','area-label-corner','corner-title','corner-eqn'],from:'corner',to:2270,stagger:115,label:'New pairs'},
    {target:['sum-rule','score-delta','takeaway'],from:'sum',to:3070,stagger:260,label:'Extra scores'}
  ]};
  const table={tracks:[
    {target:'headline',from:1530,to:2130,label:'Conclusion'},
    {target:['matrix-count','dot-name','one-product','value-product','combined-products','sum-rule'],to:330,label:'Clear the arithmetic'},
    {target:'$restore-B',from:240,to:1250,label:'Return keys to the cube'},
    {target:['result-A0','result-B0'],from:640,to:1050,label:'Tokens'},
    {target:['result-A1','result-B1'],from:900,to:1360,label:'Square'},
    {target:['result-A2','result-B2'],from:1160,to:1650,label:'Multiply by 2d'},
    {target:'scope',from:1580,to:2140,label:'Scope'}
  ]};
  const section=(id,title,...steps)=>({id,title,bare:true,steps});
  return {
    inlineMath:true,title:L('같은 해상도, 다른 연산량 — 3D 희소 토큰과 셀프 어텐션','Same resolution, different work — 3D sparse tokens and self-attention'),
    appearance,lang:'en',languages:['en','ko'],theme,
    scenes:[
      section('same-grid',introTitle,step(introTitle,intro)),
      section('surface',L('표면 복셀 세기','Counting surface voxels'),step(cutTitle,cut,2010,{tracks:[
        {target:['cut-arrow-A','cut-arrow-B',...cube.filter(p=>p[2]===witness[2]).flatMap(p=>both.map(s=>'cross-'+s.id+key(p)))],
          from:680,to:1150,label:'Expose the middle slice'},
        {target:['cut-countA','cut-detailA'],from:1150,to:1510,label:'Count the four corners'},
        {target:['cut-countB','cut-detailB'],from:1480,to:1860,label:'Exclude the gray interior'}]},
        [{target:'cut-countA',equals:4,after:'cut-arrow-A'},{target:'cut-countB',equals:20,after:'cut-countA'}]),step(sliceTitle,layers,2300,unfold)),
      section('sparse-sequence',tokensTitle,{
        ...step(tokensTitle,tokens,3600,pack,[{target:'A-total',contains:'{56}'},{target:'B-total',contains:'{152}'},
          {target:'extra',equals:96},{target:'takeaway',after:'A-total'}]),
        beats:[{at:1-2490/3600,nodes:ranked}]
      }),
      section('query-key',L('쿼리와 키의 모든 조합','All query–key pairs'),{
        ...step(oneTitle,attended(false),3300,row,[
          {target:'score-witness',at:[.14,1/3,.45,.56,1],distanceTo:qID(B,rank),equals:0},
          {target:qID(B,rank),at:1/3,equals:[leftB+rank*pitch+(pitch-.27)/2,bottom(B)-15]},
          {target:'scoresB'+rank,anchor:'right',at:[.25,.5,.75].map(t=>(1100+760+650*t)/3300),
            equals:t=>[leftB+B.N*pitch*(3300*t-1860)/650,bottom(B)+(rank+.5)*pitch]},
          {target:'self-score',at:.67,visible:false},{target:'self-score',equals:[leftB+95.5*pitch,bottom(B)+95.5*pitch]},
          {target:'self-label',after:'key-guide'},{target:'score-eqn',at:.75,visible:false},{target:'row-count',equals:'= 152',after:'score-eqn'}]),
        beats:[{at:1/3,nodes:placeKeys}]
      },
        step(allTitle,attended(true),2270,expand,
          [{target:'score-eqn',contains:'{queries}{152}'},{target:'score-count',at:.5,visible:false},{target:'score-count',contains:'23{,}104'}])),
      section('comparison',L('형상별 연산량 비교','Comparing the work'),compareAreas,
        step(partitionTitle,partition,3660,area,[{target:'bands-eqn',contains:'=10{,}752'},
          {target:'corner-eqn',contains:'=9{,}216',after:'bands-eqn'},
          {target:'score-delta',contains:'=19{,}968',after:'corner-eqn'},{target:'takeaway',after:'score-delta'}]),
        {...step(summaryTitle,summary,4900,table,[
          {target:'matrix-count',at:.2,contains:'23{,}104'},{target:'one-product',at:.3,contains:'1{,}478{,}656'},
          {target:'value-product',at:.30,visible:false},{target:'value-product',at:.42,contains:'1{,}478{,}656'},
          {target:'combined-products',at:.42,visible:false},{target:'combined-products',at:.54,contains:'2{,}957{,}312'},
          {target:'result-A2',equals:'401,408'},{target:'result-B2',equals:'2,957,312',after:'result-B1'},
          {target:'headline',after:'result-B2'}]),
          beats:[{at:2710/4900,nodes:countProducts,timeline:{tracks:[
            {target:['matrix-bgA','area-right','area-below','area-corner','area-label-A','area-label-right','area-label-below',
              'area-label-corner','bands-title','bands-eqn','corner-title','corner-eqn','score-delta'],to:420,label:'Restore the full matrix'},
            {target:['headline','subhead','folio-right'],to:690},
            {target:['dot-name','matrix-count','size-frame'],from:415,to:870,label:'Count all scores in B'},
            {target:'one-product',from:910,to:1370,label:'One length-64 dot product per score'},
            {target:['value-product','takeaway'],from:1430,to:1930,label:'N contributions per output'},
            {target:'combined-products',from:2040,to:2510,label:'Add the two product counts'}]}}]})
    ]
  };
}
