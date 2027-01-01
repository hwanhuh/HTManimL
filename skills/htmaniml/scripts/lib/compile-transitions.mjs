import { compileTimeline, scoreFor } from './timeline.mjs';
import { morphCompiler } from './correspondence.mjs';
import { fail } from './validation.mjs';

function compileTimelines(scenes) {
  let preceding;
  for (const scene of scenes)
    for (const [j, step] of scene.steps.entries()) {
      let at = 0;
      for (const pose of [...(step.beats ?? []), step]) {
        for (const name of pose.carryParams ?? [])
          if (!Object.hasOwn(preceding.params ?? {}, name) || !Object.hasOwn(pose.params ?? {}, name))
            fail(
              scene.id + ' step ' + (j + 1),
              'carryParams needs input ' +
                name +
                ' in params on the previous step and the first arriving pose',
            );
        if (pose.timeline)
          pose.timeline = compileTimeline(
            pose.timeline,
            preceding,
            pose,
            ((pose.at ?? 1) - at) * step.duration,
            scene.id + ' step ' + (j + 1),
          );
        if (step.captionAt != null && pose.timeline?.tracks.some((row) => row.id === '@caption'))
          fail(
            scene.id,
            'use either captionAt or an @caption track. Remove the track to delay the final caption for the whole click.',
          );
        at = pose.at;
        preceding = pose;
      }
      if (step.captionAt != null || step.timeline || step.beats?.some((b) => b.timeline))
        step.score = scoreFor(step);
    }
}

function validateTermSources(node, step, i, prior) {
  const where = 'step ' + (i + 1) + ' / ' + node.id + ' / termFrom';
  if (!i || !step.duration || step.transition === 'dissolve' || node.morph === false)
    fail(where, 'needs an animated previous math node');
  if (typeof node.termFrom !== 'object' || Array.isArray(node.termFrom) || !Object.keys(node.termFrom).length)
    fail(where, 'expected a map of destination term to previous term names');
  for (const [dest, from] of Object.entries(node.termFrom)) {
    if (!node.terms?.includes(dest)) fail(where, 'unknown destination term ' + dest);
    if (node.hiddenTerms?.includes(dest)) fail(where, 'hidden destination term ' + dest);
    const refs = Array.isArray(from) ? from : [from],
      seen = new Set();
    if (!refs.length) fail(where, 'provide distinct source terms for ' + dest);
    for (const ref of refs) {
      const { math, term } = typeof ref === 'string' ? { math: node.id, term: ref } : (ref ?? {});
      if (
        typeof math !== 'string' ||
        typeof term !== 'string' ||
        (typeof ref === 'object' && Object.keys(ref).some((k) => k !== 'math' && k !== 'term'))
      )
        fail(where, 'expected a source term name or {math,term} for ' + dest);
      const source = prior.get(math),
        key = JSON.stringify([math, term]);
      if (seen.has(key)) fail(where, 'provide distinct source terms for ' + dest);
      seen.add(key);
      if (source?.type !== 'math') fail(where, 'unknown source formula ' + math + ' in the preceding pose');
      if (!source.terms?.includes(term))
        fail(where, 'unknown source term ' + term + ' on ' + math + ' for ' + dest);
      if (source.hiddenTerms?.includes(term)) fail(where, 'hidden source term ' + term + ' on ' + math);
      if (!!source.fixed !== !!node.fixed) fail(where, 'source and destination must share camera space');
    }
  }
}

function planMeshChanges(node, step, prior, anchored, geometry, meshes) {
  const objects = new Map(prior.get(node.id).objects.map((object) => [object.id, object]));
  for (const object of node.objects) {
    const previousObject = objects.get(object.id);
    if (previousObject && (previousObject.glyph || object.glyph)) {
      if (step.duration && (previousObject.glyph !== object.glyph || previousObject.count !== object.count))
        fail(node.id + ' / ' + object.id, 'animated batches need matching kinds and row counts');
      continue;
    }
    if (!previousObject || previousObject.mesh === object.mesh) continue;
    if (step.duration && anchored.get(node.id)?.has(object.id) && object.morph !== true)
      fail(node.id + ' / ' + object.id, 'a triangle point needs unchanged geometry or indexed morph:true');
    if (!object.morph) continue;
    if (object.morph !== true) {
      if (previousObject.texture != null || object.texture != null)
        fail(node.id + ' / ' + object.id, 'UV textures and clipping require indexed morph:true');
      if (previousObject.wireWidth || object.wireWidth)
        fail(
          node.id + ' / ' + object.id,
          'automatic remeshing changes wire connectivity. Use indexed morph:true or hide the wire first',
        );
      object.correspondence = geometry.plan(previousObject, object, node.id + ' / ' + object.id);
      continue;
    }
    const a = meshes[previousObject.mesh],
      b = meshes[object.mesh];
    if (
      a.vertices.length !== b.vertices.length ||
      a.indices.length !== b.indices.length ||
      a.indices.some((idx, k) => idx !== b.indices[k])
    )
      fail(node.id + ' / ' + object.id, 'morph requires matching vertex order and triangle indices');
  }
}
// Beats are full poses. A transfer can originate in the last beat even
// when the preceding click ends on a different set of nodes.

export function compileTransitions(scenes, meshes) {
  const geometry = morphCompiler(meshes);
  compileTimelines(scenes);
  const frames = scenes.flatMap((s) => s.steps.flatMap((step) => [...(step.beats ?? []), step]));
  const frameIds = frames.map((f) => new Set(f.nodes.map((node) => node.id)));
  frames.forEach((step, i) => {
    const prior = new Map(frames[i - 1]?.nodes.map((node) => [node.id, node]));
    // Both ends can contribute to an in-flight pin or camera handoff. Neither
    // can name an original triangle on a remeshed or switched surface.
    const anchored = new Map();
    for (const node of [...prior.values(), ...step.nodes]) {
      const point = node.type === 'view3d' ? node.camera.track : node.pin?.point;
      if (point?.triangle == null) continue;
      const view = node.type === 'view3d' ? node.id : node.pin.view;
      if (!anchored.has(view)) anchored.set(view, new Set());
      anchored.get(view).add(point.object);
    }
    for (const node of step.nodes) {
      if (node.termFrom != null) validateTermSources(node, step, i, prior);
      if (node.type === 'view3d' && prior.has(node.id) && step.transition !== 'dissolve')
        planMeshChanges(node, step, prior, anchored, geometry, meshes);
      if (node.enterFrom && !frameIds[i - 1]?.has(node.id) && !frameIds[i - 1]?.has(node.enterFrom))
        fail('step ' + (i + 1), 'unknown enterFrom ' + node.enterFrom + ' for ' + node.id);
      if (node.exitTo && !frameIds[i + 1]?.has(node.id) && !frameIds[i + 1]?.has(node.exitTo))
        fail('step ' + (i + 1), 'unknown exitTo ' + node.exitTo + ' for ' + node.id);
    }
  });

  return { frames, fields: geometry.fields };
}
