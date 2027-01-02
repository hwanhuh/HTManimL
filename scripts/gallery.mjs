// Take clean detail views of the actual decks. No extra assets in the player.
import {chromium} from 'playwright';
import {withGalleryIcon} from './gallery/icon.mjs';
import {createHash} from 'node:crypto';
import {copyFile,mkdir,readFile,writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {mathCompiler} from '../skills/htmaniml/scripts/lib/math.mjs';
import {prompts, references} from './gallery/prompts.mjs';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));

const entries=[
  // slug, title, category, scene, step, center x/y, framing width, visible layers, optional time
  ['gaussian-splatting','3D Gaussian splatting','Geometry',0,0,1118,429,1430,/^slab\d$/],
  ['fourier-drawing','Drawing with Fourier series','Math',0,0,585,450,1550,/^(plumage|orbit|arm|pivot|origin|haze|ink|nib)/],
  ['rainbow','Why 42°? The primary rainbow','Optics',0,0,1031,433,1134,/^(sky-(base|haze|dawn|cloud|inner)|bow-|land-)/],
  ['jazz-modes','Modal interchange in jazz','Music',5,2,800,502,1530,/^(piano-(case|key-|note-)|v-|voice-|prog-\d-symbol)/],
  ['quad-remesh','Quad remeshing','Geometry',0,1,1124,287,988,/^(quadPhoto|armGuide|armTip|armFocus)$/],
  ['flow-matching','Flow matching','Math',0,0,1103,442,1515,/^(source|goal|stream|phase|sampleRoute|bead)/],
  ['fusion-story','From three kernels to one','Systems',2,0,558,491,1085,/^(op-|load-|store-|bypass-|envelope|dispatch-|launch-|memory|formula|register|read-|write-)/],
  ['bf16-triton','BF16 packing and Triton decode','Systems',2,2,901,460,1250,/^(tag|lo\d|hi\d|return\d)/],
  ['flash-attention','FlashAttention','Systems',0,0,1155,402,1275,/^(s-cell|p-cell|drop)/],
  ['gwn','Generalized winding numbers','Geometry',5,2,418,479,1110,/^sphere-view/],
  ['wave-field','A vector field on water','Geometry',0,0,582,449,1150,/^water$/],
  ['fractions','Adding fractions','Math',0,1,800,470,1230,/^(left|plus|right|result|arrow-.*)$/,.75],
  ['tracking','Tracking a moving subject','Optics',0,1,800,507,1550,/^(live-|poses-|live$|poses$|divider$)(?!label)/,.50],
  ['tangency','A moving tangent','Geometry',0,2,555,475,1000,/^(diameter|arc|spoke|center|origin|square|rim-|label)/,.25],
  ['descent','Gradient descent','Math',2,1,1094,404,1190,/^graph$/],
  ['morph','Mesh morphing','Geometry',1,0,1135,451,1300,/^(model|orbit|tick)/],
  ['conics','Conic sections','Math',3,3,435,515,1310,/^(area|half|asymptote|line-name|AB|AF|BF|AH|right-|bisect-|pt-|label-|side-|[abh][hf]-val)/],
  ['dolly','The dolly zoom','Optics',0,0,1025,444,1050,/^studio$/],
  ['spatial','Sparse 3D attention','Systems',0,0,800,449,1580,/^[AB]-?\d/],
  ['kernel-fusion','One kernel, two reads','Systems',0,0,1130,428,1280,/^(source|trace|cap|read)/],
  // Still build the original talks and posters for bookmarks and downloads.
  ['wheel','The wagon-wheel effect','Optics',2,1,800,476,1580,/^(real-|near-|index|turn-)(?!which|value)/],
  ['shift','Softmax invariance','Math',0,2,795,456,1460,/^(?!@)/],
  ['hanoi','Towers of Hanoi','Algorithms',0,2,800,491,1640,/^(?!@)/,.53]
];
const unlisted=new Set(['wheel','shift','hanoi']);
const attr=value=>value.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const folder='scripts/gallery',asset='skills/htmaniml/assets';
await mkdir('dist/posters',{recursive:true});
const talk='dist/showcase/faster-inference-fewer-bytes.html';
const source='showcase/faster-inference-fewer-bytes.html';
if(existsSync(source)){
  await mkdir('dist/showcase',{recursive:true});
  await writeFile(talk,withGalleryIcon(await readFile(source,'utf8')));
}
const feature=existsSync(source)?await readFile(folder+'/feature.html','utf8'):'';
const repo=process.env.HTMANIML_PAGES==='1'?(process.env.GITHUB_REPOSITORY||''):'';
if(repo&&!/^[a-z0-9-]+\/[a-z0-9_.-]+$/i.test(repo))throw Error('Invalid repository name');
await copyFile(folder+'/mark.svg','dist/mark.svg');
// The wordmark and the splat mask must use the same font on the first
// frame. Inline its 24 KB face so offline WebKit needs no CORS preload.
const font=await readFile(asset+'/manrope-variable-latin.woff2','base64');
const css=await readFile(folder+'/gallery.css','utf8');
const styles=css.replace('url(manrope-variable-latin.woff2)','url(data:font/woff2;base64,'+font+')');
await writeFile('dist/gallery.css',styles);
for(const name of ['manrope-variable-latin.woff2','manrope-OFL.txt'])await copyFile(asset+'/'+name,'dist/'+name);

