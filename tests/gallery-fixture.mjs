import {readFile} from 'node:fs/promises';

// Exercise the source gallery without rebuilding dist. Empty TeX groups keep
// the geometry anchors in place and cannot contribute to the pixel check.
export async function openGallery(page,search=''){
  const read=file=>readFile(file,'utf8');
  const source=file=>read('scripts/gallery/'+file);
  const html=(await source('index.html')).replace(/<!-- math .*? -->/g,'<g class="math" data-width="1000"></g>');
  const runtime=(await read('skills/htmaniml/assets/clock.mjs')).replace(/^export /gm,'');
  const particles=(await read('examples/gaussian-splatting/cloud.mjs')).replace(/^export /gm,'');
  const cloud=await source('scatter.js'),construction=await source('construction.js');
  const js=(await source('gallery.js')).replace('// @motion-runtime',()=>runtime)
    .replace('// @cloud',()=>particles+'\n'+cloud).replace('// @construction',()=>construction);
  // Use the same face for the launch logo and the jellyfish particle mask.
  const font=await readFile('skills/htmaniml/assets/manrope-variable-latin.woff2','base64');
  const css=(await source('gallery.css')).replace('url(manrope-variable-latin.woff2)',
    'url(data:font/woff2;base64,'+font+')');
  const files={'/index.html':['text/html',html],'/gallery.js':['text/javascript',js],'/gallery.css':['text/css',css],
    '/mark.svg':['image/svg+xml',await source('mark.svg')]};
  await page.route('**/*',route=>{
    const file=files[new URL(route.request().url()).pathname];
    return file?route.fulfill({contentType:file[0],body:file[1]}):route.abort();
  });
  await page.goto('https://gallery.test/index.html'+search);
  await page.waitForSelector('.playhead[aria-valuetext]');
}
