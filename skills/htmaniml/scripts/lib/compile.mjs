import { readFileSync } from 'node:fs';
import { compileAppearance } from './appearance.mjs';
import { imageCompiler, fontFiles } from './media.mjs';
import { poolInstances } from './instances.mjs';
import * as staging from './staging.mjs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { threeCore, fromThree } from './three.mjs';
import * as space from './space.mjs';
import * as shapes from './shapes.mjs';
import { mathCompiler } from './math.mjs';
import * as primitives from './primitives.mjs';
import { bindingCompiler, expr } from './bindings.mjs';

import { fail, localizedText, color } from './validation.mjs';
import { compileScenes } from './compile-scenes.mjs';
import { compileTransitions } from './compile-transitions.mjs';
const defaults = {
  bg: '#090f19',
  ink: '#f1f5fa',
  muted: '#9cacc0',
  accent: '#54d8fd',
  accent2: '#ffbe72',
  line: '#344660',
  surface: '#132238',
  font: 'Inter, "Helvetica Neue", Arial, "Noto Sans KR", "Apple SD Gothic Neo", sans-serif',
  mono: '"SFMono-Regular", Consolas, "Liberation Mono", monospace',
};

export function normalize(source, langOverride) {
  if (!source || !Array.isArray(source.scenes) || !source.scenes.length)
    fail('deck', 'provide a nonempty scenes array');
  if (source.carryParams !== undefined)
    fail('deck', 'set carryParams on the first step of the arriving scene');
  const lang = langOverride || source.lang || source.languages?.[0] || 'en';
  const languages = source.languages ?? [source.lang || 'en'];
  if (
    !Array.isArray(languages) ||
    !languages.includes(lang) ||
    new Set(languages).size !== languages.length ||
    languages.some((l) => typeof l !== 'string' || !/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(l))
  )
    fail('deck', 'invalid languages or default language');
  const theme = { ...defaults, ...source.theme };
  for (const k of Object.keys(theme)) {
    if (['font', 'mono'].includes(k)) {
      if (typeof theme[k] !== 'string') fail('theme', k + ' must be a font family');
    } else theme[k] = color(theme[k], {}, 'theme.' + k);
  }
  const appearance = compileAppearance(source.appearance, theme);
  const fonts = fontFiles(source.fonts ?? []);
  if (appearance && source.typography !== 'custom') {
    const face = fontFiles([
      {
        family: 'Manrope',
        src: new URL('../../assets/manrope-variable-latin.woff2', import.meta.url),
        weight: [200, 800],
      },
    ])[0];
    face.license = readFileSync(new URL('../../assets/manrope-OFL.txt', import.meta.url), 'utf8');
    fonts.push(face);
    theme.font = 'Manrope, ' + theme.font;
  }
  const title = localizedText(source.title, languages, 'deck title');
  const bindings = bindingCompiler(languages, (v, where) => color(v, theme, where));
  const resources = {
    math: mathCompiler(),
    space: space.sceneCompiler(),
    inlineMath: source.inlineMath,
    rich: new Set(),
    media: imageCompiler(),
  };

  const scenes = compileScenes(source, languages, theme, bindings, resources);
  const { frames, fields } = compileTransitions(scenes, resources.space.meshes);
  const batches = poolInstances(frames, resources.space.batches);
  for (const f of frames) for (const n of f.nodes) if (resources.rich.has(n.id)) n.rich = true;
  const images = resources.media.images,
    textures = resources.space.textures;
  return {
    title,
    lang,
    languages,
    theme,
    scenes,
    ...(bindings.programs.length ? { programs: bindings.programs } : {}),
    ...(bindings.tables.length ? { bindingTables: bindings.tables } : {}),
    ...(appearance ? { appearance } : {}),
    ...(fonts.length ? { fonts } : {}),
    ...(images.length ? { images } : {}),
    ...(textures.length ? { textures } : {}),
    ...(batches.length ? { batches } : {}),
    formulas: resources.math.formulas,
    meshes: resources.space.meshes,
    ...(fields.length ? { fields } : {}),
  };
}

export async function readDeck(filename, lang) {
  const m = await import(pathToFileURL(resolve(filename)).href);
  const raw =
    typeof m.default === 'function'
      ? await m.default({
          ...shapes,
          ...primitives,
          ...space,
          ...staging,
          expr,
          fromThree,
          get THREE() {
            return threeCore();
          },
        })
      : m.default;
  return normalize(raw, lang);
}