// Share the actual deck easing and TeX compiler. The gallery also runs on
// file: without loading ES modules or asking for a network connection.
const clock=(await readFile(asset+'/clock.mjs','utf8')).replace(/^export /gm,'');
const particles=(await readFile('examples/gaussian-splatting/cloud.mjs','utf8')).replace(/^export /gm,'');
const cloud=particles+'\n'+await readFile(folder+'/scatter.js','utf8');
const scene=await readFile(folder+'/construction.js','utf8');
const player=(await readFile(folder+'/gallery.js','utf8'))
  .replace('// @motion-runtime',()=>clock).replace('// @cloud',()=>cloud)
  .replace('// @construction',()=>scene);
await writeFile('dist/gallery.js',player);
const math=mathCompiler();
function markup(spec){
  if(typeof spec==='string')return spec;
  const [tag,props,children]=spec;
  return '<'+tag+Object.entries(props).map(([k,v])=>' '+k+'="'+v+'"').join('')+'>'+
    children.map(markup).join('')+'</'+tag+'>';
}
function formula(tex){
  const f=math.formulas[math.compile(tex,true,'gallery')];
  const [x,y,w,h]=f.box;
  return '<g class="math" data-width="'+w+'"><g transform="translate('+(-x-w/2)+' '+(-y-h/2)+')">'+
    f.parts.map(markup).join('')+'</g></g>';
}
const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader']});
const cards=[];
try{
  const p=await browser.newPage({viewport:{width:1600,height:1000},reducedMotion:'reduce'});
  for(const [slug,title,category,i,j,x,y,w,layers,time] of entries){
    let steps;
    for(const mode of ['light','dark']){
      const url=pathToFileURL(resolve('dist/'+slug+'.html'));
      url.searchParams.set('theme',mode);
      await p.goto(url.href);
      steps=await p.evaluate(async ({i,j,x,y,w,layers,time,mode})=>{
        await window.motionDeckReady;
        await document.fonts.ready;
        if(motionDeck.lang!=='en'||motionDeck.theme!==mode)throw Error('Unexpected example defaults');
        motionDeck.go(i,j);
        if(time!=null)motionDeck.seek(time);
        const stage=document.getElementById('stage'),pattern=new RegExp(layers);
        const marks=[...stage.querySelectorAll('[data-id]')];
        if(!marks.some(m=>pattern.test(m.dataset.id)))throw Error('Empty poster');
        for(const mark of marks)if(!pattern.test(mark.dataset.id))mark.style.display='none';
        const card=document.createElement('div');
        Object.assign(card.style,{position:'fixed',inset:'0 auto auto 0',width:'900px',height:'490px',
          overflow:'hidden',background:mode==='light'?'#f1f4f4':'#191d23'});
        const scale=900/w;
        Object.assign(stage.style,{position:'absolute',width:'1600px',height:'900px',background:'transparent',
          transformOrigin:'0 0',transform:'scale('+scale+')',left:450-x*scale+'px',top:245-y*scale+'px'});
        document.body.append(card);card.append(stage);
        document.getElementById('deckPlayer').remove();
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        return JSON.parse(document.getElementById('motion-data').textContent).scenes.flatMap(s=>s.steps).length;
      },{i,j,x,y,w,layers:layers.source,time,mode});
      await p.screenshot({path:'dist/posters/'+slug+'-'+mode+'.png',clip:{x:0,y:0,width:900,height:490}});
    }
    if(unlisted.has(slug))continue;
    const prompt=prompts[slug], reference=references[slug];
    if(!prompt?.trim())throw Error('Missing gallery prompt for '+slug);
    const sourcePath=existsSync('examples/'+slug+'.mjs')?'examples/'+slug+'.mjs':'skills/htmaniml/examples/'+slug+'.mjs';
    if(!existsSync(sourcePath))throw Error('Missing author source for '+slug);
    const credit=slug==='conics'
      ? `<a class="problem-source" href="${attr(reference)}" target="_blank" rel="noopener noreferrer" title="KICE · 2027 Korean CSAT, Geometry Q29 (PDF)" aria-label="Original problem from the Korea Institute for Curriculum and Evaluation, 2027 Korean CSAT, Geometry question 29 (PDF)">2027 CSAT Q29 <em aria-hidden="true">↗</em></a>`
      : category;
    cards.push(`<article data-category="${category}"><a href="${slug}.html" data-talk>
      <div class="poster"><img data-poster="posters/${slug}-light.png" decoding="async" width="900" height="490" loading="${cards.length<3?'eager':'lazy'}" alt=""><span aria-hidden="true">↗</span></div>
      <h3>${title}</h3>
    </a><div class="card-meta"><p>${credit}<span class="step-count">${steps} steps</span></p>
      <span class="card-tools"><a class="save-talk" href="${slug}.html" download="${slug}.html" aria-label="Download ${attr(title)} as standalone HTML" title="Download standalone HTML">
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2v10m-4-4 4 4 4-4M3 13v4h14v-4"/></svg>HTML</a>
      <button id="prompt-${slug}" class="see-prompt" type="button" hidden aria-haspopup="dialog" aria-controls="prompt" aria-label="Prompt for ${attr(title)}"
        data-prompt="${attr(prompt)}" data-source="${sourcePath}"${reference?' data-reference="'+attr(reference)+'"':''}>
        <svg aria-hidden="true" viewBox="0 0 20 20"><path d="M3 4.5 9 10l-6 5.5M10 15.5h7"/></svg>Prompt</button></span>
    </div></article>`);
  }
  // This talk predates the engine and runs its own bilingual player.
  if(feature){
    await p.setViewportSize({width:960,height:540});
    await p.goto(pathToFileURL(resolve(talk)).href);
    await p.waitForSelector('#stage[data-fitted]');
    await p.evaluate(async()=>{
      await document.fonts.ready;
      document.getElementById('navigation').style.display='none';
      window.deck.go(0,true);
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    });
    await p.screenshot({path:'dist/posters/conference.png'});
  }
}finally{await browser.close()}
const template=withGalleryIcon(await readFile(folder+'/index.html','utf8')).replace(/<!-- math (.*?) -->/g,(_,tex)=>formula(tex));
const version=JSON.parse(await readFile('package.json','utf8')).version;
const gallery=template.replace('<!-- examples -->',()=>cards.join('\n'))
  .replace('<!-- feature -->',()=>feature).replace('<!-- count -->',cards.length+Number(!!feature))
  .replace('class="install-link"',repo?'class="install-link"':'class="install-link" data-skill="../skills/htmaniml/"')
  .replaceAll('%%version%%',version)
  .replaceAll('%%repo%%',repo || 'hwanhuh/HTManimL')
  .replace(/<img data-poster="[^"]+"[^>]*>/g,img=>img+'<noscript>'+img.replace('data-poster=','src=')+'</noscript>');
