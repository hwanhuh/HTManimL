import { compileExpectations } from './review-expect.mjs';
import { compileLayout } from './layout.mjs';
import * as shapes from './shapes.mjs';
import { finite, pair, fail, localizedText } from './validation.mjs';
import { prepareNode } from './compile-nodes.mjs';
import { resolveRoutes } from './compile-routes.mjs';

function header({ bare, eyebrow, title, subtitle, caption }) {
  if (bare) return [];
  const { text } = shapes;
  return [
    eyebrow &&
      text('@eyebrow', 86, 61, eyebrow, {
        size: 20,
        weight: 600,
        tracking: 1.8,
        font: 'mono',
        fill: '$accent',
        maxWidth: 1428,
      }),
    text('@title', 84, 127, title, { size: 52, weight: 720, tracking: -1.9, maxWidth: 1432 }),
    subtitle && text('@subtitle', 86, 187, subtitle, { size: 27, fill: '$muted', maxWidth: 1428 }),
    caption &&
      text('@caption', 800, 837, caption, { size: 27, weight: 500, align: 'middle', maxWidth: 1428 }),
  ].filter(Boolean);
}

function compileStep(step, stepIndex, { id, scene, sceneIndex, source, languages, frame }) {
  const initial = sceneIndex === 0 && stepIndex === 0;
  const label = id + ' / step ' + (stepIndex + 1);
  const authoredBeats = step.beats ?? [];
  if (!Array.isArray(authoredBeats) || (initial && authoredBeats.length))
    fail(label, 'beats require an array and a preceding step');
  if (authoredBeats.length && !(step.duration ?? scene.duration ?? source.duration ?? 850))
    fail(label, '0 ms cut cannot have beats');
  let last = 0;
  const beats = authoredBeats.map((beat, k) => {
    const where = label + ' / beat ' + (k + 1);
    if (!finite(beat?.at) || beat.at <= last || beat.at >= 1)
      fail(where, 'at must increase strictly between 0 and 1');
    if (beat.duration != null || beat.beats != null)
      fail(where, 'set duration and beats only on the parent step');
    if (beat.expect !== undefined) fail(where, 'set expect on the parent step using whole-click fractions');
    if (beat.carryParams !== undefined) fail(where, 'set carryParams on the parent step');
    last = beat.at;
    return { ...frame({ ...step, ...beat, timeline: beat.timeline, nodes: beat.nodes }, where), at: last };
  });
  const result = { ...frame(step, label), ...(beats.length ? { beats } : {}) };
  if (step.transition != null || step.transitionReason != null) {
    if (
      step.transition !== 'dissolve' ||
      initial ||
      !result.duration ||
      authoredBeats.length ||
      step.timeline
    )
      fail(
        label,
        'transition requires a positive-duration dissolve with a preceding step and no timeline or beats',
      );
    if (typeof step.transitionReason !== 'string' || !step.transitionReason.trim())
      fail(label, 'give a transitionReason for changing the subject');
    result.transition = 'dissolve';
    result.transitionReason = step.transitionReason;
  }
  if (step.carryParams !== undefined) {
    if (!sceneIndex || stepIndex || !result.duration || result.transition)
      fail(label, 'carryParams needs an animated first step of a later scene without a cut or dissolve');
    const names = Array.isArray(step.carryParams) ? [...step.carryParams] : [];
    if (
      !names.length ||
      names.some((k) => typeof k !== 'string' || !k) ||
      new Set(names).size !== names.length
    )
      fail(label, 'carryParams must be a nonempty array of distinct parameter names');
    // Only the first segment of a click crosses the scene boundary.
    (beats[0] ?? result).carryParams = names;
  }
  if (step.captionAt != null) {
    if (
      !finite(step.captionAt) ||
      step.captionAt < 0 ||
      step.captionAt >= 1 ||
      !result.duration ||
      initial ||
      !result.nodes.some((node) => node.id === '@caption')
    )
      fail(label, 'captionAt needs an arriving caption and a fraction in [0,1)');
    const conflict = authoredBeats.findIndex((b) => b.caption != null || b.captionAt != null);
    if (conflict >= 0)
      fail(
        label,
        'beat ' +
          (conflict + 1) +
          ' conflicts with captionAt. Keep only the arriving step caption, or remove captionAt to use beat captions.',
      );
    result.captionAt = step.captionAt;
  }
  if (step.expect !== undefined)
    result.expect = compileExpectations(step.expect, result, { where: label, languages, initial });
  return result;
}

