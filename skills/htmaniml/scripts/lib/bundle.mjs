import {readFile} from 'node:fs/promises';
const asset = name=>readFile(new URL('../../assets/'+name,import.meta.url),'utf8');
const escapeHTML=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');

// Load the optional embedded faces before measuring word tracks or link
// ports. A failed face still leaves the player usable on system fonts.
const start="installPlayer(data,createRenderer(document.getElementById('stage'),data),appearance);";
const withFonts=`window.motionDeckReady=Promise.all(data.fonts.map(async f=>{
  try{
    const face=new FontFace(f.family,'url('+f.data+')',{weight:f.weight,style:f.style});
    document.fonts.add(await face.load());
  }catch(e){console.error('Cannot load local font '+f.family,e.message)}
})).then(()=>{${start}return window.motionDeck});`;

export async function bundle(deck,{extension}={}) {
  // Keep the extension a separate browser module. Reject HTML delimiters
  // rather than silently rewriting authored JS literals or tagged templates.
  if(extension!==undefined&&(!extension.trim()||/<\/script|<!--/i.test(extension)))
    throw Error('Use nonempty browser JavaScript without raw </script or <!-- delimiters in the extension');
  const license=await asset('../LICENSE');
  // Inline the renderer fragments in the player's private scope for file:// playback.
  const [markup,css,player,...renderer]=await Promise.all([
    'player.html','player.css','player.js','render-text.js','render-routes.js',
    'render-tween.js','render-layers.js','render-dissolve.js','render.js'
  ].map(asset));
  const textures=deck.textures?.length?await asset('texture.js'):'';
  const space=deck.scenes.some(s=>s.steps.some(t=>[t,...(t.beats??[])].some(b=>b.nodes.some(n=>n.type==='view3d'))))?(await asset('projection.mjs')).replace(/^export /gm,'')+'\n'+(await asset('camera.js'))+'\n'+(await asset('space.js')):'';
  const glyphs=deck.batches?.length&&deck.scenes.some(s=>s.steps.some(t=>[t,...(t.beats??[])].some(
    b=>b.nodes.some(n=>n.objects?.some(o=>o.glyph)))))?await asset('glyphs.js'):'';
  const inspector=await asset('inspector.js');
  const clock=(await asset('clock.mjs')).replace(/^export /gm,'');
  const surface=deck.fields?.length?(await asset('surface.mjs')).replace(/^export /gm,''):'';
  const tracks=(await asset('tracks.mjs')).replace(/^export /gm,'');
  const bindings=deck.programs?.length?(await asset('bindings.mjs')).replace(/^export /gm,''):'';
  const layout=deck.scenes.some(s=>s.steps.some(t=>t.layout||t.beats?.some(b=>b.layout)))?await asset('layout.js'):'';
  const terms=deck.formulas?.length?await asset('terms.js'):'';
  const title=typeof deck.title==='string'?deck.title:deck.title[deck.lang];
  const data=JSON.stringify(deck).replaceAll('<','\\u003c');
  return `<!doctype html>
<html lang="${deck.lang}">
<head>
<meta charset="utf-8">
<!-- HTManimL player only. Presentation content and embedded media retain their own terms.
${license.trim()}
-->
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<title>${escapeHTML(title)}</title>
<style>${css}</style>
</head>
<body>
${markup}
<noscript>Open this presentation in a browser with JavaScript enabled.</noscript>
<script id="motion-data" type="application/json">${data}</script>
<script>
(() => {
'use strict';
${clock}
${surface}
${glyphs}
${textures}
${space}
${layout}
${terms}
${tracks}
${bindings}
${renderer.join('\n')}
${await asset('record.js')}
${deck.programs?.length?await asset('inspect-bindings.js'):''}
${inspector}
${await asset('appearance.js')}
${player}
const data=JSON.parse(document.getElementById('motion-data').textContent);
const appearance=appearanceFor(data);
${deck.fonts?.length?withFonts:start}
})();
</script>${extension?'\n<script type="module">\n'+extension+'\n</script>':''}
</body></html>
`;
}
