import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve,join} from 'node:path';
import {addExpectations,observeExpectations} from './review-expect.mjs';
import {mathRisks,reviewGaps} from './review-risk.mjs';
import {screenChecks} from './screen-checks.mjs';
import {audit,printAudit,subject} from './continuity.mjs';
import {mkdir,mkdtemp,writeFile,readFile,readdir,rename,rm,unlink} from 'node:fs/promises';

// Never glob a user's review directory. Only retire files named in our
// previous report, after a complete replacement capture is available.
function ownedFiles(report){
  const frames=report.frames??[],boundaries=report.boundaries??[];
  if(!Array.isArray(frames)||!Array.isArray(boundaries))return [];
  const sheets=(prefix,count)=>Array.from({length:Math.ceil(count/9)},(_,i)=>prefix+'-'+(i+1)+'.png');
  const names=Array.isArray(report.outputs)?report.outputs:[
    ...frames.map(f=>f?.file),...sheets('sheet',frames.length),
    ...sheets('bridges',3*boundaries.filter(b=>b?.sceneChange).length)];
  return names.filter(name=>typeof name==='string'&&/^(?:\d{2,}-\d{2,}(?:-t\d{2,})?|(?:sheet|bridges|attention|compare)-\d+)\.png$/.test(name));
}

export async function review(filename,folder,options={}) {
  const root=resolve(folder),reportPath=join(root,'report.json');
  await mkdir(root,{recursive:true});
  let previous=[];
  try{previous=ownedFiles(JSON.parse(await readFile(reportPath,'utf8')))}
  catch(err){if(err.code!=='ENOENT'&&!(err instanceof SyntaxError))throw err}
  const temp=await mkdtemp(join(root,'.htmaniml-'));
  let report;
  try{
    report=await capture(filename,temp,options);
    const outputs=await readdir(temp);
    for(const name of outputs)await rename(join(temp,name),join(root,name));
    for(const name of new Set(previous))if(!outputs.includes(name)){
      try{await unlink(join(root,name))}catch(err){if(err.code!=='ENOENT')throw err}
    }
    await writeFile(reportPath,JSON.stringify({...report,outputs},null,2)+'\n');
  }catch(err){
    // Keep the last complete images, but never report an old pass for a failed run.
    await writeFile(reportPath,JSON.stringify({status:'failed',errors:[err.message],frames:[],outputs:previous},null,2)+'\n');
    throw err;
  }finally{await rm(temp,{recursive:true,force:true})}
  const {frames,lang,errors,boundaries,theme,viewport,checks,risks}=report;
  if(report.only)console.log('Review limited to '+report.only);
  if(report.compare)console.log('Before / current pairs in compare-*.png using '+report.compare);
  const failures=checks.filter(c=>c.reasons.length);
  console.log(lang+' · '+theme+' · '+viewport.width+'x'+viewport.height+' · '+checks.length+
    ' expectation(s), '+failures.length+' failed'+(checks.length?'':' (no authored assertions)'));
  for(const f of failures.slice(0,5))console.log(f.rule.target+' · '+f.reasons.join(', ')+' · '+f.url);
  if(risks.length)console.log(risks.length+' advisory finding(s). See attention-*.png and report.json');
  const flagged=frames.filter(f=>f.flags.length);
  console.log(`${frames.length} captures (${lang}), ${flagged.length} to inspect in ${folder}`);
  const brief=frames.filter(f=>f.notes?.length).length;
  if(brief)console.log(brief+' frames with brief crossings noted in report.json');
  for(const f of flagged.slice(0,12))console.log(f.file, f.flags.slice(0,4).join(', '));
  printAudit(boundaries,options.strict);
  if(options.strict&&failures.length)throw Error(failures.length+' unmet review expectation(s) in '+reportPath);
  if(options.strict&&flagged.some(f=>f.flags.some(x=>/empty frame|no visible subject|only small marks visible|empty 3D view|check text overlap|past edge|label covered|crossing terms|overlapping words|position jump/.test(x))))
    throw Error('Review missing, clipped or overlapping content in '+reportPath);
  if(errors.length)throw Error(errors.slice(0,4).join('\n'));
}

