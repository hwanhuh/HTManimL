#!/usr/bin/env node
import {audit,printAudit} from './lib/continuity.mjs';
import {readDeck} from './lib/compile.mjs';
import {bundle} from './lib/bundle.mjs';
import {resolve,dirname} from 'node:path';
import {readFile,writeFile,mkdir} from 'node:fs/promises';

const version='1.2.2';
const usage=`htmaniml ${version}
  node deck.mjs doctor    (check Playwright and Chromium for review)
  node deck.mjs check deck.mjs [--strict]
  node deck.mjs build deck.mjs output.html [--lang en] [--strict] [--extension effects.js]
  node deck.mjs render talk.html|talk.mjs movie.mp4 [--help]
  node deck.mjs review output.html review-directory [--lang en] [--strict] [--midpoints]
       [--scan-labels] [--only SCENE[.STEP]] [--compare previous.html]
       [--theme light|dark] [--viewport WIDTHxHEIGHT] [--expect checks.json]
Source files and browser extensions are executable JavaScript. Only run sources you trust.`;

async function main(){
  const [command,...args]=process.argv.slice(2);
  if(!command||['--help','-h','help'].includes(command)){console.log(usage);return;}
  if(['--version','-v'].includes(command)){console.log(version);return;}
  if(command==='doctor'){
    if(args.length)throw Error(usage);
    const {checkReviewEnvironment}=await import('./lib/review.mjs');
    console.log(await checkReviewEnvironment());
    return;
  }
  if(command==='render'){
    const {render}=await import('./lib/render.mjs');
    return render(args);
  }
  const positional=[];let lang,theme,viewport,expect,only,compare,extension,midpoints=false,scanLabels=false,strict=false;
  for(let i=0;i<args.length;i++){
    if(args[i]==='--lang') {lang=args[++i];if(!lang)throw Error('missing language');}
    else if(args[i]==='--theme'){
      theme=args[++i];
      if(!['light','dark'].includes(theme))throw Error('choose --theme light or dark');
    }else if(args[i]==='--viewport'){
      const m=/^(\d+)x(\d+)$/.exec(args[++i]);
      if(!m)throw Error('use --viewport WIDTHxHEIGHT, for example 390x844');
      viewport={width:Number(m[1]),height:Number(m[2])};
    }else if(args[i]==='--extension'){
      if(command!=='build'||extension||!args[i+1]||args[i+1].startsWith('--')||!/[.]m?js$/i.test(args[i+1]))
        throw Error('Use --extension with one trusted local .js or .mjs file on build');
      extension=args[++i];
    }else if(args[i]==='--expect'){
      expect=args[++i];
      if(!expect||expect.startsWith('--'))throw Error('use --expect checks.json');
    }else if(args[i]==='--only'){
      only=args[++i];
      if(!only||only.startsWith('--'))throw Error('use --only SCENE or SCENE.STEP');
    }else if(args[i]==='--compare'){
      compare=args[++i];
      if(!compare||compare.startsWith('--'))throw Error('use --compare previous.html');
    }else if(args[i]==='--strict')strict=true;
    else if(args[i]==='--scan-labels')scanLabels=true;
    else if(args[i]==='--midpoints')midpoints=true;
    else if(args[i].startsWith('-'))throw Error('unknown flag '+args[i]);
    else positional.push(args[i]);
  }
  const [src,dest]=positional;
  if(!['check','build','review'].includes(command)||positional.length!==(command==='check'?1:2))throw Error(usage);
  if(command==='review'){
    const {review}=await import('./lib/review.mjs');
    return review(src,dest,{lang,midpoints,scanLabels,strict,theme,viewport,expect,only,compare});
  }
  if(!src.endsWith('.mjs')||midpoints||scanLabels||theme||viewport||expect||only||compare)throw Error(usage);
  const data=await readDeck(src,lang);
  const steps=data.scenes.flatMap(s=>s.steps);
  console.log(`${data.scenes.length} scenes, ${steps.length} steps, ${data.languages.join('/')}`);
  const expectations=steps.reduce((n,step)=>n+(step.expect?.length??0),0);
  if(expectations)console.log(expectations+' declared expectation(s). Run review --strict on the HTML to verify them.');
  printAudit(audit(data.scenes,data.programs),strict);
  if(command==='check')return;
  if(!/\.html?$/i.test(dest)||resolve(dest)===resolve(src))throw Error('choose a separate .html output file');
  const html=await bundle(data,{extension:extension&&await readFile(extension,'utf8')});
  await mkdir(dirname(resolve(dest)),{recursive:true});
  await writeFile(dest,html);
  console.log(`Wrote ${dest} (${Math.ceil(Buffer.byteLength(html)/1024)} KiB)`);
}
main().catch(err=>{console.error(err.stack||err.message);process.exitCode=1;});
