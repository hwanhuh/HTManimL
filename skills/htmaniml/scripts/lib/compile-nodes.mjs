import { inlineRuns } from './media.mjs';
import { finite, pair, fail, localizedText, color } from './validation.mjs';
const sideNames = ['left', 'right', 'top', 'bottom', 'center'];
const requiredFields = {
  image: ['x', 'y', 'w', 'h'],
  view3d: ['x', 'y', 'w', 'h'],
  math: ['x', 'y'],
  rect: ['x', 'y', 'w', 'h'],
  circle: ['x', 'y', 'r'],
  text: ['x', 'y'],
  line: ['x1', 'y1', 'x2', 'y2'],
  path: [],
  polyline: [],
  link: [],
};

function prepareText(node, languages, where, resources) {
  if (node.matchWords != null && typeof node.matchWords !== 'boolean')
    fail(where, 'matchWords must be boolean');
  if (Object.hasOwn(node, 'number')) {
    node.precision ??= 0;
    if (!finite(node.number)) fail(where, 'numberText needs a finite number');
    if (
      node.increment != null &&
      (!finite(node.increment) ||
        node.increment <= 0 ||
        Math.abs(node.number / node.increment - Math.round(node.number / node.increment)) > 1e-7)
    )
      fail(where, 'numberText increment must be positive and divide the endpoint');
    if (!Number.isInteger(node.precision) || node.precision < 0 || node.precision > 10)
      fail(where, 'numberText needs a finite number and precision 0–10');
    node.prefix = localizedText(node.prefix ?? '', languages, where);
    node.suffix = localizedText(node.suffix ?? '', languages, where);
    const tr = (v, l) => (typeof v === 'string' ? v : v[l]);
    node.value = Object.fromEntries(
      languages.map((l) => [
        l,
        tr(node.prefix, l) + node.number.toFixed(node.precision) + tr(node.suffix, l),
      ]),
    );
  }
  node.value = localizedText(node.value, languages, where);
  if (node.bind?.text == null && (node.inlineMath ?? resources.inlineMath)) {
    let runs;
    if (node.number == null) runs = inlineRuns(node.value, languages, resources.math, where);
    else {
      // Keep the numeric slot mutable. Prefix and suffix each contain complete formulas.
      const pre = inlineRuns(node.prefix, languages, resources.math, where);
      const post = inlineRuns(node.suffix, languages, resources.math, where);
      const chunks = (runs, v, l) => runs?.[l] ?? [typeof v === 'string' ? v : v[l]];
      if (pre || post)
        runs = Object.fromEntries(
          languages.map((l) => [
            l,
            pre?.[l] || post?.[l]
              ? [...chunks(pre, node.prefix, l), null, ...chunks(post, node.suffix, l)]
              : null,
          ]),
        );
    }
    if (runs) {
      node.runs = runs;
      resources.rich.add(node.id);
    }
  }
  node.size ??= 28;
  node.weight ??= 500;
  node.font ??= 'sans';
  node.tracking ??= 0;
  node.lineHeight ??= node.size * 1.24;
  node.align ??= 'start';
  if (!['start', 'middle', 'end'].includes(node.align)) fail(where, 'unknown text alignment');
  if (!(node.size > 0) || !(node.lineHeight > 0) || (node.maxWidth != null && node.maxWidth <= 0))
    fail(where, 'invalid text dimensions');
}

function prepareFormula(node, languages, where, resources) {
  if (node.morph != null && typeof node.morph !== 'boolean' && !['outline', 'groups'].includes(node.morph))
    fail(where, 'morph must be boolean, groups or outline');
  node.value = localizedText(node.value, languages, where);
  node.align ??= 'start';
  node.size ??= 38;
  node.display ??= true;
  if (
    !['start', 'middle', 'end'].includes(node.align) ||
    !(node.size > 0) ||
    (node.maxWidth != null && node.maxWidth <= 0) ||
    typeof node.display !== 'boolean'
  )
    fail(where, 'invalid math size, display or alignment');
  node.formulas = Object.fromEntries(
    languages.map((lang) => [
      lang,
      resources.math.compile(
        typeof node.value === 'string' ? node.value : node.value[lang],
        node.display,
        where + ' / ' + lang,
      ),
    ]),
  );
  const names = languages.map((lang) => resources.math.formulas[node.formulas[lang]].terms ?? []);
  if (names.some((row) => row.length !== names[0].length || row.some((name) => !names[0].includes(name))))
    fail(where, 'use the same term names in every language');
  if (names[0].length) node.terms = names[0];
  else delete node.terms;
  if (
    node.hiddenTerms != null &&
    (!Array.isArray(node.hiddenTerms) ||
      node.hiddenTerms.some((name) => !names[0].includes(name)) ||
      new Set(node.hiddenTerms).size !== node.hiddenTerms.length)
  )
    fail(where, 'hiddenTerms must list distinct named terms in this formula');
}

