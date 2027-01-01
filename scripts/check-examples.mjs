// Inspect pixels from the browser compositor. A populated SVG tree or a live
// WebGL context alone does not prove that the audience can see the picture.
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { exampleSources } from './example-files.mjs';

const output = process.argv[2] || 'review/examples';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
const results = [];
await mkdir(output, { recursive: true });

async function capture(file, theme, language, width, height) {
  const page = await browser.newPage({ viewport: { width, height }, offline: true, reducedMotion: 'reduce' });
  const tag = file.slice(0, -5) + '-' + theme + '-' + language;
  const fail = (message) => errors.push(tag + ': ' + message);
  page.on('pageerror', (error) => fail(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') fail(message.text());
  });
  page.on('requestfailed', (request) => fail(request.url().slice(0, 120)));
  try {
    const url = pathToFileURL(resolve('dist', file));
    url.search = new URLSearchParams({ theme, lang: language }).toString();
    await page.goto(url.href);
    await page.evaluate(async () => {
      await window.motionDeckReady;
      await document.fonts.ready;
    });
    const stage = page.locator('#stage');
    // Keep an opening frame and one frame inside a real transition. Step 1.2
    // is not universal, so find the next playable step in the exported data.
    const next = await page.evaluate(() => {
      const { scenes } = JSON.parse(document.getElementById('motion-data').textContent);
      return scenes
        .flatMap((scene, i) => scene.steps.map((step, j) => ({ i, j, ms: step.duration })))
        .find(({ i, j, ms }) => i + j > 0 && ms > 0);
    });
    if (!next) throw Error('Expected at least one timed transition');
    for (const frame of ['opening', 'transition']) {
      if (frame === 'transition')
        await page.evaluate(({ i, j }) => {
          window.motionDeck.go(i, j, 0.5);
        }, next);
      const { lang, mode, progress } = await page.evaluate(() => ({
        lang: window.motionDeck.lang,
        mode: window.motionDeck.theme,
        progress: window.motionDeck.progress,
      }));
      if (theme !== mode || lang !== language || (frame === 'transition' && progress !== 0.5))
        throw Error('Wrong language, theme or seek position');
      const started = performance.now();
      const png = await stage.screenshot({
        path: resolve(output, tag + '-' + frame + '.png'),
        timeout: 12000,
        scale: 'css',
      });
      const elapsed = Math.round(performance.now() - started);
      const visible = await page.evaluate(async (data) => {
        const image = new Image();
        image.src = 'data:image/png;base64,' + data;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 72;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let ink = 0;
        for (let i = 4; i < pixels.length; i += 4) {
          if (Math.max(...[0, 1, 2].map((c) => Math.abs(pixels[i + c] - pixels[c]))) > 24) ink++;
        }
        return ink;
      }, png.toString('base64'));
      if (visible < 12) fail(frame + ' appears blank');
      results.push({ file, theme, language, width, height, frame, elapsed, visible });
    }
  } catch (error) {
    fail(error.message);
  } finally {
    await page.close();
  }
}

try {
  for (const file of (await exampleSources()).keys()) {
    await capture(file, 'light', 'en', 1280, 820);
    await capture(file, 'dark', 'ko', 844, 390);
    console.log(
      file,
      results
        .filter((row) => row.file === file)
        .map((r) => r.elapsed + 'ms')
        .join(' '),
    );
  }
} finally {
  await browser.close();
  await writeFile(resolve(output, 'report.json'), JSON.stringify({ results, errors }, null, 2) + '\n');
}
if (errors.length) throw Error(errors.join('\n'));
console.log(`Captured ${results.length} frames with software GL, no script, network or console errors.`);
