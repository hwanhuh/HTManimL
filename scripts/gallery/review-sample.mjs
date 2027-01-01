import { copyFile, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { review } from '../../skills/htmaniml/scripts/lib/review.mjs';

// Show two real browser frames from the current build. Keep the raw report
// private, since it contains the absolute file URLs used for local review.
export async function reviewSample() {
  const dir = await mkdtemp(join(tmpdir(), 'htmaniml-gallery-'));
  try {
    await review('dist/rainbow.html', dir, {
      lang: 'en',
      theme: 'light',
      only: '1.2',
      midpoints: true,
      scanLabels: true,
      strict: true,
    });
    const { checks, frames } = JSON.parse(await readFile(join(dir, 'report.json'), 'utf8'));
    const check = checks.find(({ rule }) => rule.target === 'sky-radius-label');
    if (!check?.order?.passed || check.order.after !== 'sky-radius' || check.measurement.actual !== 42) {
      throw Error('The rainbow review needs a 42° reading after the radius is drawn.');
    }
    const { evidenceAt, targetAt } = check.order;
    const before = frames.find((frame) => frame.t >= evidenceAt && frame.t < targetAt);
    const after = frames.find((frame) => frame.t === 1);
    if (!before || !after) throw Error('Missing browser frames on either side of the angle reveal.');
    const pair = [
      [before, 'radius', 'The radius is complete.'],
      [after, 'angle', 'The angle reads 42°.'],
    ];
    const markup = [];
    for (const [frame, id, caption] of pair) {
      const name = 'posters/review-' + id + '.png';
      await copyFile(join(dir, frame.file), 'dist/' + name);
      const seconds = ((frame.t * check.ms) / 1000).toFixed(2);
      markup.push(`<div class="review-frame"><img loading="lazy" src="${name}" alt="Rainbow diagram. ${caption}" width="1280" height="720">
        <p><time datetime="PT${seconds}S">${seconds} s</time>${caption}</p></div>`);
    }
    return markup.join('\n');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