function prepareLink(node, where) {
  for (const key of ['sourceAt', 'targetAt', 'bendAt']) {
    node[key] ??= 0.5;
    if (!finite(node[key]) || node[key] < 0 || node[key] > 1) fail(where, key + ' must be a fraction');
  }
  node.sourceSide ??= 'right';
  node.targetSide ??= 'left';
  node.gap ??= 6;
  node.bend ??= 'straight';
  if (
    !sideNames.includes(node.sourceSide) ||
    !sideNames.includes(node.targetSide) ||
    !['x', 'y', 'straight'].includes(node.bend)
  )
    fail(where, 'invalid link side or bend');
}

function validateGeometry(node, where) {
  const { type } = node;
  for (const field of requiredFields[type]) if (!finite(node[field])) fail(where, field + ' must be finite');
  for (const field of [
    'r',
    'rx',
    'w',
    'h',
    'size',
    'weight',
    'lineHeight',
    'tracking',
    'maxWidth',
    'gap',
    'angle',
    'opacity',
    'strokeWidth',
    'span',
    'delay',
  ]) {
    if (node[field] !== undefined && !finite(node[field])) fail(where, field + ' must be finite');
  }
  for (const field of ['r', 'rx', 'w', 'h', 'strokeWidth'])
    if (node[field] < 0) fail(where, 'negative ' + field);
  if (
    node.opacity < 0 ||
    node.opacity > 1 ||
    node.delay < 0 ||
    node.delay >= 1 ||
    node.span <= 0 ||
    node.span > 1 ||
    (node.delay ?? 0) + (node.span ?? 0) > 1.000001
  )
    fail(where, 'invalid opacity or timing (delay + span must fit into 1)');
  for (const field of ['via', 'pivot'])
    if (node[field] !== undefined && !pair(node[field])) fail(where, field + ' must be a point [x,y]');
  if (
    type === 'path' &&
    (typeof node.d !== 'string' ||
      !/^\s*[Mm]\s*[+\-.\d]/.test(node.d) ||
      /NaN|Infinity|undefined/.test(node.d))
  )
    fail(where, 'invalid SVG path');
  if (
    type === 'polyline' &&
    (!Array.isArray(node.points) || node.points.length < 2 || !node.points.every(pair))
  )
    fail(where, 'expected at least two [x,y] points');
}

export function prepareNode(input, theme, languages, where, resources) {
  if (!input || !Object.hasOwn(requiredFields, input.type)) fail(where, 'unsupported shape ' + input?.type);
  const { type, id } = input;
  if (typeof id !== 'string' || !id.trim()) fail(where, 'each node needs a stable nonempty string id');
  const wire = ['path', 'line', 'polyline', 'link'].includes(type);
  const node = {
    opacity: 1,
    angle: 0,
    fill: wire ? 'none' : ['math', 'text'].includes(type) ? '$ink' : '$surface',
    stroke: wire && (input.fill == null || input.fill === 'none') ? '$accent' : 'none',
    strokeWidth: wire ? 3 : 1.5,
    ...input,
  };
  if (node.group != null && (typeof node.group !== 'string' || !node.group))
    fail(where, 'invalid group name');
  if (node.fixed != null && typeof node.fixed !== 'boolean') fail(where, 'fixed must be boolean');
  if (
    node.draw != null &&
    (!['polyline', 'link'].includes(type) || !finite(node.draw) || node.draw < 0 || node.draw > 1)
  )
    fail(where, 'draw requires a polyline or link and a fraction from 0 to 1');
  if (node.pin != null || node.follow != null) {
    if (!['circle', 'text', 'math'].includes(type) || (node.pin && node.follow))
      fail(where, 'pin or follow a circle, text or formula');
    if (!pair(node.offset ?? [0, 0])) fail(where, 'invalid offset');
  }
  if (node.termFrom != null && type !== 'math') fail(where, 'termFrom requires a math node');
  if (node.hiddenTerms != null && type !== 'math') fail(where, 'hiddenTerms requires a math node');
  if ((node.sourceTerm != null || node.targetTerm != null) && type !== 'link')
    fail(where, 'sourceTerm and targetTerm require a link');
  if (type === 'rect') node.rx ??= 0;
  if (type === 'image') {
    if (!(node.w > 0 && node.h > 0) || !node.alt) fail(where, 'image needs positive bounds and alt text');
    node.alt = localizedText(node.alt, languages, where);
    node.image = resources.media.compile(node.src, where);
    delete node.src;
  }
  if (type === 'view3d') {
    resources.space.prepare(node, where, (v) => color(v, theme, where));
  }

  if (type === 'text') prepareText(node, languages, where, resources);
  if (type === 'math') prepareFormula(node, languages, where, resources);
  if (type === 'link') prepareLink(node, where);
  validateGeometry(node, where);
  node.fill = color(node.fill, theme, where);
  node.stroke = color(node.stroke, theme, where);
  return node;
}