// Group like measurements within one click. A peak describes observed
// samples only. Missing measurements stay in checks as explicit failures.
function peaks(checks){
  const groups=new Map();
  for(const {scene,step,rule,measurement:m,url,ms} of checks){
    if(!Number.isFinite(m?.error))continue;
    const {target,anchor,term,object,distanceTo,at}=rule;
    const ref={scene,step,target,anchor,term,object,distanceTo,unit:m.unit};
    const key=JSON.stringify(ref),best=groups.get(key);
    if(!best||m.error>best.maxError)
      groups.set(key,{...ref,samples:(best?.samples??0)+1,maxError:m.error,at,ms,url});
    else best.samples++;
  }
  return [...groups.values()];
}

// Probe the actual headless browser. The package can exist without its
// matching shell or the libraries required to capture a frame.
async function launchReviewBrowser(){
  let chromium;
  for(const req of [createRequire(resolve('package.json')),createRequire(import.meta.url)]){
    try { ({chromium}=req('playwright'));break; }
    catch(error){if(error.code!=='MODULE_NOT_FOUND')throw error}
  }
  if(!chromium)throw Error('Automated review needs Playwright. In your working project run:\n  npm install -D playwright\n  npx playwright install chromium\nBuilding an offline HTML only needs Node.js.');
  try{
    return await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader']});
  }catch(error){
    const hint=/executable doesn't exist|not found at/i.test(error.message)
      ? 'Install the matching browser in the same project with npx playwright install chromium.'
      : 'Check the host dependencies and the browser launch log below.';
    throw Error('Chromium could not start. '+hint+'\n'+error.message,{cause:error});
  }
}

export async function checkReviewEnvironment(){
  const browser=await launchReviewBrowser();
  try{
    const page=await browser.newPage({offline:true,viewport:{width:320,height:180}});
    await page.setContent('<svg width="160" height="90"><circle cx="80" cy="45" r="36"/></svg>');
    await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
    await page.screenshot();
    return 'Automated review ready · Node '+process.version+' · Playwright Chromium '+browser.version();
  }finally{await browser.close()}
}

