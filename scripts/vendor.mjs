import {build} from 'esbuild';
import {copyFile} from 'node:fs/promises';
const output='skills/htmaniml/scripts/vendor/';
const result=await build({metafile:true,
  entryPoints:['scripts/tex-engine.mjs'],outfile:output+'mathjax.cjs',
  platform:'node',format:'cjs',target:'node20',bundle:true,minify:true,
  banner:{js:'/* MathJax, mathjax-newcm-font and mathjax-tex-font 4.1.3. Copyright MathJax Consortium. Apache-2.0, see MathJax-LICENSE. Bundled and minified for HTManimL. */'}
});
await copyFile('node_modules/@mathjax/src/LICENSE',output+'MathJax-LICENSE');
console.log([...new Set(Object.keys(result.metafile.inputs).map(p=>p.split("/").slice(0,3).join("/")))]);

await build({
  entryPoints:['node_modules/three/build/three.core.js'],outfile:output+'three.cjs',
  platform:'node',format:'cjs',target:'node20',bundle:true,minify:true,
  banner:{js:'/* Three.js core r188, copyright 2010-2026 three.js authors. MIT, see Three-LICENSE. */'}
});
await copyFile('node_modules/three/LICENSE',output+'Three-LICENSE');
