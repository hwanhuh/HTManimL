function needsDissolve(fromPose, toPose, fromNodes, toNodes, lang, matchPhrase) {
  // Only fall back to a dissolve when no authored motion can carry
  // the transition. A zero-duration cut never enters this branch.
  let cut =
    fromPose !== toPose &&
    !toPose.timeline &&
    !toPose.carryParams &&
    !toPose.nodes.some(
      (n) =>
        n.termFrom ||
        n.enterFrom ||
        n.delay != null ||
        n.span != null ||
        (fromNodes.has(n.id) &&
          !n.id.startsWith('@') &&
          n.opacity > 0 &&
          fromNodes.get(n.id).opacity > 0 &&
          (n.type !== 'text' ||
            n.number != null ||
            n.bind?.text != null ||
            fromNodes.get(n.id).bind?.text != null ||
            n.matchWords ||
            localized(fromNodes.get(n.id).value, lang) === localized(n.value, lang))),
    ) &&
    !fromPose.nodes.some((n) => n.exitTo);
  if (
    cut &&
    fromPose.nodes.every((n) => n.id.startsWith('@')) &&
    toPose.nodes.every((n) => n.id.startsWith('@'))
  ) {
    const start = fromNodes.get('@title'),
      end = toNodes.get('@title');
    if (start && end && !start.runs?.[lang] && !end.runs?.[lang] && matchPhrase(start, end, lang))
      cut = false;
  }

  return fromPose !== toPose && (cut || toPose.transition === 'dissolve');
}
// Two flattened drawing layers keep an outgoing camera, clip, internal
// occlusion and incoming text independent. Sample both endpoints once.
// Both use the same WebGL device. The animation itself only composites.

function blendScenes(stage, deck, drawSpace, fromPose, toPose, fromNodes, toNodes, lang, arrival, delayed) {
  // Stationary headings survive the transition in stage coordinates.
  // Two moving copies of the same text would shimmer at the midpoint.
  const held = sheet();
  const layer = (pose, marks, side) => {
    const el = document.createElement('div');
    el.className = 'dissolve-layer';
    el.dataset.layer = side;
    const show = createRenderer(el, deck, drawSpace, side + '-');
    const still = { ...pose, nodes: [...marks.values()] };
    show(still, still, 1, lang);
    const labels = [];
    for (const mark of el.querySelectorAll('[data-id]')) {
      const n = marks.get(mark.dataset.id);
      if (n.type !== 'text' && n.type !== 'math') continue;
      const m = (side === 'old' ? toNodes : fromNodes).get(n.id);
      if (
        m &&
        n.id.startsWith('@') &&
        localized(m.value, lang) === localized(n.value, lang) &&
        [
          'x',
          'y',
          'size',
          'align',
          'opacity',
          'fill',
          'angle',
          'font',
          'weight',
          'tracking',
          'maxWidth',
          'lineHeight',
        ].every((k) => n[k] === m[k])
      ) {
        if (side === 'new') held.append(mark);
        else mark.remove();
        continue;
      }
      labels.push([mark, n.opacity, n.id === '@caption']);
    }
    return { el, labels };
  };
  const left = layer(fromPose, fromNodes, 'old'),
    right = layer(toPose, toNodes, 'new');
  const wordsOnly = [fromPose, toPose].some(
    (frame) =>
      !frame.nodes.some((n) => n.opacity > 0.1 && !['text', 'math'].includes(n.type) && n.draw !== 0),
  );
  stage.replaceChildren(left.el, right.el, held);
  return (t, click) => {
    const u = t * t * (3 - 2 * t);
    // An opaque incoming background attenuates the entire outgoing
    // diagram once. Do not animate two half-transparent backgrounds.
    left.el.dataset.weight = 1 - u;
    right.el.dataset.weight = right.el.style.opacity = u;
    left.el.style.transform = 'translateY(' + -0.85 * u + '%)';
    right.el.style.transform = 'translateY(' + 1.35 * (1 - u) + '%)';
    const old = wordsOnly ? 1 : smooth(clamp(1 - t / 0.48)),
      next = wordsOnly ? 1 : smooth(clamp((t - 0.46) / 0.54));
    for (const [el, alpha, caption] of left.labels)
      el.style.opacity = alpha * (caption && delayed ? smooth(clamp(1 - click / 0.2)) : old);
    for (const [el, alpha, caption] of right.labels)
      el.style.opacity =
        alpha *
        (caption && delayed ? smooth(clamp((click - arrival.captionAt) / (1 - arrival.captionAt))) : next);
    const visible = t < 0.5 ? left.el : right.el;
    const label = [...held.querySelectorAll('[data-id^="@"]'), ...visible.querySelectorAll('[data-id^="@"]')]
      .filter((node) => +(node.style.opacity || node.getAttribute('opacity')) > 0.45)
      .map((node) => node.textContent);
    attr(stage, 'aria-label', label.join('. ') || localized((t < 0.5 ? fromPose : toPose).title, lang));
  };
}
