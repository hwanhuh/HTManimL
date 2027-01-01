// Original pedagogical pitch collections and untimed harmony examples.
// References (concepts only): https://viva.pressbooks.pub/openmusictheory/chapter/chord-scale-theory/
// https://viva.pressbooks.pub/openmusictheory/chapter/substitutions/
// https://viva.pressbooks.pub/openmusictheory/chapter/modal-schemas/
// Build from the project root. The same module supplies both the score
// used for drawing and the optional offline listening controls.
// node skills/htmaniml/scripts/deck.mjs build examples/jazz-modes.mjs jazz.html --extension examples/jazz-modes/listen.mjs
import {getPlan} from './jazz-modes/listen.mjs';
const tr=(en,ko)=>({en,ko});
export default ({circle,rect,line,polyline,text})=>{
 const teal='#137f76', orange='#bb631b', blue='#335eb6', purple='#8354ba';
 const modes=[
   ['Lydian',[0,2,4,6,7,9,11],'♯4','D7'],
   ['Ionian',[0,2,4,5,7,9,11],'—','Cmaj7'],
   ['Mixolydian',[0,2,4,5,7,9,10],'♭7','B♭maj7'],
   ['Dorian',[0,2,3,5,7,9,10],'♮6','F7'],
   ['Aeolian',[0,2,3,5,7,8,10],'♭6','Fm7'],
   ['Phrygian',[0,1,3,5,7,8,10],'♭2','D♭maj7'],
   ['Locrian',[0,1,3,5,6,8,10],'♭5','Cm7♭5']
 ];
 const major=modes[1][1], dor=modes[3][1], aeo=modes[4][1];
 const names=['C','D♭','D','E♭','E','F','F♯','G','A♭','A','B♭','B','C'];
 const degLabels=(a)=>a.map((p,i)=> (p===major[i]?'':p<major[i]?'♭':'♯')+(i+1));
 const pct=(p)=>names[(p%12+12)%12];
 const center=(id,x,y,label,style={})=>text(id,x,y,label,{align:'middle',size:29,weight:600,...style});
 const mark=(id,x,y,label,opt={})=>{
  const {color='$ink',fill='$surface',r=34,stroke='$line',opacity=1,size=29}=opt;
  return [circle(id,x,y,r,{fill,stroke,strokeWidth:2.5,opacity}),center(id+'-n',x,y,label,{size,fill:color,opacity})];
 };
 const hint=(id,x,y,label,col='$muted',size=24)=>text(id,x,y,label,{size,fill:col,weight:500});
 // The physical reference never changes: C2–C5, 22 white and 15 black keys.
 const pianoStart=36, whiteX=150, whiteWidth=59.1, pianoY=630;
 const blackSet=new Set([1,3,6,8,10]);
 const isBlack=m=>blackSet.has(m%12);
 const midi=Array.from({length:37},(_,i)=>pianoStart+i);
 const keyGeom=m=>{
   const count=midi.filter(n=>n<m&&!isBlack(n)).length;
   const black=isBlack(m);
   return {x:whiteX+whiteWidth*count-(black?whiteWidth*.31:0),w:black?whiteWidth*.62:whiteWidth-1.5,h:black?91:145,black};
 };
 const keyX=m=>{const g=keyGeom(m);return g.x+g.w/2};
 const noteLabel=m=>pct(m%12)+(Math.floor(m/12)-1);
 const piano=(pitchSet,root=null,focus=[])=>{
   const active=new Set(pitchSet),hot=new Set(focus);
   const keys=(black)=>midi.filter(m=>isBlack(m)===black).flatMap(m=>{
     const g=keyGeom(m),on=active.has(m),accent=hot.has(m);
     const fill=black?(accent?'#9a5929':on?'#377f75':'#20272f'):(accent?'#efcda8':on?'#b8dfd7':'#f6f5ee');
     return [
       rect('piano-key-'+m,g.x,pianoY,g.w,g.h,{rx:3,fill,stroke:black?'#121820':'#74818b',strokeWidth:1.3}),
       center('piano-note-'+m,keyX(m),pianoY+g.h-20,m%12===0?noteLabel(m):pct(m%12),
          {size:black?16:18,weight:on?700:500,fill:black?'#f9f8f3':'#263642',opacity:on||m%12===0?1:0})
     ];
   });
   return [
     rect('piano-case',whiteX-5,pianoY-4,22*whiteWidth+8,153,{rx:7,fill:'#293039',stroke:'#293039',strokeWidth:1}),
     ...keys(false),...keys(true),
     hint('piano-legend',whiteX,607,'PIANO  ·  C2–C5', '$muted',20),
     text('piano-explain',1450,607,tr('Tinted keys in the example · Bright keys playing','연한색 · 예제의 음     눌린 건반 · 지금 들리는 음'),{size:20,fill:'$muted',align:'end'}),
     ...(root!==null?[center('piano-tonic',keyX(root),608,tr('● Tonic '+noteLabel(root),'● 토닉 '+noteLabel(root)),{size:20,fill:teal,weight:750})]:[])
   ];
 };
 // The mode uses the physical keyboard instead of an equally spaced pitch-class rail.
 const scale=mode=>[
    center('mode-label',800,301,mode,{size:50,weight:750,fill:teal})
 ];
 const detail=(id,top,bottom,accent=teal)=>[
   center(id+'-top',800,410,top,{size:40,fill:accent,weight:750}),
   center(id+'-bottom',800,474,bottom,{size:25,fill:'$muted',weight:450})
 ];
 const base=scale('C Ionian');
 const rel=scale('D Dorian');
 const parallel=scale('C Dorian');
 const matrix=(focus='Dorian')=>{
   const x=i=>578+i*125, ys=i=>315+i*63;
   return [
    hint('matrix-note',85,268,tr('Every row starts on C','모든 행의 토닉은 C'),teal,25),
    ...Array.from({length:7},(_,i)=>center('matrix-head-'+i,x(i),265,String(i+1),{size:21,fill:'$muted'})),
    center('matrix-char',1460,265,tr('Color','색채음'), {fill:'$muted',size:19}),
    ...modes.flatMap(([m,arr,char],r)=>{
      const y=ys(r), on=m===focus;
      return [
       rect('row-'+r,78,y-28,1442,56,{rx:12,fill:on?'$surface':'none',stroke:on?teal:'none',strokeWidth:2}),
       hint('mn-'+r,99,y,m,on?teal:'$ink',29),
       ...arr.flatMap((p,i)=>{
        const id=m==='Dorian'?'note-'+i:'matrix-'+r+'-'+i;
        const changed=p!==major[i];
        return mark(id,x(i),y,p===6&&i===4?'G♭':pct(p),{r:23,size:21,stroke:changed?orange:'$line',color:changed?orange:'$ink',fill:'$bg',opacity:on?1:.82})
       }),
       center('character-'+r,1460,y,char,{size:25,fill:on?teal:'$muted'})
      ]
    })
   ];
 };
 const stack=(arr,mode,phase,highlight=-1)=>{
   const chosen=[0,2,4,6], xs=[245,615,985,1355], y=385; const dx=i=>240+185*i;
   const qualities=arr[2]===4?'Cmaj7':'Cm7';
   const toneRole=chosen.map(i=>degLabels(arr)[i]);
   return [
    center('stack-mode',800,260,mode,{size:40,fill:teal,weight:750}),
    ...arr.flatMap((p,i)=>{
     const k=chosen.indexOf(i),atBottom=k>=0&&phase>=1;
     return mark('matrix-1-'+i,atBottom?xs[k]:dx(i),atBottom?590:y,pct(p),{r:atBottom?46:35,size:atBottom?34:28,fill:k>=0?teal:'$surface',stroke:i===highlight?orange:'$line',color:k>=0?'$bg':i===highlight?orange:'$ink'});
    }),
    ...arr.map((p,i)=>{
      const k=chosen.indexOf(i);
      return center('degree-'+i,k>=0&&phase>=1?xs[k]:dx(i),k>=0&&phase>=1?516:y-54,k>=0?(phase>=1?toneRole[k]:degLabels(arr)[i]):phase>=2?({1:'9',3:'11',5:arr[i]===8?'♭13':'13'}[i]):degLabels(arr)[i],{size:21,fill:i===highlight?orange:'$muted'})
    }),
    ...(phase>=1?[rect('stack-box',148,525,1304,188,{rx:20,fill:'none',stroke:teal,strokeWidth:2.5}),
      center('chord-name',800,746,qualities,{size:39,fill:teal,weight:750})]:[]),
    ...(phase>=2?[center('ext-label',800,460,tr('The other notes can become 9ths, 11ths and 13ths','나머지 스케일 음 → 9 · 11 · 13 계열의 컬러 후보'),{size:22,fill:'$muted'})]:[])
   ];
 };
 // Diatonic seventh chords computed by stacking alternate degrees.
 const chordFrom=(arr,root)=>[0,2,4,6].map(i=>arr[(root+i)%7]);
 const chordText=notes=>notes.map(pct).join(' · ');
 const chordPanel=(id,x,y,chord,role,pitches,active,col=teal)=>[
    rect(id+'-box',x-166,y-55,332,138,{rx:18,fill:active?'$surface':'none',stroke:active?col:'$line',strokeWidth:active?3:2}),
    center(id+'-symbol',x,y-23,chord,{size:43,weight:750,fill:active?col:'$ink'}),
    center(id+'-notes',x,y+43,chordText(pitches),{size:23,fill:'$muted'}),
    center(id+'-role',x,y+112,role,{size:24,fill:col})
 ];
 const fourth=(arr,label)=>[
   ...scale(label),
   ...chordPanel('tonic-chord',485,620,'Cm7','i7',chordFrom(arr,0),true),
   ...chordPanel('fourth-chord',1115,620,arr===aeo?'Fm7':'F7',arr===aeo?'iv7':'IV7',chordFrom(arr,3),true,orange),
   line('fo-arrow',665,620,935,620,{stroke:'$muted',strokeWidth:3}),
   polyline('fo-head',[[915,608],[935,620],[915,632]],{stroke:'$muted',strokeWidth:3,fill:'none'})
 ];
 const functional=(focus=0,scales=false)=>{
    const xs=[340,800,1260], ch=['Dm7','G7','Cmaj7'], roles=['ii7 · Predominant','V7 · Dominant','Imaj7 · Tonic'];
    return [
     ...scale(tr('One collection of notes · C major','C major · 단 하나의 음 집합')),
     ...ch.map((k,i)=>chordPanel('prog-'+i,xs[i],554,k,roles[i],chordFrom(major,[1,4,0][i]),i<=focus)).flat(),
     ...[0,1].flatMap(i=>[
       polyline('prog-arrow-'+i,[[xs[i]+170,552],[xs[i+1]-170,552]],{stroke:i<focus?teal:'$line',strokeWidth:4,draw:i<focus?1:0}),
       polyline('prog-head-'+i,[[xs[i+1]-190,540],[xs[i+1]-170,552],[xs[i+1]-190,564]],{fill:'none',stroke:i<focus?teal:'$line',strokeWidth:4,opacity:i<focus?1:0})
     ]),
     ...(scales?['D Dorian','G Mixolydian','C Ionian'].map((s,i)=>center('cs-'+i,xs[i],720,s,{size:25,fill:blue,weight:650})):[])
    ];
 };
 const vamp=(focus)=>{
   return [
    ...scale(tr('C Dorian · C stays home','C Dorian · C가 계속 중심')),
    ...chordPanel('vamp-0',485,590,'Cm7',tr('i7 · Home','i7 · 중심'),chordFrom(dor,0),true),
    ...chordPanel('vamp-1',1115,590,'F7',tr('IV7 · Dorian color','IV7 · 도리안 색채'),chordFrom(dor,3),focus>0,orange),
    polyline('vamp-out',[[660,560],[940,560]],{stroke:teal,strokeWidth:4,draw:focus?1:0}),
    polyline('vamp-out-h',[[920,548],[940,560],[920,572]],{stroke:teal,strokeWidth:4,fill:'none',opacity:focus?1:0}),
    polyline('vamp-back',[[1284,590],[1370,590],[1370,745],[230,745],[230,590],[316,590]],{stroke:orange,strokeWidth:4,fill:'none',draw:focus>1?1:0}),
    polyline('vamp-back-h',[[296,578],[316,590],[296,602]],{stroke:orange,strokeWidth:4,fill:'none',opacity:focus>1?1:0}),
    center('vamp-pedal',800,656,tr('The C pedal keeps pulling us home','C 베이스를 유지하면 중심이 더욱 분명해진다'),{size:23,fill:'$muted',opacity:focus>1?1:0})
   ];
 };
 const xp=[340,800,1260], py=p=>684-34*(p-59);
 const chromatic=['B','C','D♭','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
 const voice=(stage)=>{
    // Four-part voicings: bass (separate), three upper voices. Fifth of V omitted.
    const m=stage>=1, alt=stage>=2;
    const chords=[m?'Dm7♭5':'Dm7',alt?'G7(♭9)':'G7','Cmaj7'];
    const voices=[[60,59,59],[65,65,64],[m?68:69,alt?68:67,67]];
    const cols=[blue,teal,orange];
    return [
     ...chords.flatMap((ch,i)=>[
        center('prog-'+i+'-symbol',xp[i],264,ch,{size:43,weight:750,fill:i===0&&m||i===1&&alt?orange:'$ink'}),
        center('vl-bass-'+i,xp[i],733,'Bass: '+['D3','G2','C3'][i],{size:25,fill:'$muted'})
     ]),
     ...Array.from({length:12},(_,i)=>{
       const n=i+59,y=py(n);
       return [line('grid-'+n,170,y,1430,y,{stroke:'$line',strokeWidth:1,opacity:.5}),hint('axis-'+n,99,y,i===0?'B3':i===1?'C4':chromatic[i],'$muted',20)]
     }).flat(),
     ...voices.flatMap((v,k)=>[
       ...[0,1].map(i=>polyline('voice-'+k+'-'+i,[[xp[i],py(v[i])],[xp[i+1],py(v[i+1])]],{stroke:cols[k],strokeWidth:k===2?6:4,fill:'none',draw:stage>=0?1:0})),
       ...v.flatMap((p,i)=>mark('v-'+k+'-'+i,xp[i],py(p),chromatic[p-59],{r:25,size:21,fill:'$bg',stroke:cols[k],color:cols[k]}))
     ]),
     ...(stage>=1?[hint('borrow-note',368,py(68)-30,'♭6 · C minor',orange,22)]:[]),
     ...(stage>=2?[hint('b9-note',836,py(68)-30,'♭9 of G',orange,22),
       hint('resolve-note',1278,py(67)+43,tr('Half step','반음 해결'),orange,22)]:[])
    ];
 };
 const paletteRows=[
  ['C Lydian','D7','D · F♯ · A · C','II7','F♯',tr('D7 → G can be V/V → V','D7 → G라면 V/V로도 해석')],
  ['C Mixolydian','B♭maj7','B♭ · D · F · A','♭VIImaj7','B♭','B♭maj7 → Cmaj7'],
  ['C Aeolian','A♭maj7','A♭ · C · E♭ · G','♭VImaj7','A♭','A♭maj7 → Cmaj7'],
  ['C Phrygian','D♭maj7','D♭ · F · A♭ · C','♭IImaj7','D♭','D♭maj7 → Cmaj7']
 ];
 const palette=(focus)=>[
   ...[tr('Parallel mode','평행 모드'),tr('Borrowed chord','빌린 코드'),tr('Color','색채음'),tr('One possible move','가능한 연결 (예시)')].map((t,i)=>hint('pal-head-'+i,[110,464,890,1080][i],270,t,'$muted',22)),
   ...paletteRows.flatMap(([mode,ch,pitches,role,n,prog],i)=>{
      const y=340+113*i, on=i===focus;
      return [
        rect('pal-box-'+i,85,y-46,1430,96,{rx:12,fill:on?'$surface':'none',stroke:on?teal:'$line',strokeWidth:on?3:1.5}),
        hint('pal-mode-'+i,108,y,mode,on?teal:'$ink',26),
        hint('pal-ch-'+i,464,y-22,ch,on?teal:'$ink',31),hint('pal-pitches-'+i,464,y+25,pitches,'$muted',21),
        center('pal-note-'+i,940,y,n,{size:33,fill:orange,weight:750}),
        hint('pal-prog-'+i,1080,y,prog,on?teal:'$muted',22)
      ]
   })
 ];
 const scene=(id,eyebrow,title,subtitle,steps)=>({id,eyebrow,title,subtitle,steps});
 const step=(nodes,caption,extra={})=>({nodes,caption,...extra});
 const move=(nodes,caption,extra={})=>step(nodes,caption,{duration:1100,captionAt:.78,...extra});
 const deck={
  title:tr('From modes to jazz harmony','모드에서 재즈 화성으로'),lang:'en',languages:['en','ko'],
  appearance:{'$accent':'blue',[teal]:['#12766d','#59d5bc'],[orange]:['#a95717','#ffb66c'],[blue]:['#345ca7','#9dbafe'],[purple]:['#8354ba','#c8a0ff']},
  scenes:[
   scene('center',tr('01   /   TONAL CENTER','01 / 중심'),tr('Same notes, different center','음이 같아도 모드는 다를 수 있다'),tr('Listen for the note that sounds like home. Can it change while the pitch classes stay the same?','스케일은 음의 목록이고, 모드는 그 음들이 어떤 중심을 갖는지에 관한 이야기다.'),[
    step([...base,...detail('d',tr('Seven white keys','일곱 개의 흰 건반'),tr('Start on C and return to C. You hear the major scale.','C를 중심으로 보면 익숙한 장음계다.'))],tr('Listen to the seven white keys. Which one feels like home?','흰 건반 일곱 음에서 시작하자.')),
    move([...rel,...detail('d',tr('The same seven pitch classes','음의 집합은 그대로'),tr('Start on D and come back to D. Listen for the new center.','D를 중심으로 들리게 하면 D Dorian이 된다.'))],tr('The white keys still give us every note. Now D feels like home.','음은 하나도 바뀌지 않았다. 바뀐 것은 중심이다.'),{expect:[{target:'piano-tonic',contains:'D3'}]}),
    move([...scale('C Ionian'),...detail('d',tr('What if C stays home?','이번에는 C를 그대로 둔다'),tr('Keep the tonic fixed and change the mode.','같은 토닉에서 모드를 비교하자.'))],tr('Which two notes move when C Ionian becomes C Dorian?','C Ionian에서 C Dorian으로 바꾸면 어떤 두 음이 움직일까?')),
    move([...parallel,...detail('d','E → E♭      B → B♭',tr('C stays put. The third and seventh each drop a half step.','토닉 C는 고정. 3도와 7도만 한 반음씩 낮췄다.'),orange)],tr('C Ionian and C Dorian share a tonic. They differ on E and B.','C Ionian과 C Dorian은 같은 토닉, 다른 음 집합이다.'),{expect:[{target:'piano-note-51',contains:'E♭'},{target:'piano-note-58',contains:'B♭'}]})
   ]),
   scene('parallel',tr('02   /   PARALLEL MODES','02 / 평행 모드'),tr('Seven colors over the same C','같은 중심 C에서 일곱 가지 색을 비교한다'),tr('Orange marks changes from C major. The last column highlights a characteristic degree.','주황색 음은 C 장음계와 다른 음. 오른쪽은 장·단음계 대비 각 모드의 대표적인 색채음이다.'),[
    move(matrix('Dorian'),tr('Dorian has a minor third and seventh. Listen for A natural, the sixth.','Dorian은 단3도와 단7도를 갖지만, 6도는 A 자연음이다.'),{duration:1700,captionAt:.85}),
    move(matrix('Aeolian'),tr('Lower A to A♭ and you get Aeolian. What happens to the chords?','Aeolian에서는 A까지 A♭이 된다. 이 한 음이 다른 화성을 만든다.'),{expect:[{target:'character-4',contains:'♭6'}]})
   ]),
   scene('stack',tr('03   /   SEVENTH CHORDS','03 / 코드의 탄생'),tr('Take every other note','스케일에서 하나씩 건너뛰어 음을 쌓는다'),tr('Start on C. Keep degrees 1, 3, 5 and 7, then listen to what the other notes can add.','1·3·5·7도를 뽑으면 7th chord가 된다. 나머지 음도 화성의 재료가 된다.'),[
     step(stack(major,'C Ionian',0),tr('Follow the four teal notes into a chord.','네 개의 청록색 음을 한 화음으로 모아 보자.'),{duration:1300}),
     move(stack(major,'C Ionian',2),tr('C, E, G and B form Cmaj7. D, F and A can add a ninth, eleventh or thirteenth.','C–E–G–B는 Cmaj7. D·F·A는 9·11·13 계열의 후보이다.'),{duration:1800,expect:[{target:'chord-name',contains:'Cmaj7'},{target:'matrix-1-6-n',contains:'B'}]}),
     move(stack(dor,'C Dorian',2),tr('Lower E and B to get Cm7. A is still a natural thirteenth.','E와 B가 낮아져 Cm7이 된다. A는 그대로 13이다.'),{expect:[{target:'chord-name',contains:'Cm7'},{target:'matrix-1-2-n',contains:'E♭'}]}),
     move(stack(aeo,'C Aeolian',2,5),tr('The chord is still Cm7. Listen to the darker ♭13 as A becomes A♭.','Cm7은 똑같다. 하지만 A♭(♭13)이 남으므로 즉흥 선율의 색은 달라진다.'),{expect:[{target:'chord-name',contains:'Cm7'},{target:'matrix-1-5-n',contains:'A♭'}]})
   ]),
   scene('fourth',tr('04   /   MODAL HARMONY','04 / 모달 화성'),tr('Same Cm7. What comes next?','같은 Cm7인데 다음 코드가 달라진다'),tr('Stack thirds on F. Which chord tone changes between C Dorian and C Aeolian?','C Dorian과 C Aeolian의 6도 차이를 F 위에서 쌓아 보자.'),[
    move(fourth(dor,'C Dorian'),tr('A is the major third of F7. What will lowering it do to the second chord?','A는 F7의 장3도다. 이 음을 반음 낮추면 두 번째 코드는 어떻게 될까?'),{duration:1500,expect:[{target:'fourth-chord-notes',contains:'A · C · E♭'}]}),
    move(fourth(aeo,'C Aeolian'),tr('A♭ makes that third minor. Cm7 stays the same while F7 becomes Fm7.','A♭은 F의 단3도: Cm7은 보존되지만 F7은 Fm7으로 바뀐다.'),{expect:[{target:'fourth-chord-notes',contains:'A♭ · C · E♭'}]})
   ]),
   scene('context',tr('05   /   MUSICAL CONTEXT','05 / 재즈의 두 문법'),tr('Does the chord tell us its job?','같은 코드 품질이 같은 화성 기능을 뜻할까?'),tr('A progression can pull toward a destination or keep circling the same center.','기능 화성은 도착점을 향하고, 모달 화성은 중심음 위에 색깔을 펼칠 수 있다.'),[
     move(functional(0,false),tr('In C major, Dm7 is ii7. Where do you expect it to lead?','C major에서 Dm7은 ii7이다. 다음 코드로 이어질 출발점이다.'),{duration:1600}),
     move(functional(2,false),tr('Dm7 → G7 → Cmaj7 is a ii–V–I. Hear how G7 pulls toward C.','Dm7 → G7 → Cmaj7은 ii–V–I. G7은 C로 향하는 도미넌트다.'),{duration:1450}),
     move(functional(2,true),tr('Three chord scales, one set of notes. The key stays C major throughout.','코드 스케일 이름은 달라도 이 예시에서 세 코드의 기본 음 집합은 C major 하나다. 곡의 조성이 세 번 바뀌는 것이 아니다.')),
     move(vamp(0),tr('Now listen to C Dorian. Cm7 is home, the i7 chord.','이번에는 C Dorian. Cm7이 ii가 아니라 중심 i7이다.'),{duration:1500}),
     move(vamp(1),tr('The A natural in F7 brings out the Dorian color. F7 can lead straight back to Cm7.','F7의 A 자연음은 Dorian임을 드러내는 색채음이다. F7이라고 반드시 새 조성으로 해결해야 하는 것은 아니다.')),
     move(vamp(2),tr('Hear how the repeated bass C anchors the vamp. Context gives a chord its job.','Cm7–F7의 반복과 C 페달은 모달 중심을 강화한다. 기능은 코드 기호만이 아니라 문맥이 결정한다.'),{duration:1800,expect:[{target:'vamp-1-role',contains:'IV7'}]})
   ]),
   scene('mixture',tr('06   /   MODAL INTERCHANGE','06 / 모달 인터체인지'),tr('Borrow a color from C minor','재즈의 ii–V–I에 평행단음계의 색을 빌린다'),tr('Follow three voices above the bass. G7 omits its fifth, and B stays on as the seventh of Cmaj7.','세 상성부의 실제 음높이를 추적한다. V에서는 5음을 생략하고 B는 Imaj7의 7음으로 유지한다.'),[
     step(voice(0),tr('Follow C → B → B in blue and F → F → E in teal. What if we lower the orange A?','파란색 C → B → B와 청록색 F → F → E를 따라가 보자. 주황색 A를 반음 내리면 어떻게 될까?'),{duration:1300}),
     move(voice(1),tr('Lower the fifth of Dm7 to A♭. The result is Dm7♭5, the iiø7 chord of C minor.','Dm7의 5음 A를 A♭으로 낮추면 평행단음계 C Aeolian의 iiø7(Dm7♭5)이 된다.'),{expect:[{target:'v-2-0-n',contains:'A♭'},{target:'prog-0-symbol',contains:'Dm7♭5'}]}),
     move(voice(2),tr('Hold A♭ over G7 as its ♭9, then let it fall a half step to G. B still points toward C.','G7에 A♭을 ♭9로 유지한 뒤 G로 반음 하강. B 자연음은 도미넌트의 이끎음을 보존한다.'),{duration:1700,expect:[{target:'v-2-1-n',contains:'A♭'},{target:'v-2-2-n',contains:'G'}]}),
     move([...voice(2),circle('mixture-final',xp[1],py(68),37,{stroke:orange,strokeWidth:2,fill:'none'})],tr('G7(♭9) combines B natural and A♭, both found in C harmonic minor. Here it resolves to Cmaj7.','G7(♭9)는 C 자연단음계 그대로의 코드가 아니다. C harmonic minor의 B와 A♭을 함께 쓰면서 Cmaj7로 해결할 수 있다.'),{title:tr('A different color, the same destination','빌린 것은 색채, 유지한 것은 화성의 방향'),subtitle:tr('The upper voice moves from A♭ to G. The progression still lands on C major.','C major라는 도착점은 그대로다. A♭의 반음 이동이 서로 다른 코드 사이를 연결한다.')})
   ]),
   scene('palette',tr('07   /   BORROWED CHORDS','07 / 응용'),tr('What does the borrowed note do now?','모드에서 코드를 빌리되, 해석은 문맥에서'),tr('Keep C as home. Compare four chords drawn from parallel modes and listen to where each one leads.','C를 중심으로 한 여러 음계는 풍부한 코드 후보를 준다. 다음은 그중 네 가지 예시다.'),[
     move(palette(2),tr('The A♭ we heard as a ♭9 now becomes the root of A♭maj7. Same pitch class, new role.','방금의 A♭은 새로운 사례에서는 ♭VImaj7의 근음이 된다. 같은 pitch class, 다른 역할이다.'),{duration:2400}),
     move(palette(1),tr('B♭maj7 brings a ♭VII chord from C Mixolydian. Listen for the return to C.','♭VIImaj7은 C Mixolydian에서 얻는 또 다른 색채다. 토닉은 계속 C일 수 있다.')),
     move(palette(3),tr('D♭maj7 comes from C Phrygian. Its root approaches C from a half step above.','♭IImaj7은 C Phrygian 색채를 담는다. 근음 D♭은 C에 반음 위에서 접근한다.')),
     move(palette(0),tr('C Lydian contains D7, yet a move to G can make D7 sound like a secondary dominant.','D7은 C Lydian에 들어 있지만 G로 해결한다면 V/V가 더 적절한 분석일 수 있다. 음계에 포함된다는 사실만으로 차용을 증명할 수는 없다.')),
     move(palette(-1),tr('Listen for home, the note that changes and where it goes. That is how a borrowed chord earns its color.','모드: 중심과 음의 관계. 코드 스케일: 화음과 선율의 관계. 모달 인터체인지: 중심을 유지한 채 화성과 색채를 빌리는 방법.'),{title:tr('Listen for the relationship','재즈는 음의 집합뿐 아니라 관계를 작곡한다'),subtitle:tr('Modes give us a center. Voice leading shows how a borrowed color fits into a progression.','모드 → 코드 → 보이스 리딩 → 화성 기능. 같은 음의 이름보다 어디에서 와서 어디로 가는지가 중요하다.')})
   ])
 ]};
 const layoutY=y=>242+(y-244)*.68;
 const compact=n=>{
   const m={...n};
   if(typeof m.y==='number')m.y=layoutY(m.y);
   if(typeof m.y1==='number')m.y1=layoutY(m.y1);
   if(typeof m.y2==='number')m.y2=layoutY(m.y2);
   if(typeof m.h==='number')m.h*=.68;
   if(typeof m.r==='number')m.r*=.79;
   if(typeof m.size==='number')m.size*=.88;
   if(typeof m.strokeWidth==='number')m.strokeWidth*=.82;
   if(Array.isArray(m.points))m.points=m.points.map(([x,y])=>[x,layoutY(y)]);
   return m;
 };
 const rootAt=(i,j)=>i===1&&j===2?50:[1,2,3,4,5].includes(i)?48:null;
 const frame=(nodes,i,j,override=null)=>{
   const events=getPlan(i,j).events;
   const union=override??[...new Set(events.flatMap(e=>e.pitches))];
   const color=i===1&&j===4?[51,58]:i===4&&j===2?[56]:i===6&&j>=2?[68,67]:i===7&&j===1?[44,56,68]:[];
   // A degree marker sits above its physical key. In the last two
   // clicks of the introduction only the third and seventh move. The
   // identical seven degrees then open into the Dorian row of the table.
   const degrees=i===1?events.slice(0,7).flatMap(({pitches:[m]},d)=>{
     const x=keyX(m),y=isBlack(m)?477:535;
     const slot=j===2?d+1:d;
     const accent=d===0?teal:j>=3&&(d===2||d===6)?orange:'$muted';
     return [
       line('to-key-'+slot,x,y+22,x,580,{stroke:accent,strokeWidth:2}),
       ...mark('note-'+slot,x,y,pct(m),{r:23,size:21,stroke:accent,color:accent,fill:'$bg'})
     ];
   }):[];
   return [...nodes.map(compact),...degrees,...piano(union,rootAt(i,j),color)];
 };
 const transition=(nodes,i,j,override)=>({nodes:frame(nodes,i,j,override)});
 for(const [i,chapter] of deck.scenes.entries()){
   for(const [j,st] of chapter.steps.entries()){
     st.nodes=frame(st.nodes,i+1,j+1);
     if(st.beats)st.beats=st.beats.map(b=>({...b,nodes:frame(b.nodes,i+1,j+1)}));
   }
 }
 // Give each inference a place to land before revealing its name.
 const lift=deck.scenes[2].steps[1];
 lift.duration=2200;
 lift.beats=[{at:.64,...transition(stack(major,'C Ionian',1),3,2,[48,52,55,59])}];
 const cadence=deck.scenes[4].steps[1];
 cadence.duration=1900;
 cadence.beats=[{at:.48,...transition(functional(1),5,2,[50,60,65,69,43,59,62])}];
 const intoStack=deck.scenes[2].steps[0];
 intoStack.duration=2500;intoStack.captionAt=.86;
 intoStack.beats=[
   {at:.27,...transition(matrix('Ionian'),2,1,[48,50,52,53,55,57,59,60])},
   {at:.56,...transition(matrix('Ionian').filter(n=>n.id.startsWith('matrix-1-')||['row-1','mn-1'].includes(n.id)),2,1,[48,50,52,53,55,57,59,60])}
 ];
 const intoVoice=deck.scenes[5].steps[0];
 intoVoice.duration=2600;intoVoice.captionAt=.85;
 intoVoice.beats=[{at:.42,...transition(functional(2,true),5,3)},{at:.69,...transition(functional(2,true).filter(n=>n.id.startsWith('prog-')&&n.id.endsWith('-symbol')),5,3)}];
 const intoPalette=deck.scenes[6].steps[0];
 intoPalette.beats=[{at:.40,...transition([...voice(2).filter(n=>n.id==='v-2-0'||n.id==='v-2-0-n'||n.id==='v-2-1'||n.id==='v-2-1-n'),center('abstract-pitch',800,255,tr('A♭ · one pitch class','A♭: 하나의 음높이 클래스'),{size:48,fill:orange,weight:750}),center('abstract-role',800,510,tr('Fifth of iiø7  ·  ♭9 of V7  →  root of a new chord','iiø7의 5음 · V7의 ♭9  →  또 다른 화음의 근음'),{size:29,fill:'$muted'})],7,1,[44,56,68])}];
 return deck;
};
