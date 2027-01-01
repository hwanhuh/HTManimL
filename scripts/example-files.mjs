import { readdir } from 'node:fs/promises';

// Both sets of editable talks share a single filename namespace on Pages.
export async function exampleSources() {
  const talks = new Map();
  for (const folder of ['examples', 'skills/htmaniml/examples']) {
    for (const name of (await readdir(folder)).sort()) {
      if (!name.endsWith('.mjs')) continue;
      const html = name.slice(0, -4) + '.html';
      const source = folder + '/' + name;
      if (talks.has(html)) throw Error(`Both ${talks.get(html)} and ${source} generate ${html}`);
      talks.set(html, source);
    }
  }
  if (!talks.size) throw Error('No example sources found');
  return talks;
}