function compileFrame(
  step,
  where,
  scene,
  sceneIndex,
  { source, languages, bindings, theme, resources, nodeTypes },
) {
  const bare = step.bare ?? scene.bare ?? false;
  const duration = step.duration ?? scene.duration ?? source.duration ?? 850;
  const ease = step.ease ?? scene.ease ?? source.ease ?? 'smooth';
  if (!finite(duration) || duration < 0 || !['linear', 'smooth', 'cubic', 'in', 'out'].includes(ease))
    fail(where, 'invalid duration or ease');
  const copy = { bare, ...(step.timeline != null ? { timeline: step.timeline } : {}) };
  if (step.cutReason != null) {
    if (duration || typeof step.cutReason !== 'string' || !step.cutReason.trim())
      fail(where, 'cutReason requires a 0 ms cut and an explanation');
    copy.cutReason = step.cutReason;
  }
  if (step.camera2d != null) {
    const { center = [800, 450], zoom = 1, anchor = [800, 450], viewport } = step.camera2d;
    if (!pair(center) || !pair(anchor) || !finite(zoom) || zoom <= 0) fail(where, 'invalid camera2d');
    copy.camera2d = { center, zoom, anchor };
    if (viewport !== undefined) {
      if (!Array.isArray(viewport) || viewport.length !== 4 || !Array.from(viewport).every(finite))
        fail(where, 'camera2d.viewport needs [x,y,width,height]');
      const [x, y, w, h] = viewport;
      if (x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > 1600 || y + h > 900)
        fail(where, 'camera2d.viewport needs positive bounds inside the stage');
      copy.camera2d.viewport = viewport;
    }
  }
  for (const k of ['title', 'eyebrow', 'subtitle', 'caption'])
    copy[k] = localizedText(step[k] ?? scene[k] ?? '', languages, where + ' ' + k);
  if (!Array.isArray(step.nodes)) fail(where, 'expected nodes array');
  const nodes = step.nodes.flat(Infinity).filter((node) => node !== false && node != null);
  if (nodes.some((node) => String(node.id).startsWith('@'))) fail(where, 'ids starting with @ are reserved');
  const bound = bindings.compile(scene, step, nodes, where, copy);
  if (copy.program != null) copy.bindingScene = sceneIndex;
  const prepared = [...bound, ...header(copy)].map((node) =>
    prepareNode(node, theme, languages, where + ' / ' + node?.id, resources),
  );

  resolveRoutes(prepared, nodeTypes, resources.space, where);
  const layout = compileLayout(prepared, where);
  if (layout) copy.layout = layout;
  return { duration, ease, ...copy, nodes: prepared };
}

export function compileScenes(source, languages, theme, bindings, resources) {
  const context = { source, languages, theme, bindings, resources, nodeTypes: new Map() };
  const ids = new Set();
  return source.scenes.map((scene, i) => {
    const id = scene.id ?? 'scene-' + (i + 1);
    if (scene.carryParams !== undefined) fail(id, 'set carryParams on the first step of the arriving scene');
    if (typeof id !== 'string' || !id || ids.has(id)) fail('deck', 'invalid or duplicate scene id ' + id);
    ids.add(id);
    const title = localizedText(scene.title, languages, id + ' title');
    if (!Array.isArray(scene.steps) || !scene.steps.length) fail(id, 'provide at least one step');

    const frame = (step, where) => compileFrame(step, where, scene, i, context);
    const stepContext = { id, scene, sceneIndex: i, source, languages, frame };
    const steps = scene.steps.map((step, j) => compileStep(step, j, stepContext));
    return { id, title, steps };
  });
}
