// Educational listening layer for the existing HTManimL deck.
// All examples are basic scales and isolated, original textbook chord voicings.
// No recordings, external audio, melodies, backing tracks or network dependencies.
const modeNames=['Lydian','Ionian','Mixolydian','Dorian','Aeolian','Phrygian','Locrian'];
const modePC=[[0,2,4,6,7,9,11],[0,2,4,5,7,9,11],[0,2,4,5,7,9,10],[0,2,3,5,7,9,10],[0,2,3,5,7,8,10],[0,1,3,5,7,8,10],[0,1,3,5,6,8,10]];
const pcs=['C','D♭','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
const noteName=(p)=>pcs[p%12]+(Math.floor(p/12)-1);
const pitchClass=p=>pcs[p%12];

export const voicings={
  cm:[48,55,58,63], cmaj:[48,59,64,67], f7:[41,57,60,63], fm7:[41,56,60,63],
  dm:[50,60,65,69], dmHalf:[50,60,65,68], g7:[43,59,65,67], g7b9:[43,59,65,68],
  d7:[50,60,66,69], g:[43,59,62,67], bbmaj:[46,57,62,65],
  abmaj:[44,55,60,63], dbmaj:[49,60,65,68],
};
const event=(pitches,ids,label,duration=.95,gap=.20)=>({pitches,ids,label,duration,gap});
const scaleEvents=(root,intervals,ids,spell)=>[...intervals,12].map((p,i)=>
 event([root+p], ids[i%7]?[ids[i%7]]:[], spell?.[i]??noteName(root+p),.30,.055));
const chordEvt=(key,id,label,duration=1.05)=>event(voicings[key],[id+'-box'],label,duration,.21);
const group=(label,events,choices=[],choice='')=>({label,events,choices,choice});
const modeChoice=modeNames.map((m,i)=>({value:String(i),label:'C '+m}));
const voiceIds=i=>['v-0-'+i,'v-1-'+i,'v-2-'+i,'prog-'+i+'-symbol'];
const voiceChords=(step)=>[step>=2?'dmHalf':'dm',step>=3?'g7b9':'g7','cmaj'];
const voiceLabels=(step)=>[step>=2?'Dm7♭5':'Dm7',step>=3?'G7(♭9)':'G7','Cmaj7'];

export function getPlan(scene,step,selected='',lang='en') {
  const tr=(en,ko)=>lang==='ko'?ko:en;
  if(scene===1){
   const relative=step===2, dorian=step===4, root=relative?50:48;
   const intervals=relative||dorian?modePC[3]:modePC[1];
   const ids=intervals.map((_,i)=>'note-'+(relative?i+1:i));
   return group(relative?tr('D Dorian scale','D Dorian · 음계'):dorian?tr('C Dorian scale','C Dorian · 음계'):tr('C Ionian scale','C Ionian · 음계'),scaleEvents(root,intervals,ids));
  }
  if(scene===2){
   const choice=selected===''?(step===1?'3':'4'):selected, i=Number(choice), arr=modePC[i];
   const ids=arr.map((_,j)=>i===3?'note-'+j:'matrix-'+i+'-'+j);
   const spell=[...arr,12].map((p,j)=>p===6&&j===4?'G♭3':noteName(48+p));
   return group('C '+modeNames[i]+tr(' scale',' · 음계'),scaleEvents(48,arr,ids,spell),modeChoice,choice);
  }
  if(scene===3){
   const major=step<=2, dorian=step===3, key=major?'cmaj':'cm';
   const chordName=major?'Cmaj7':'Cm7';
   const arpeggio=major?[48,52,55,59]:[48,51,55,58];
   const ids=[0,2,4,6].map(i=>'matrix-1-'+i);
   if(step===1)return group(tr('Chord tones → Cmaj7','구성음 → Cmaj7'),[
    ...arpeggio.map((n,i)=>event([n],[ids[i]],noteName(n),.35,.07)),
    event(arpeggio,ids,'Cmaj7',1.25,.1)
   ]);
   const t=major?[62,65,69]:[dorian?69:68];
   const stackVoicing=major?[48,52,55,59]:[48,51,55,58];
   const ti=major?[1,3,5]:[5];
   return group(chordName+' · '+(major?'9 · 11 · 13':dorian?'13 (A)':'♭13 (A♭)'),[
    event(stackVoicing,ids,chordName,1.1,.32),
    ...t.map((p,i)=>event([...stackVoicing,p],[...ids,'matrix-1-'+ti[i]],chordName+' + '+pitchClass(p),1.15,.27))
   ]);
  }
  if(scene===4){
   return group(step===1?'Cm7 · F7':'Cm7 · Fm7',[
    chordEvt('cm','tonic-chord','Cm7'),
    chordEvt(step===1?'f7':'fm7','fourth-chord',step===1?'F7':'Fm7')
   ]);
  }
  if(scene===5){
   if(step<=3){
    const choice=step===3?(selected||'chords'):'chords';
    const choices=step===3?[{value:'chords',label:tr('ii–V–I chords','ii–V–I 코드')},{value:'scales',label:tr('Chord scales','각 코드 스케일')}]:[];
    if(choice==='scales'){
      const roots=[50,55,48], modes=[3,2,1];
      const events=roots.flatMap((r,i)=>scaleEvents(r,modePC[modes[i]],[]).map(e=>({...e,ids:[...e.ids,'prog-'+i+'-box'],label:['D Dorian','G Mixolydian','C Ionian'][i]+' · '+e.label,gap:.06})));
      return group(tr('Three scales, one pitch set','같은 음 집합, 세 코드 스케일'),events,choices,choice);
    }
    const chords=[chordEvt('dm','prog-0','Dm7'),event([43,59,62,65],['prog-1-box'],'G7',1.05,.20),chordEvt('cmaj','prog-2','Cmaj7',1.3)];
    return group(step===1?'Dm7 (ii7)':tr('Functional harmony · ii–V–I','기능 화성 · ii–V–I'),step===1?chords.slice(0,1):chords,choices,choice);
   }
   const c=event([36,55,58,63],['vamp-0-box'],'Cm7 / C',1.03,.14),
         f=event([36,53,57,60,63],['vamp-1-box'],'F7 / C',1.03,.14);
   return group(step===4?'C Dorian · Cm7':step===5?'Cm7 · F7':tr('C pedal · Cm7 ↔ F7','C 페달 · Cm7 ↔ F7'),
    step===4?[c]:step===5?[c,f]:[c,f,c,f,c]);
  }
  if(scene===6){
   const choice=selected||'full', keys=voiceChords(step), labels=voiceLabels(step);
   const choices=[{value:'full',label:tr('All voices','전체 화음')},{value:'upper',label:tr('Upper voices','상성부 3개')},{value:'color',label:tr('Top voice only','색채음만')}];
   const events=keys.map((k,i)=>{
     const notes=voicings[k], ids=voiceIds(i);
     return event(choice==='color'?notes.slice(-1):choice==='upper'?notes.slice(1):notes,choice==='color'?['v-2-'+i]:ids,
       choice==='color'?pitchClass(notes.at(-1)):labels[i],i===2?1.4:1.1,.18);
   });
   return group(tr('Voice leading · ','보이스 리딩 · ')+labels.join(' → '),events,choices,choice);
  }
  if(scene===7){
    const opts=[
       {value:'0',label:'C Lydian · D7'},
       {value:'1',label:'C Mixolydian · B♭maj7'},
       {value:'2',label:'C Aeolian · A♭maj7'},
       {value:'3',label:'C Phrygian · D♭maj7'}
    ];
    const choice=selected||String([2,1,3,0,2][Math.min(step-1,4)]), i=Number(choice);
    const key=['d7','bbmaj','abmaj','dbmaj'][i], sym=['D7','B♭maj7','A♭maj7','D♭maj7'][i];
    return group(sym+' · '+(i===0?'G':'Cmaj7'),[
      event(voicings[key],['pal-box-'+i,'pal-ch-'+i],sym,1.18,.20),
      event(voicings[i===0?'g':'cmaj'],[],i===0?'G':'Cmaj7',1.4,.12)
    ],opts,choice);
  }
  return group(tr('Listen','청음'),[]);
}
export function midiHz(midi){return 440*2**((midi-69)/12);}


// Real-time listening and the offline clip use the same envelope and timbre.
export function createInstrument(ctx,level){
    const master=ctx.createGain();master.gain.value=level;
    const limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-15;limiter.knee.value=16;limiter.ratio.value=4;limiter.attack.value=.003;limiter.release.value=.17;
    master.connect(limiter).connect(ctx.destination);
    const wave=ctx.createPeriodicWave(new Float32Array([0,0,0,0,0,0]),new Float32Array([0,1,.32,.13,.058,.022]));
    return {master,tone};

 function tone(midi,t,duration,amplitude){
    const osc=ctx.createOscillator(),gain=ctx.createGain();osc.setPeriodicWave(wave);osc.frequency.value=midiHz(midi);osc.connect(gain).connect(master);
    gain.gain.setValueAtTime(.00001,t);gain.gain.exponentialRampToValueAtTime(amplitude,t+.011);
    gain.gain.exponentialRampToValueAtTime(amplitude*.46,t+Math.min(.18,duration*.52));
    gain.gain.exponentialRampToValueAtTime(amplitude*.13,t+duration*.88);
    gain.gain.exponentialRampToValueAtTime(.00001,t+duration+.14);
    osc.start(t);osc.stop(t+duration+.16);
    return {osc,gain};
 }
}

export function markSounding(stage,ev){
  for(const el of stage.querySelectorAll('.jazz-sounding'))el.classList.remove('jazz-sounding');
  if(!ev)return;
  const keys=ev.pitches.flatMap(m=>['piano-key-'+m,'piano-note-'+m]);
  for(const id of [...ev.ids,...keys]){
    for(const el of stage.querySelectorAll('[data-id="'+CSS.escape(id)+'"]'))el.classList.add('jazz-sounding');
  }
}

function installAudio(deck){
 const viewport=document.getElementById('viewport'),stage=document.getElementById('stage');
 const tr=(en,ko)=>deck.lang==='ko'?ko:en;
 const style=document.createElement('style');
 style.textContent=`
 #listening-bar{flex:none;display:flex;align-items:center;justify-content:center;gap:10px;padding:5px 12px;min-height:38px;background:var(--ui-bg);border-top:1px solid var(--ui-rule);color:var(--ui-text);position:relative;z-index:2}
 #listening-bar button,#listening-bar select{min-height:36px;font:650 13px var(--ui-font);background:var(--ui-panel);color:var(--ui-text);border:1px solid var(--ui-rule);border-radius:8px;padding:5px 10px}
 #listening-bar button{cursor:pointer;display:flex;align-items:center;gap:7px;white-space:nowrap;touch-action:manipulation}
 #listening-bar button svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
 #listening-bar button:hover,#listening-bar button[aria-pressed=true]{background:var(--ui-active);color:var(--ui-accent);border-color:var(--ui-accent)}
 #listening-bar button:focus-visible,#listening-bar select:focus-visible{outline:2px solid var(--ui-accent);outline-offset:2px}
 #listening-bar select[hidden]{display:none}
 #listening-status{font-size:12px;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--ui-muted);max-width:49vw}
 #listening-bar[data-playing=true] #listening-status{color:var(--ui-accent);font-weight:700}
 #listening-bar label{font-size:12px;color:var(--ui-muted);display:flex;align-items:center;gap:5px}
 #listening-volume{accent-color:var(--ui-accent);width:62px}
 #stage [data-id].jazz-sounding{filter:drop-shadow(0 0 4px var(--ui-accent));}
 #stage circle[data-id].jazz-sounding,#stage rect[data-id].jazz-sounding{stroke:var(--ui-accent)!important;stroke-width:5px!important}
 #stage rect[data-id^=piano-key-].jazz-sounding{fill:#46c5b5!important;stroke:#0f716b!important;stroke-width:2.5px!important;transform:translateY(5px);filter:drop-shadow(0 3px 2px #071e3080)}
 #stage [data-id^=piano-note-].jazz-sounding{transform:translateY(5px);fill:#0e3030!important;opacity:1!important;filter:none}
 #stage rect[data-id^=piano-key-].jazz-choice-white{fill:#b8dfd7!important}
 #stage rect[data-id^=piano-key-].jazz-choice-black{fill:#377f75!important}
 #stage rect[data-id^=piano-key-].jazz-choice-white.jazz-sounding,#stage rect[data-id^=piano-key-].jazz-choice-black.jazz-sounding{fill:#46c5b5!important}
 #stage rect[data-id^=piano-key-].jazz-idle-white:not(.jazz-sounding){fill:#f6f5ee!important}
 #stage rect[data-id^=piano-key-].jazz-idle-black:not(.jazz-sounding){fill:#20272f!important}
 #listening-bar{border-top:0;padding:5px 14px 9px}
 #listening-bar button{border-color:transparent;background:transparent}
 #listening-replay{background:var(--ui-active)!important;color:var(--ui-accent)!important}
 #listening-replay:disabled,#listening-choice:disabled{opacity:.5}
 #listening-bar select{max-width:36vw}
 #listening-status{width:285px;text-align:center}
 #listening-bar [type=range]{margin:0}
 #deckPlayer[data-concealed] #listening-bar{visibility:hidden}
 #stage text[data-id^=prog-].jazz-sounding,#stage [data-id^=pal-ch-].jazz-sounding{fill:var(--ui-accent)!important;filter:none}
 #stage [data-id^=piano-note-].jazz-choice-label{opacity:1!important}
 #stage [data-id^=piano-note-].jazz-idle-label{opacity:0!important}
 #stage [data-id^=piano-note-].jazz-sounding{opacity:1!important;fill:#092c28!important}
 #stage [data-id^=piano-key-].jazz-sounding{fill:#48d8b4!important}
 @media(max-width:650px){#listening-bar{gap:5px;flex-wrap:nowrap;padding:4px 8px;min-height:34px}#listening-status{max-width:100%;flex:1 1 auto;font-size:11px}#listening-bar button,#listening-bar select{min-height:33px;padding:4px 7px;font-size:12px}#listening-bar label{display:none}}
 @media(max-height:460px){#listening-bar{padding:2px 8px;min-height:31px}#listening-bar button,#listening-bar select{min-height:30px}}
 @media(max-width:520px){
   #listening-mute span{display:none}
   #listening-bar #listening-replay{min-height:38px}
   #listening-status{width:auto}
   #listening-choice{max-width:35vw}
 }
 @media(max-height:460px){#listening-bar label{display:none}}
 @media print{#listening-bar{display:none}}
 `;
 document.head.append(style);
 const bar=document.createElement('section');

 bar.id='listening-bar';bar.dataset.playing='false';
 bar.innerHTML=`<button id="listening-replay" type="button">
   <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 4l14 8-14 8z" fill="currentColor"/></svg><span></span>
 </button>
 <select id="listening-choice" hidden></select>
 <span id="listening-status" role="status"></span>
 <button id="listening-mute" type="button"><svg aria-hidden="true" viewBox="0 0 24 24"><path/></svg><span></span></button>
 <label><span></span><input id="listening-volume" type="range" min="0" max="100" value="64"></label>`;
 viewport.after(bar);
 const muteBtn=bar.querySelector('#listening-mute'),replayBtn=bar.querySelector('#listening-replay');
 const select=bar.querySelector('select'),status=bar.querySelector('#listening-status'),volume=bar.querySelector('input');
 let ctx,master,tone,started=false,muted=false,choice='',currentPlan,currentKey='',generation=0,timers=[],nodes=[],playing=false;
 try{muted=localStorage.getItem('htmaniml-jazz-muted')==='true'}catch{}
 function changeMuteUi(){
   const title=muted?tr('Unmute','소리 켜기'):tr('Mute','음소거');
   muteBtn.setAttribute('aria-pressed',String(muted));
   muteBtn.setAttribute('aria-label',title);
   muteBtn.title=muteBtn.querySelector('span').textContent=title;
   muteBtn.querySelector('path').setAttribute('d',muted?'M3 9h4l5-4v14l-5-4H3zM16 9l5 6M21 9l-5 6':'M3 9h4l5-4v14l-5-4H3zM16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12');
   if(ctx&&master)master.gain.setTargetAtTime(muted?0:Number(volume.value)/100*.78,ctx.currentTime,.02);
 }
 const marks=id=>stage.querySelectorAll('[data-id="'+CSS.escape(id)+'"]');
 const clearHighlight=()=>markSounding(stage,null);
 const highlight=ev=>markSounding(stage,ev);
 function clearChoice(){
   for(const el of stage.querySelectorAll('[data-id^=piano-]'))
     for(const name of [...el.classList])if(/^jazz-(choice|idle)/.test(name))el.classList.remove(name);
 }
 function applyChoice(){
   clearChoice();
   if(!currentPlan?.choices.length)return;
   const pitches=new Set(currentPlan.events.flatMap(e=>e.pitches)),black=new Set([1,3,6,8,10]);
   for(let m=36;m<=72;m++){
     const kind=black.has(m%12)?'black':'white',on=pitches.has(m);
     for(const el of marks('piano-key-'+m))el.classList.add((on?'jazz-choice-':'jazz-idle-')+kind);
     for(const el of marks('piano-note-'+m))if(m%12!==0)el.classList.add(on?'jazz-choice-label':'jazz-idle-label');
   }
 }
 function transportLabel(){
   const label=playing?tr('Stop','정지'):tr('Listen','듣기');
   replayBtn.querySelector('span').textContent=label;
   replayBtn.querySelector('path').setAttribute('d',playing?'M5 5h14v14H5z':'M5 4l14 8-14 8z');
   replayBtn.title=playing?label:tr('Listen to this step','현재 단계 다시 듣기');
 }
 function stop(){
    generation++;playing=false;bar.dataset.playing='false';
    for(const t of timers)clearTimeout(t);timers=[];
    for(const {osc,gain} of nodes){try{gain.gain.cancelScheduledValues(ctx.currentTime);gain.gain.setTargetAtTime(.00001,ctx.currentTime,.008);osc.stop(ctx.currentTime+.04)}catch{}}
    nodes=[];clearHighlight();transportLabel();
    if(currentPlan)status.textContent=currentPlan.label;
 }

 function refresh(){
   const pos=[deck.sceneIndex+1,deck.stepIndex+1],key=pos.join('.');
   if(key!==currentKey){choice='';currentKey=key}
   currentPlan=getPlan(...pos,choice,deck.lang);
   choice=currentPlan.choice;
   select.hidden=!currentPlan.choices.length;
   select.replaceChildren(...currentPlan.choices.map(c=>new Option(c.label,c.value)));
   if(choice)select.value=choice;
   bar.setAttribute('aria-label',tr('Listening controls','청음 설정'));
   select.setAttribute('aria-label',tr('Listening example','청음 예제 선택'));
   volume.previousElementSibling.textContent=tr('Volume','음량');
   changeMuteUi();transportLabel();
   ready(deck.progress===1&&!deck.running);
 }
 function ready(enabled){
   replayBtn.disabled=select.disabled=!enabled;
   status.textContent=enabled?currentPlan.label:'';
 }
 function initAudio(){
    if(ctx)return;
    const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)throw new Error('Web Audio API unavailable');
    ctx=new Audio();
    ({master,tone}=createInstrument(ctx,muted?0:Number(volume.value)/100*.78));
 }
 function startNote(...args){
    const {osc,gain}=tone(...args);
    const entry={osc,gain};nodes.push(entry);osc.onended=()=>{try{osc.disconnect();gain.disconnect()}catch{};nodes=nodes.filter(n=>n!==entry)};
 }

 function play(){
   if(!started||!currentPlan?.events.length||document.hidden||replayBtn.disabled||document.getElementById('panel').open)return;
   stop();
    const token=++generation, audioReady=ctx?.state==='running', audioBase=audioReady?ctx.currentTime+.06:0, visualBase=performance.now()+60;
    playing=true;bar.dataset.playing='true';applyChoice();transportLabel();let elapsed=0;
    for(const ev of currentPlan.events){
      const start=audioBase+elapsed,amp=.23/Math.sqrt(ev.pitches.length);
      if(audioReady)for(const midi of ev.pitches)startNote(midi,start,ev.duration,amp);
      const delay=visualBase-performance.now()+elapsed*1000;
      timers.push(setTimeout(()=>{if(token!==generation)return;highlight(ev);status.textContent=(muted?tr('Muted · ','음소거 · '):'♪ ')+ev.label},Math.max(0,delay)));
      timers.push(setTimeout(()=>{if(token===generation)clearHighlight()},Math.max(0,delay+ev.duration*1000)));
      elapsed+=ev.duration+ev.gap;
    }
    timers.push(setTimeout(()=>{if(token===generation)stop()},Math.max(0,visualBase-performance.now()+elapsed*1000+100)));
 }

 // Unlock the audio graph only inside an intentional browser gesture.
 function unlock(e){
   if(!e.isTrusted||e.ctrlKey||e.altKey||e.metaKey)return;
   if(e.target.closest?.('#seek, #theme, #deckLang, #contents, #panel'))return;
   if(e.type==='keydown'&&!['ArrowRight','PageDown',' ','Enter','r','R'].includes(e.key))return;
   started=true;
   try{initAudio();if(ctx.state!=='running')ctx.resume().catch(()=>{})}catch{}
 }
 for(const type of ['pointerdown','pointerup','click','keydown'])document.addEventListener(type,unlock,true);
 muteBtn.onclick=()=>{
   muted=!muted;
   try{localStorage.setItem('htmaniml-jazz-muted',String(muted))}catch{}
   changeMuteUi();
 };
 replayBtn.onclick=()=>playing?stop():play();
 select.onchange=()=>{choice=select.value;refresh();play()};
 volume.oninput=changeMuteUi;
 // The transport owns navigation. No polling the player's slider or URL.
 const interrupt=()=>{stop();clearChoice()};
 deck.on('stepenter',()=>{interrupt();ready(false)});
 deck.on('stepcomplete',e=>{
   interrupt();refresh();
   if(!e.silent&&e.direction===1)play();
 });
 for(const type of ['seek','scrub'])deck.on(type,()=>{interrupt();refresh()});
 for(const type of ['cancel','pause','resume'])deck.on(type,interrupt);
 let previousLang=deck.lang;
 const language=new MutationObserver(()=>{
   if(previousLang===deck.lang)return;
   previousLang=deck.lang;interrupt();refresh();
 });
 language.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 document.getElementById('panel').addEventListener('toggle',e=>{if(e.target.open)stop()});
 window.addEventListener('pagehide',stop);
 refresh();
}
if(typeof document!=='undefined'){
 await window.motionDeckReady;
 installAudio(window.motionDeck);
}
