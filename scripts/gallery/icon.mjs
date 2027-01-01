import { readFile } from 'node:fs/promises';

// A raster copy of mark.svg keeps the official examples recognizable in
// browsers without SVG tab icons, even after saving a single HTML file.
const png = await readFile(new URL('mark.png', import.meta.url), 'base64');
const icon = `<link rel="icon" type="image/png" sizes="64x64" href="data:image/png;base64,${png}">`;

export function withGalleryIcon(html) {
  const charset = '<meta charset="utf-8">';
  if (!html.includes(charset)) throw Error('Expected a UTF-8 HTML document');
  return html.replace(/<link rel="icon"[^>]*>/g, '').replace(charset, charset + '\n' + icon);
}
