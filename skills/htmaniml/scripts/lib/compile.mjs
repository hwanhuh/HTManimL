import {readFileSync} from 'node:fs';
import {compileAppearance} from './appearance.mjs';
import {inlineRuns,imageCompiler,fontFiles} from './media.mjs';
import {poolInstances} from './instances.mjs';
import {compileTimeline,scoreFor} from './timeline.mjs';
import {compileExpectations} from './review-expect.mjs';
import {morphCompiler} from './correspondence.mjs';
import * as staging from './staging.mjs';
import {compileLayout} from './layout.mjs';
import {projectPoint} from '../../assets/projection.mjs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {threeCore,fromThree} from './three.mjs';
import * as space from './space.mjs';
import * as shapes from './shapes.mjs';
import {mathCompiler} from './math.mjs';
import * as primitives from './primitives.mjs';
import {bindingCompiler,expr} from './bindings.mjs';

const defaults = {
  bg:'#090f19',ink:'#f1f5fa',muted:'#9cacc0',accent:'#54d8fd',accent2:'#ffbe72',line:'#344660',surface:'#132238',
  font:'Inter, "Helvetica Neue", Arial, "Noto Sans KR", "Apple SD Gothic Neo", sans-serif',
  mono:'"SFMono-Regular", Consolas, "Liberation Mono", monospace'
};
const finite=Number.isFinite, pair=p=>Array.isArray(p)&&p.length===2&&p.every(finite);
const sideNames=['left','right','top','bottom','center'];
const fail=(where,msg)=>{ throw new Error(`${where}: ${msg}`); };
function localizedText(value,langs,where){
  if(typeof value==='number' && finite(value)) return String(value);
  if(typeof value==='string')return value;
  if(value && typeof value==='object' && langs.every(l=>typeof value[l]==='string'))return value;
  fail(where,'expected a string or all translations ('+langs.join(', ')+')');
}
function color(value,theme,where) {
  if(typeof value==='string' && value.startsWith('$')){
    if(!Object.hasOwn(theme,value.slice(1)))fail(where,'unknown theme token '+value+' (define it in theme or use a built-in token such as $accent)');
    value=theme[value.slice(1)];
  }
  if(value==='none'||/^#[a-f0-9]{6}$/i.test(value))return value;
  if(/^#[a-f0-9]{3}$/i.test(value))return value.replace(/([a-f0-9])/ig,'$1$1');
  fail(where,'use a theme token, #rgb, #rrggbb or "none", got '+String(value));
}
const required={image:['x','y','w','h'],view3d:['x','y','w','h'],math:['x','y'],rect:['x','y','w','h'],circle:['x','y','r'],text:['x','y'],line:['x1','y1','x2','y2'],path:[],polyline:[],link:[]};
function prepare(node,theme,langs,where,resources){
  if(!node || !Object.hasOwn(required,node.type))fail(where, 'unsupported shape '+node?.type);
  const {type,id}=node;
  if(typeof id!=='string'||!id.trim())fail(where,'each node needs a stable nonempty string id');
  const wire=['path','line','polyline','link'].includes(type);
  const n={opacity:1,angle:0,fill:wire?'none':['math','text'].includes(type)?'$ink':'$surface',
      stroke:wire&&(node.fill==null||node.fill==='none')?'$accent':'none',strokeWidth:wire?3:1.5,...node};
  if(n.group!=null&&(typeof n.group!=='string'||!n.group))fail(where,'invalid group name');
  if(n.fixed!=null&&typeof n.fixed!=='boolean')fail(where,'fixed must be boolean');
  if(n.draw!=null&&(!['polyline','link'].includes(type)||!finite(n.draw)||n.draw<0||n.draw>1))
    fail(where,'draw requires a polyline or link and a fraction from 0 to 1');
  if(n.pin!=null||n.follow!=null){
    if(!['circle','text','math'].includes(type)||n.pin&&n.follow)fail(where,'pin or follow a circle, text or formula');
    if(!pair(n.offset??[0,0]))fail(where,'invalid offset');
  }
  if(n.termFrom!=null&&type!=='math')fail(where,'termFrom requires a math node');
  if(n.hiddenTerms!=null&&type!=='math')fail(where,'hiddenTerms requires a math node');
  if((n.sourceTerm!=null||n.targetTerm!=null)&&type!=='link')fail(where,'sourceTerm and targetTerm require a link');
  if(type==='rect')n.rx??=0;
  if(type==='image'){
    if(!(n.w>0&&n.h>0)||!n.alt)fail(where,'image needs positive bounds and alt text');
    n.alt=localizedText(n.alt,langs,where);
    n.image=resources.media.compile(n.src,where);delete n.src;
  }
  if(type==='view3d'){
    resources.space.prepare(n,where,v=>color(v,theme,where));
  }
  if(type==='text'){
    if(n.matchWords!=null&&typeof n.matchWords!=='boolean')fail(where,'matchWords must be boolean');
    if(Object.hasOwn(n,'number')){
      n.precision??=0;
      if(!finite(n.number))fail(where,'numberText needs a finite number');
      if(n.increment!=null&&(!finite(n.increment)||n.increment<=0||Math.abs(n.number/n.increment-Math.round(n.number/n.increment))>1e-7))
        fail(where,'numberText increment must be positive and divide the endpoint');
      if(!Number.isInteger(n.precision)||n.precision<0||n.precision>10)fail(where,'numberText needs a finite number and precision 0–10');
      n.prefix=localizedText(n.prefix??'',langs,where);
      n.suffix=localizedText(n.suffix??'',langs,where);
      const tr=(v,l)=>typeof v==='string'?v:v[l];
      n.value=Object.fromEntries(langs.map(l=>[l,tr(n.prefix,l)+n.number.toFixed(n.precision)+tr(n.suffix,l)]));
    }
    n.value=localizedText(n.value,langs,where);
    if(n.bind?.text==null&&(n.inlineMath??resources.inlineMath)){
      let runs;
      if(n.number==null)runs=inlineRuns(n.value,langs,resources.math,where);
      else {
        // Keep the numeric slot mutable. Prefix and suffix each contain complete formulas.
        const pre=inlineRuns(n.prefix,langs,resources.math,where);
        const post=inlineRuns(n.suffix,langs,resources.math,where);
        const chunks=(runs,v,l)=>runs?.[l]??[typeof v==='string'?v:v[l]];
        if(pre||post)runs=Object.fromEntries(langs.map(l=>[l,pre?.[l]||post?.[l]
          ?[...chunks(pre,n.prefix,l),null,...chunks(post,n.suffix,l)]:null]));
      }
      if(runs){n.runs=runs;resources.rich.add(id)}
    }
    n.size??=28; n.weight??=500; n.font??='sans'; n.tracking??=0;
    n.lineHeight??=n.size*1.24; n.align??='start';
    if(!['start','middle','end'].includes(n.align))fail(where,'unknown text alignment');
    if(!(n.size>0) || !(n.lineHeight>0) || (n.maxWidth!=null && n.maxWidth<=0))fail(where,'invalid text dimensions');
  }
  if(type==='math'){
    if(n.morph!=null&&typeof n.morph!=='boolean'&&!['outline','groups'].includes(n.morph))fail(where,'morph must be boolean, groups or outline');
    n.value=localizedText(n.value,langs,where);
    n.align??='start'; n.size??=38; n.display??=true;
    if(!['start','middle','end'].includes(n.align)||!(n.size>0)||(n.maxWidth!=null && n.maxWidth<=0)||typeof n.display!=='boolean')
      fail(where,'invalid math size, display or alignment');
    n.formulas=Object.fromEntries(langs.map(lang=>[lang,resources.math.compile(
      typeof n.value==='string'?n.value:n.value[lang],n.display,where+' / '+lang)]));
    const names=langs.map(lang=>resources.math.formulas[n.formulas[lang]].terms??[]);
    if(names.some(row=>row.length!==names[0].length||row.some(name=>!names[0].includes(name))))
      fail(where,'use the same term names in every language');
    if(names[0].length)n.terms=names[0];
    else delete n.terms;
    if(n.hiddenTerms!=null&&(!Array.isArray(n.hiddenTerms)||n.hiddenTerms.some(name=>!names[0].includes(name))||
       new Set(n.hiddenTerms).size!==n.hiddenTerms.length))
      fail(where,'hiddenTerms must list distinct named terms in this formula');
  }
  if(type==='link'){
    for(const key of ['sourceAt','targetAt','bendAt']){
      n[key]??=.5;
      if(!finite(n[key])||n[key]<0||n[key]>1)fail(where,key+' must be a fraction');
    }
    n.sourceSide??='right'; n.targetSide??='left'; n.gap??=6; n.bend??='straight';
    if(!sideNames.includes(n.sourceSide)||!sideNames.includes(n.targetSide)||!['x','y','straight'].includes(n.bend))
      fail(where,'invalid link side or bend');
  }
  for(const field of required[type])if(!finite(n[field]))fail(where,field+' must be finite');
  for(const field of ['r','rx','w','h','size','weight','lineHeight','tracking','maxWidth','gap','angle','opacity','strokeWidth','span','delay']){
    if(n[field]!==undefined && !finite(n[field]))fail(where,field+' must be finite');
  }
  for(const field of ['r','rx','w','h','strokeWidth'])if(n[field]<0)fail(where,'negative '+field);
  if(n.opacity<0||n.opacity>1||n.delay<0||n.delay>=1||n.span<=0||n.span>1||(n.delay??0)+(n.span??0)>1.000001)
    fail(where,'invalid opacity or timing (delay + span must fit into 1)');
  for(const field of ['via','pivot'])if(n[field]!==undefined&&!pair(n[field]))fail(where,field+' must be a point [x,y]');
  if(type==='path'&&(typeof n.d!=='string'||!/^\s*[Mm]\s*[+\-.\d]/.test(n.d)||/NaN|Infinity|undefined/.test(n.d)))fail(where,'invalid SVG path');
  if(type==='polyline'&&(!Array.isArray(n.points)||n.points.length<2||!n.points.every(pair)))fail(where,'expected at least two [x,y] points');
  n.fill=color(n.fill,theme,where);n.stroke=color(n.stroke,theme,where);
  return n;
}
function header({bare,eyebrow,title,subtitle,caption}){
  if(bare)return [];
  const {text}=shapes;
  return [
    eyebrow&&text('@eyebrow',86,61,eyebrow,{size:20,weight:600,tracking:1.8,font:'mono',fill:'$accent',maxWidth:1428}),
    text('@title',84,127,title,{size:52,weight:720,tracking:-1.9,maxWidth:1432}),
    subtitle&&text('@subtitle',86,187,subtitle,{size:27,fill:'$muted',maxWidth:1428}),
    caption&&text('@caption',800,837,caption,{size:27,weight:500,align:'middle',maxWidth:1428})
  ].filter(Boolean);
}
export function normalize(source, langOverride) {
  if(!source||!Array.isArray(source.scenes)||!source.scenes.length)fail('deck','provide a nonempty scenes array');
  if(source.carryParams!==undefined)fail('deck','set carryParams on the first step of the arriving scene');
  const lang=langOverride||source.lang||source.languages?.[0]||'en';
  const languages=source.languages??[source.lang||'en'];
  if(!Array.isArray(languages)||!languages.includes(lang)||new Set(languages).size!==languages.length||
    languages.some(l=>typeof l!=='string'||!/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(l)))fail('deck','invalid languages or default language');
  const theme={...defaults,...source.theme};
  for(const k of Object.keys(theme)){
    if(['font','mono'].includes(k)) {if(typeof theme[k]!=='string')fail('theme',k+' must be a font family');}
    else theme[k]=color(theme[k],{},'theme.'+k);
  }
  const appearance=compileAppearance(source.appearance,theme);
  const fonts=fontFiles(source.fonts??[]);
  if(appearance&&source.typography!=='custom'){
    const face=fontFiles([{family:'Manrope',src:new URL('../../assets/manrope-variable-latin.woff2',import.meta.url),weight:[200,800]}])[0];
    face.license=readFileSync(new URL('../../assets/manrope-OFL.txt',import.meta.url),'utf8');
    fonts.push(face);
    theme.font='Manrope, '+theme.font;
  }
  const title=localizedText(source.title,languages,'deck title');
  const ids=new Set(), kinds=new Map(), bindings=bindingCompiler(languages,(v,where)=>color(v,theme,where));
  const resources={math:mathCompiler(),space:space.sceneCompiler(),inlineMath:source.inlineMath,
    rich:new Set(),media:imageCompiler()};
  const scenes=source.scenes.map((scene,i)=>{
    const id=scene.id??'scene-'+(i+1);
    if(scene.carryParams!==undefined)fail(id,'set carryParams on the first step of the arriving scene');
    if(typeof id!=='string'||!id||ids.has(id))fail('deck','invalid or duplicate scene id '+id);
    ids.add(id);
    const title=localizedText(scene.title,languages,id+' title');
    if(!Array.isArray(scene.steps)||!scene.steps.length)fail(id,'provide at least one step');
    const steps=scene.steps.map((step,j)=>{
      const label=id+' / step '+(j+1);
      const parts=step.beats??[];
      if(!Array.isArray(parts)||(!i&&!j&&parts.length))fail(label,'beats require an array and a preceding step');
      if(parts.length&&!(step.duration??scene.duration??source.duration??850))fail(label,'0 ms cut cannot have beats');
      let last=0;
      const beats=parts.map((beat,k)=>{
        const where=label+' / beat '+(k+1);
        if(!finite(beat?.at)||beat.at<=last||beat.at>=1)fail(where,'at must increase strictly between 0 and 1');
        if(beat.duration!=null||beat.beats!=null)fail(where,'set duration and beats only on the parent step');
        if(beat.expect!==undefined)fail(where,'set expect on the parent step using whole-click fractions');
        if(beat.carryParams!==undefined)fail(where,'set carryParams on the parent step');
        last=beat.at;
        return {...frame({...step,...beat,timeline:beat.timeline,nodes:beat.nodes},where),at:last};
      });
      const result={...frame(step,label),...(beats.length?{beats}:{})};
      if(step.transition!=null||step.transitionReason!=null){
        if(step.transition!=='dissolve'||(!i&&!j)||!result.duration||parts.length||step.timeline)
          fail(label,'transition requires a positive-duration dissolve with a preceding step and no timeline or beats');
        if(typeof step.transitionReason!=='string'||!step.transitionReason.trim())
          fail(label,'give a transitionReason for changing the subject');
        result.transition='dissolve';
        result.transitionReason=step.transitionReason;
      }
      if(step.carryParams!==undefined){
        if(!i||j||!result.duration||result.transition)
          fail(label,'carryParams needs an animated first step of a later scene without a cut or dissolve');
        const names=Array.isArray(step.carryParams)?[...step.carryParams]:[];
        if(!names.length||names.some(k=>typeof k!=='string'||!k)||new Set(names).size!==names.length)
          fail(label,'carryParams must be a nonempty array of distinct parameter names');
        // Only the first segment of a click crosses the scene boundary.
        (beats[0]??result).carryParams=names;
      }
      if(step.captionAt!=null){
        if(!finite(step.captionAt)||step.captionAt<0||step.captionAt>=1||!result.duration||(!i&&!j)||
            !result.nodes.some(n=>n.id==='@caption'))fail(label,'captionAt needs an arriving caption and a fraction in [0,1)');
        const conflict=parts.findIndex(b=>b.caption!=null||b.captionAt!=null);
        if(conflict>=0)fail(label,'beat '+(conflict+1)+' conflicts with captionAt. Keep only the arriving step caption, or remove captionAt to use beat captions.');
        result.captionAt=step.captionAt;
      }
      if(step.expect!==undefined)result.expect=compileExpectations(step.expect,result,{where:label,languages,initial:!i&&!j});
      return result;
    });
    function frame(step,where){
      const bare=step.bare??scene.bare??false;
      const duration=step.duration??scene.duration??source.duration??850;
      const ease=step.ease??scene.ease??source.ease??'smooth';
      if(!finite(duration)||duration<0||!['linear','smooth','cubic','in','out'].includes(ease))fail(where,'invalid duration or ease');
      const copy={bare,...(step.timeline!=null?{timeline:step.timeline}:{})};
      if(step.cutReason!=null){
        if(duration||typeof step.cutReason!=='string'||!step.cutReason.trim())fail(where,'cutReason requires a 0 ms cut and an explanation');
        copy.cutReason=step.cutReason;
      }
      if(step.camera2d!=null){
        const {center=[800,450],zoom=1,anchor=[800,450],viewport}=step.camera2d;
        if(!pair(center)||!pair(anchor)||!finite(zoom)||zoom<=0)fail(where,'invalid camera2d');
        copy.camera2d={center,zoom,anchor};
        if(viewport!==undefined){
          if(!Array.isArray(viewport)||viewport.length!==4||!Array.from(viewport).every(finite))
            fail(where,'camera2d.viewport needs [x,y,width,height]');
          const [x,y,w,h]=viewport;
          if(x<0||y<0||w<=0||h<=0||x+w>1600||y+h>900)
            fail(where,'camera2d.viewport needs positive bounds inside the stage');
          copy.camera2d.viewport=viewport;
        }
      }
      for(const k of ['title','eyebrow','subtitle','caption'])
        copy[k]=localizedText(step[k]??scene[k]??'',languages,where+' '+k);
      if(!Array.isArray(step.nodes))fail(where,'expected nodes array');
      const nodes=step.nodes.flat(Infinity).filter(n=>n!==false&&n!=null);
      if(nodes.some(n=>String(n.id).startsWith('@')))fail(where,'ids starting with @ are reserved');
      const bound=bindings.compile(scene,step,nodes,where,copy);
      if(copy.program!=null)copy.bindingScene=i;
      const prepared=[...bound,...header(copy)].map(n=>prepare(n,theme,languages,where+' / '+n?.id,resources));
      const index=new Map();
      for(const n of prepared){
        if(index.has(n.id))fail(where,'duplicate node id '+n.id);
        if(kinds.has(n.id)&&kinds.get(n.id)!==n.type)fail(where,'node '+n.id+' changed type, assign a distinct ID');
        kinds.set(n.id,n.type);index.set(n.id,n);
      }
      for(const n of prepared){
        if(n.readout!=null){
          const {view,property,points}=n.readout, panel=index.get(view);
          if(n.type!=='text'||n.number==null||panel?.type!=='view3d'||!['distance','fov','heightPercent'].includes(property))
            fail(where,'readout needs numberText, a view3d ID and distance, fov or heightPercent');
          if(property==='heightPercent'&&(!Array.isArray(points)||points.length!==2||
             points.some(p=>!Array.isArray(p)||p.length!==3||!p.every(finite))))
            fail(where,'heightPercent needs two world points');
        }
        if(n.pin?.math!=null){
          const parent=index.get(n.pin.math);
          if(n.pin.view!=null||parent?.type!=='math'||!parent.terms?.includes(n.pin.term))
            fail(where,'unknown math pin '+n.pin.math+' / '+n.pin.term+' on '+n.id);
        }else if(n.pin){
          const panel=index.get(n.pin.view);
          if(panel?.type!=='view3d')fail(where,'unknown pin viewport '+n.pin.view);
          let pt;
          try{pt=projectPoint(panel,n.pin.point,undefined,resources.space.meshes,resources.space.buffers)}
          catch(err){fail(where+' / '+n.id+' / pin',err.message)}
          if(!pt)fail(where,'pin outside camera depth range');
          const [dx,dy]=n.offset??[0,0];
          n.x=pt[0]+dx;n.y=pt[1]+dy;
        }
        if(n.follow!=null&&!['link','polyline'].includes(index.get(n.follow)?.type))fail(where,'unknown trace '+n.follow);
        const parent=index.get(n.pin?.view);
        if(parent){
          n.fixed??=parent.fixed??false;
          if(!!parent.fixed!==n.fixed)fail(where,'binding and target must share camera space');
        }
      }
      for(const n of prepared.filter(n=>n.type==='link')){
        for(const end of ['source','target']){
          const key=n[end],term=n[end+'Term'];
          if(!index.has(key))fail(where,'link '+n.id+' missing endpoint '+key);
          if(term!=null&&(index.get(key).type!=='math'||!index.get(key).terms?.includes(term)))
            fail(where,'link '+n.id+' unknown '+end+'Term '+term+' on '+key);
          if(!['rect','circle','text','math','image','view3d'].includes(index.get(key).type))fail(where,'link '+n.id+' expects rect, circle, math or text endpoints');
        }
      }
      const done=new Set(),busy=new Set();
      function validateRoute(n){
        if(done.has(n))return;
        if(busy.has(n))fail(where,'cyclic link or follow at '+n.id);
        busy.add(n);
        if(n.pin?.math!=null){
          const parent=index.get(n.pin.math);
          validateRoute(parent);
          n.fixed??=!!parent.fixed;
          if(!!parent.fixed!==n.fixed)fail(where,'binding and target must share camera space');
        }
        if(n.follow)validateRoute(index.get(n.follow));
        if(n.type==='link'){
          const ends=[index.get(n.source),index.get(n.target)];
          ends.forEach(validateRoute);
          n.fixed??=!!ends[0].fixed;
          if(ends.some(end=>!!end.fixed!==n.fixed))fail(where,'link and endpoints must share camera space');
        }
        if(n.follow){
          const trace=index.get(n.follow);
          n.fixed??=!!trace.fixed;
          if(!!trace.fixed!==n.fixed)fail(where,'binding and target must share camera space');
        }
        busy.delete(n);done.add(n);
      }
      prepared.forEach(validateRoute);
      const layout=compileLayout(prepared,where);
      if(layout)copy.layout=layout;
      return {duration,ease,...copy,nodes:prepared};
    }
    return {id,title,steps};
  });
  const geometry=morphCompiler(resources.space.meshes);
  let preceding;
  for(const scene of scenes)for(const [j,step] of scene.steps.entries()){
    let at=0;
    for(const pose of [...(step.beats??[]),step]){
      for(const name of pose.carryParams??[])
        if(!Object.hasOwn(preceding.params??{},name)||!Object.hasOwn(pose.params??{},name))
          fail(scene.id+' step '+(j+1),'carryParams needs input '+name+' in params on the previous step and the first arriving pose');
      if(pose.timeline)pose.timeline=compileTimeline(pose.timeline,preceding,pose,
        ((pose.at??1)-at)*step.duration,scene.id+' step '+(j+1));
      if(step.captionAt!=null&&pose.timeline?.tracks.some(row=>row.id==='@caption'))
        fail(scene.id,'use either captionAt or an @caption track. Remove the track to delay the final caption for the whole click.');
      at=pose.at;preceding=pose;
    }
    if(step.captionAt!=null||step.timeline||step.beats?.some(b=>b.timeline))step.score=scoreFor(step);
  }
  const frames=scenes.flatMap(s=>s.steps.flatMap(step=>[...(step.beats??[]),step]));
  const sets=frames.map(f=>new Set(f.nodes.map(n=>n.id)));
  frames.forEach((step,i)=>{
    const prior=new Map(frames[i-1]?.nodes.map(n=>[n.id,n]));
    // Both ends can contribute to an in-flight pin or camera handoff. Neither
    // can name an original triangle on a remeshed or switched surface.
    const anchored=new Map();
    for(const n of [...prior.values(),...step.nodes]){
      const point=n.type==='view3d'?n.camera.track:n.pin?.point;
      if(point?.triangle==null)continue;
      const view=n.type==='view3d'?n.id:n.pin.view;
      if(!anchored.has(view))anchored.set(view,new Set());
      anchored.get(view).add(point.object);
    }
    for(const n of step.nodes){
      if(n.termFrom!=null){
        const where='step '+(i+1)+' / '+n.id+' / termFrom';
        if(!i||!step.duration||step.transition==='dissolve'||n.morph===false)
          fail(where,'needs an animated previous math node');
        if(typeof n.termFrom!=='object'||Array.isArray(n.termFrom)||!Object.keys(n.termFrom).length)
          fail(where,'expected a map of destination term to previous term names');
        for(const [dest,from] of Object.entries(n.termFrom)){
          if(!n.terms?.includes(dest))fail(where,'unknown destination term '+dest);
          if(n.hiddenTerms?.includes(dest))fail(where,'hidden destination term '+dest);
          const refs=Array.isArray(from)?from:[from],seen=new Set();
          if(!refs.length)fail(where,'provide distinct source terms for '+dest);
          for(const ref of refs){
            const {math,term}=typeof ref==='string'?{math:n.id,term:ref}:ref??{};
            if(typeof math!=='string'||typeof term!=='string'||typeof ref==='object'&&
               Object.keys(ref).some(k=>k!=='math'&&k!=='term'))
              fail(where,'expected a source term name or {math,term} for '+dest);
            const source=prior.get(math),key=JSON.stringify([math,term]);
            if(seen.has(key))fail(where,'provide distinct source terms for '+dest);
            seen.add(key);
            if(source?.type!=='math')fail(where,'unknown source formula '+math+' in the preceding pose');
            if(!source.terms?.includes(term))fail(where,'unknown source term '+term+' on '+math+' for '+dest);
            if(source.hiddenTerms?.includes(term))fail(where,'hidden source term '+term+' on '+math);
            if(!!source.fixed!==!!n.fixed)fail(where,'source and destination must share camera space');
          }
        }
      }
      if(n.type==='view3d'&&prior.has(n.id)&&step.transition!=='dissolve'){
        const objects=new Map(prior.get(n.id).objects.map(o=>[o.id,o]));
        for(const o of n.objects){
          const old=objects.get(o.id);
          if(old&&(old.glyph||o.glyph)){
            if(step.duration&&(old.glyph!==o.glyph||old.count!==o.count))
              fail(n.id+' / '+o.id,'animated batches need matching kinds and row counts');
            continue;
          }
          if(!old||old.mesh===o.mesh)continue;
          if(step.duration&&anchored.get(n.id)?.has(o.id)&&o.morph!==true)
            fail(n.id+' / '+o.id,'a triangle point needs unchanged geometry or indexed morph:true');
          if(!o.morph)continue;
          if(o.morph!==true){
            if(old.texture!=null||o.texture!=null)fail(n.id+' / '+o.id,'UV textures and clipping require indexed morph:true');
            if(old.wireWidth||o.wireWidth)fail(n.id+' / '+o.id,'automatic remeshing changes wire connectivity. Use indexed morph:true or hide the wire first');
            o.correspondence=geometry.plan(old,o,n.id+' / '+o.id);
            continue;
          }
          const a=resources.space.meshes[old.mesh],b=resources.space.meshes[o.mesh];
          if(a.vertices.length!==b.vertices.length||a.indices.length!==b.indices.length||
             a.indices.some((idx,k)=>idx!==b.indices[k]))
            fail(n.id+' / '+o.id,'morph requires matching vertex order and triangle indices');
        }
      }
      if(n.enterFrom && !sets[i-1]?.has(n.id) && !sets[i-1]?.has(n.enterFrom))
        fail('step '+(i+1),'unknown enterFrom '+n.enterFrom+' for '+n.id);
      if(n.exitTo && !sets[i+1]?.has(n.id) && !sets[i+1]?.has(n.exitTo))
        fail('step '+(i+1),'unknown exitTo '+n.exitTo+' for '+n.id);
    }
  });
  const batches=poolInstances(frames,resources.space.batches);
  for(const f of frames)for(const n of f.nodes)if(resources.rich.has(n.id))n.rich=true;
  const images=resources.media.images,textures=resources.space.textures;
  return {title,lang,languages,theme,scenes,...(bindings.programs.length?{programs:bindings.programs}:{}),
    ...(bindings.tables.length?{bindingTables:bindings.tables}:{}),...(appearance?{appearance}:{}),...(fonts.length?{fonts}:{}),...(images.length?{images}:{}),...(textures.length?{textures}:{}),...(batches.length?{batches}:{}),formulas:resources.math.formulas,meshes:resources.space.meshes,...(geometry.fields.length?{fields:geometry.fields}:{})};
}
export async function readDeck(filename,lang){
  const m=await import(pathToFileURL(resolve(filename)).href);
  const raw=typeof m.default==='function'? await m.default({...shapes,...primitives,...space,...staging,expr,fromThree,get THREE(){return threeCore()}}):m.default;
  return normalize(raw,lang);
}