async function capture(filename,root,{lang,midpoints=false,theme,viewport={width:1280,height:820},expect,only,compare}) {
  if(theme!==undefined&&!['dark','light'].includes(theme))throw Error('choose --theme light or dark');
  if(![viewport.width,viewport.height].every(v=>Number.isInteger(v)&&v>=1&&v<=8192))
    throw Error('viewport dimensions must be integers between 1 and 8192 pixels');
  const source=await readFile(filename,'utf8');
  const deck=JSON.parse(source.split('<script id="motion-data" type="application/json">')[1].split('</script>')[0]);
  const {scenes}=deck;
  if(expect!==undefined)addExpectations(deck,typeof expect==='string'?JSON.parse(await readFile(expect,'utf8')):expect);
  const chosen=only===undefined?null:/^([1-9]\d*)(?:\.([1-9]\d*))?$/.exec(only);
  if(only!==undefined&&(!chosen||!scenes[chosen[1]-1]?.steps[(chosen[2]??1)-1]))
    throw Error('Choose an existing scene or step with --only SCENE or SCENE.STEP');
  const matches=(i,j)=>!chosen||(i===+chosen[1]&&(!chosen[2]||j===+chosen[2]));
  const boundaries=audit(scenes,deck.programs).filter(b=>matches(b.scene,b.step));
  const url=pathToFileURL(resolve(filename));
  if(lang)url.searchParams.set('lang',lang);
  if(theme)url.searchParams.set('theme',theme);
  const browser=await launchReviewBrowser();
  const errors=[],frames=[],sheets=[],pairs=[],checks=[],risks=[];
  try {
    const p=await browser.newPage({viewport,reducedMotion:'reduce'});
    p.setDefaultTimeout(10000);
    p.on('pageerror',err=>errors.push(err.message));
    p.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,240))});
    await p.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.abort());
    await p.goto(url.href);
    const data=await p.evaluate(async()=>{
      await window.motionDeckReady;
      await document.fonts.ready;
      if(!window.motionDeck)throw Error('Expected a HTManimL presentation');

      return {lang:window.motionDeck.lang,theme:window.motionDeck.theme};
    });
    if(lang && lang!==data.lang)throw Error('Language unavailable: '+lang);
    if(theme&&data.theme!==theme)throw Error('Theme unavailable: '+theme+'. Check the deck appearance.');
    let baseline;
    if(compare!==undefined){
      baseline=await browser.newPage({viewport,reducedMotion:'reduce'});
      baseline.setDefaultTimeout(10000);
      baseline.on('pageerror',err=>errors.push('Comparison: '+err.message));
      await baseline.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.abort());
      const before=pathToFileURL(resolve(compare));
      before.searchParams.set('lang',data.lang);
      before.searchParams.set('theme',data.theme);
      await baseline.goto(before.href);
      await baseline.evaluate(async({lang,theme})=>{
        await window.motionDeckReady;
        await document.fonts.ready;
        if(!window.motionDeck||motionDeck.lang!==lang||motionDeck.theme!==theme)
          throw Error('Comparison requires an HTManimL deck with the same language and theme');
      },data);
    }
    let prev;
    for(const [i,scene] of scenes.entries())for(const [j,step] of scene.steps.entries()){
      const stops=[...(step.beats??[]).map(b=>b.at),1];
      const poses=[prev,...(step.beats??[]),step];
      prev=step;
      if(!matches(i+1,j+1))continue;
      const samples=stops.flatMap((end,k)=>{
        const start=stops[k-1]??0;
        return midpoints&&step.duration&&(i||j)?[start+(end-start)*.25,start+(end-start)*.5,start+(end-start)*.75,end]:[end];
      });
      const probes=new Set(stops.map((end,k)=>(end+(stops[k-1]??0))/2));
      if(midpoints&&step.score){
        // Review authored cues and holds even when they fall between the usual samples.
        const times=[...step.score.marks.map(m=>m.ms),
          ...step.score.rows.flatMap(r=>r.keys.slice(1,-1).map(k=>k[0]))];
        // The middle of a short move may be nowhere near the click's midpoint.
        // Coalesce equal times. Bound only automatically generated evidence.
        const centers=[...new Set(step.score.rows.flatMap(({keys})=>keys.slice(1).flatMap(([ms,v],i)=>
          v===keys[i][1]?[]:[(ms+keys[i][0])/2])))].sort((a,b)=>a-b);
        times.push(...(centers.length<=32?centers:Array.from({length:32},(_,i)=>centers[Math.round(i*(centers.length-1)/31)])));
        for(const ms of times){
          probes.add(ms/step.duration);
          const t=ms/step.duration;
          if(t>0&&t<1&&!samples.some(v=>Math.abs(v-t)<1e-6))samples.push(t);
        }
        samples.sort((a,b)=>a-b);
      }
      const gaps=midpoints?reviewGaps(step):[];
      const addSample=t=>{if(t!=null&&!samples.some(v=>Math.abs(v-t)<1e-8))samples.push(t)};
      if((only||baseline)&&step.duration&&(i||j))addSample(0);
      for(const gap of gaps)addSample(gap.at);
      let observed=[];
      if(step.expect?.length){
        for(const rule of step.expect)addSample(rule.at??1);
        const times=[...new Set([...samples,...Array.from({length:51},(_,k)=>k/50),
          ...(step.score?.marks??[]).map(m=>m.ms/step.duration)])].sort((x,y)=>x-y);
        observed=await p.evaluate(observeExpectations,{i,j,expect:step.expect,times});
        for(const check of observed){
          const onset=check.order&&!check.order.passed?check.order.targetAt:null;
          const t=check.measurement?check.rule.at:onset??check.rule.at;
          const link=new URL(url);
          if(deck.appearance)link.searchParams.set('theme',data.theme);
          if(deck.languages.length>1)link.searchParams.set('lang',data.lang);
          link.hash='scene='+(i+1)+'&step='+(j+1)+'&at='+t;
          checks.push({scene:i+1,step:j+1,ms:t*step.duration,url:link.href,...check});
          if(check.order&&!check.order.passed)addSample(check.order.targetAt);
        }
      }
      samples.sort((a,b)=>a-b);
      for(const [k,t] of samples.entries()){
        const file=String(i+1).padStart(2,'0')+'-'+String(j+1).padStart(2,'0')+(t===1?'':'-t'+String(k+1).padStart(2,'0'))+'.png';
        const seg=stops.findIndex(x=>x>=t);
        const subjects=poses.slice(seg,seg+2).flatMap(p=>p?.nodes.filter(subject).map(n=>n.id)??[]);
        const flags=await p.evaluate(({i,j,t,subjects})=>{
          const api=window.motionDeck;
          api.go(i,j);
          if(t!==1) api.seek(t);
          if(api.sceneIndex!==i||api.stepIndex!==j||api.progress!==t)throw Error('Unexpected playback position');
          const root=document.getElementById('stage'),stage=root.getBoundingClientRect();
          const clip=root._visibleBox??((el,box)=>box);
          const warnings=[], labels=[];
          let visible=0,content=0,extent=0;
          const empty=new Set();
          const alpha=el=>+(el.style.opacity||el.getAttribute('opacity')||'1')*
            +(el.closest('.dissolve-layer')?.dataset.weight??1);
          for(const canvas of document.querySelectorAll('#stage canvas')){
            const parent=canvas.parentNode;
            if(alpha(parent)<.45||!clip(parent,parent.getBoundingClientRect()))continue;
            const thumb=document.createElement('canvas');
            thumb.width=96;thumb.height=64;
            const ctx=thumb.getContext('2d');
            ctx.drawImage(canvas,0,0,96,64);
            const pixels=ctx.getImageData(0,0,96,64).data;
            if(!pixels.some((v,i)=>i%4===3&&v>0)){
              empty.add(parent);warnings.push('empty 3D view: '+parent.dataset.id);
            }
            if(canvas.dataset.renderer!=='webgl2')warnings.push('software 3D fallback: '+parent.dataset.id);
          }
          const overlaps=(a,b)=>{
            const dx=Math.min(a.right,b.right)-Math.max(a.left,b.left);
            const dy=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
            return dx>3&&dy>4&&dx*dy>Math.min(a.width*a.height,b.width*b.height)*.08;
          };
          for(const el of document.querySelectorAll('#stage [data-id]')){
            if(alpha(el)<.45||empty.has(el))continue;
            const name=el.dataset.id, bounds=el.getBoundingClientRect();
            const stroke=el.getAttribute('stroke');
            const pad=stroke&&stroke!=='none'?+el.getAttribute('stroke-width')*Math.hypot(el.getScreenCTM().a,el.getScreenCTM().b)/2:0;
            if(!pad&&el.localName!=='image'&&(el.getAttribute('fill')==='none'||el.localName==='line'))continue;
            const box=clip(el,new DOMRect(bounds.x-pad,bounds.y-pad,bounds.width+2*pad,bounds.height+2*pad));
            if(!box)continue;
            const w=Math.min(stage.right,box.right)-Math.max(stage.left,box.left);
            const h=Math.min(stage.bottom,box.bottom)-Math.max(stage.top,box.top);
            if(w>0&&h>0){
              visible++;
              if(subjects.includes(name)){content++;extent+=Math.hypot(w,h)}
            }
            if(box.x<stage.x-1||box.y<stage.y-1||box.right>stage.right+1||box.bottom>stage.bottom+1)
              warnings.push('past edge: '+name);
            if(el.tagName==='text'||el.hasAttribute('data-inline')||el.hasAttribute('data-formula')){
              // A flying term and its fraction can bracket another label.
              // Test the visible groups, including operators and rules, so
              // the empty space between them does not count as ink.
              const pieces=el.dataset.formula==='transition'&&el.querySelector('[data-term-id]')
                ?[...el.children].filter(mark=>alpha(mark)*alpha(el)>=.45).map(mark=>clip(mark,mark.getBoundingClientRect())).filter(Boolean)
                :[box];
              for(const [id,previous] of labels)
                if(pieces.some(a=>previous.some(b=>overlaps(a,b))))warnings.push('check text overlap: '+id+' / '+name);
              labels.push([name,pieces]);
            }
          }
          if(!visible)warnings.push('empty frame');
          else if(t<1&&!content&&subjects.length)warnings.push('no visible subject');
          else if(i&&j===0&&t<1&&content&&extent<stage.width*.045)warnings.push('only small marks visible');
          return warnings;
        },{i,j,t,subjects});
        flags.push(...await p.evaluate(screenChecks,{t,probe:midpoints&&[...probes].some(v=>Math.abs(v-t)<1e-6)}));
        const concerns=gaps.filter(g=>Math.abs(g.at-t)<1e-8);
        if(t>0&&t<1&&deck.formulas?.length)concerns.push(...await p.evaluate(mathRisks));
        for(const item of concerns)risks.push({...item,scene:i+1,step:j+1,t,file});
        for(const {rule,reasons,order} of observed){
          if(!reasons.length)continue;
          if(Math.abs(t-(rule.at??1))<1e-8)for(const reason of reasons)flags.push('expect '+rule.target+': '+reason);
          if(order?.targetAt!=null&&!order.passed&&Math.abs(t-order.targetAt)<1e-8&&order.targetAt!==(rule.at??1))
            flags.push('expect '+rule.target+': inspect first appearance before '+order.after);
        }
        // Only crossings inside a moving phrase or equation can be incidental.
        // Keep the evidence and recheck both sides, bounded by the nearest stops.
        const notes=[];
        const crossings=flags.filter(msg=>/^(overlapping words|crossing terms):/.test(msg));
        if(crossings.length&&midpoints&&step.duration&&!stops.includes(t)){
          const nearby=new Set(),delta=140/step.duration;
          try{
            for(const side of [Math.max(stops[seg-1]??0,t-delta),Math.min(stops[seg],t+delta)]){
              await p.evaluate(v=>window.motionDeck.seek(v),side);
              for(const msg of await p.evaluate(screenChecks,{t:side}))nearby.add(msg);
            }
          }finally{await p.evaluate(v=>window.motionDeck.seek(v),t)}
          for(const msg of crossings)if(!nearby.has(msg))notes.push(msg);
        }
        const buffer=await p.locator('#stage').screenshot({path:join(root,file)});
        frames.push({file,scene:i+1,step:j+1,t,flags:flags.filter(msg=>!notes.includes(msg)),...(notes.length?{notes}:{})});
        sheets.push([file,buffer]);
        if(baseline){
          await baseline.evaluate(({i,j,t})=>{
            const api=window.motionDeck;
            api.go(i,j);
            if(t!==1)api.seek(t);
            if(api.sceneIndex!==i||api.stepIndex!==j||api.progress!==t)
              throw Error('No matching comparison frame at '+(i+1)+'.'+(j+1)+' / '+t);
          },{i,j,t});
          const label=' · '+(i+1)+'.'+(j+1)+' · '+Number((100*t).toFixed(3))+'%';
          pairs.push(['Before'+label,await baseline.locator('#stage').screenshot()],['Current'+label,buffer]);
        }
      }
    }
    const page=await browser.newPage();
    const film=[];
    for(const b of boundaries.filter(b=>b.sceneChange)){
      const idx=frames.findIndex(f=>f.scene===b.scene);
      const shots=frames.filter(f=>f.scene===b.scene&&f.step===1);
      const end=idx+shots.length-1;
      const mid=shots.reduce((a,f)=>Math.abs(f.t-.5)<Math.abs(a.t-.5)?f:a);
      let origin=sheets[idx-1];
      if(!origin){
        const i=b.scene-2,j=scenes[i].steps.length-1;
        await p.evaluate(({i,j})=>motionDeck.go(i,j),{i,j});
        origin=['Previous · '+(i+1)+'.'+(j+1),await p.locator('#stage').screenshot()];
      }
      film.push(origin,shots.length>1?sheets[frames.indexOf(mid)]:[b.kind==='cut'?'CUT':'endpoints only',sheets[end][1]],sheets[end]);
    }
    const attention=[];
    const highlights=new Set(risks.map(r=>r.file));
    for(const f of frames)if(f.flags.some(flag=>flag.startsWith('expect ')))highlights.add(f.file);
    for(const [k,f] of frames.entries())if(highlights.has(f.file)){
      // Context matters for both a calculation and a change of chapter.
      attention.push(sheets[Math.max(0,k-1)],sheets[k],sheets[Math.min(k+1,sheets.length-1)]);
    }
    for(const [name,images,cols=3] of [['sheet',sheets],['bridges',film],['attention',attention],['compare',pairs,2]])for(let k=0;k<images.length;k+=cols*3){
      const subset=images.slice(k,k+cols*3);
      await page.setViewportSize({width:cols*524,height:Math.ceil(subset.length/cols)*322});
      await page.setContent('<style>body{margin:0;display:grid;grid-template-columns:repeat('+cols+',524px);background:#19232e}figure{margin:0;padding:4px;color:#e1ebf5;font:13px/22px monospace}img{display:block;width:516px;height:291px;object-fit:contain}</style>'+
        subset.map(([file,b])=>'<figure><img src="data:image/png;base64,'+b.toString('base64')+'">'+file+'</figure>').join(''));
      await page.screenshot({path:join(root,name+'-'+(1+k/(cols*3))+'.png')});
    }
    return {...data,viewport,midpoints,only,compare,checks,measurements:peaks(checks),risks,errors,boundaries,frames};
  }finally{await browser.close()}
}
