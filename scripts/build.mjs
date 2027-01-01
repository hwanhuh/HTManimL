import { withGalleryIcon } from './gallery/icon.mjs';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { exampleSources } from './example-files.mjs';
import { studies } from './studies.mjs';
import { fileURLToPath } from 'node:url';
import { readDeck } from '../skills/htmaniml/scripts/lib/compile.mjs';
import { bundle } from '../skills/htmaniml/scripts/lib/bundle.mjs';
import { review } from '../skills/htmaniml/scripts/lib/review.mjs';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
// Authoring studies have stable paths outside the presentation gallery.
await mkdir('dist/recipes', { recursive: true });
for (const name of Object.keys(studies)) {
  const deck = await readDeck('skills/htmaniml/references/recipes/' + name + '.mjs');
  await writeFile('dist/recipes/' + name + '.html', withGalleryIcon(await bundle(deck)));
}
for (const [name, source] of await exampleSources()) {
  const deck = await readDeck(source);
  const target = 'dist/' + name;
  const extension =
    name === 'jazz-modes.html' ? await readFile('examples/jazz-modes/listen.mjs', 'utf8') : undefined;
  await writeFile(target, withGalleryIcon(await bundle(deck, { extension })));
  const total = deck.scenes.reduce((count, scene) => count + scene.steps.length, 0);
  console.log(target, deck.scenes.length + ' scenes', total + ' steps', deck.languages.join('/'));
  if (process.argv.includes('--review')) {
    for (const lang of deck.languages) {
      await review(target, 'review/' + name.slice(0, -5) + '/' + lang, {
        lang,
        midpoints: true,
        strict: process.argv.includes('--strict'),
      });
    }
  }
}