// A returning visitor must load the styles and opening code for this build.
// Leave the offline gallery's relative file paths intact.
const assetURL=(file,data)=>file+'?v='+createHash('sha256').update(data).digest('hex').slice(0,12);
await writeFile('dist/index.html',repo?gallery
  .replace('"gallery.css"','"'+assetURL('gallery.css',styles)+'"')
  .replace('"gallery.js"','"'+assetURL('gallery.js',player)+'"'):gallery);

// Keep the article and clip available both in a checkout and under a Pages base path.
await mkdir('dist/docs',{recursive:true});
for(const slug of ['fusion','rainbow','jazz']){
  for(const ext of ['js','mp4'])await copyFile('docs/'+slug+'.'+ext,'dist/docs/'+slug+'.'+ext);
  const article=withGalleryIcon(await readFile('docs/'+slug+'.html','utf8'));
  await writeFile('dist/docs/'+slug+'.html',article.replaceAll('../examples/','../')
    .replaceAll('../scripts/gallery/','../').replaceAll('../skills/htmaniml/assets/','../'));
}

// Materialize the optional offline checkout with the same controls as Pages.
if(process.argv.includes('--sync-examples')){
  await mkdir('docs/posters',{recursive:true});
  for(const [name] of entries){
    await copyFile('dist/'+name+'.html','examples/'+name+'.html');
    for(const mode of ['light','dark']){
      const poster='posters/'+name+'-'+mode+'.png';
      await copyFile('dist/'+poster,'docs/'+poster);
    }
  }
  if(feature)await copyFile('dist/posters/conference.png','docs/posters/conference.png');
  const entry=gallery
    .replace(/href="([\w-]+\.html)" download=/g,'href="examples/$1" download=')
    .replaceAll('"mark.svg"','"scripts/gallery/mark.svg"')
    .replace('data-skill="../skills/htmaniml/"','data-skill="skills/htmaniml/"')
    .replace(/(src|data-poster)="posters\//g,'$1="docs/posters/')
    .replace(/href="([\w-]+\.html(?:#[^"]*)?)" data-talk/g,'href="examples/$1" data-talk')
    .replace('<link rel="stylesheet" href="gallery.css">',()=>'<style>'+styles+'</style>')
    .replace('<script src="gallery.js"></script>',()=>'<script>'+player+'</script>');
  await writeFile('index.html','<!-- Generated by npm run examples. Edit scripts/gallery instead. -->\n'+entry);
}
