import {readFile, readdir, mkdir, writeFile} from 'node:fs/promises';
import {studies} from './studies.mjs';
import {fileURLToPath} from 'node:url';
import {readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {review} from '../skills/htmaniml/scripts/lib/review.mjs';

process.chdir(fileURLToPath(new URL('..',import.meta.url)));
// Authoring studies have stable paths outside the presentation gallery.
await mkdir('dist/recipes',{recursive:true});
for(const name of Object.keys(studies)){
  const deck=await readDeck('skills/htmaniml/references/recipes/'+name+'.mjs');
  await writeFile('dist/recipes/'+name+'.html',await bundle(deck));
}
for(const folder of ['examples','skills/htmaniml/examples']){
  for (const name of (await readdir(folder)).sort().filter(f=>f.endsWith('.mjs'))){
    const slug=name.slice(0,-4);
    const deck=await readDeck(folder+'/'+name);
    const target='dist/'+slug+'.html';
    // Include the same listening module used by the score at author time.
    const extension=slug==='jazz-modes'?await readFile(folder+'/jazz-modes/listen.mjs','utf8'):undefined;
    await writeFile(target,await bundle(deck,{extension}));
    const total=deck.scenes.reduce((n,s)=>n+s.steps.length,0);
    console.log(target,deck.scenes.length+' scenes',total+' steps',deck.languages.join('/'));
    if(process.argv.includes('--review')){
      for(const lang of deck.languages)await review(target,'review/'+slug+'/'+lang,{lang,midpoints:true,strict:process.argv.includes('--strict')});
    }
  }
}
