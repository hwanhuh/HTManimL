function localized(value, lang) {
  return typeof value === 'string' ? value : (value?.[lang] ?? '');
}

// DOM bounds ignore clipping. Review and term inspection opt into this
// calculation, so playback never needs to read the browser's layout.

function visibleBox(el, box) {
  const viewport = el.closest('[data-camera-clip]')?._viewport;
  const frame = el.closest('[data-frame-clip]')?.dataset.frameClip;
  if (!viewport && !frame) return box;
  const area = el.closest('.dissolve-layer, #stage').getBoundingClientRect();
  let { left, top, right, bottom } = box;
  for (const clip of [viewport, frame?.split(' ').map(Number)]) {
    if (!clip) continue;
    const [x, y, w, h] = clip;
    left = Math.max(left, area.left + (x * area.width) / 1600);
    top = Math.max(top, area.top + (y * area.height) / 900);
    right = Math.min(right, area.left + ((x + w) * area.width) / 1600);
    bottom = Math.min(bottom, area.top + ((y + h) * area.height) / 900);
    // A path or an anchor can have zero width or height before clipping.
    if (
      w <= 0 ||
      h <= 0 ||
      right < left ||
      bottom < top ||
      (right === left && box.width) ||
      (bottom === top && box.height)
    )
      return null;
  }
  return new DOMRect(left, top, right - left, bottom - top);
}

const ns = 'http://www.w3.org/2000/svg';
const element = (tag) => document.createElementNS(ns, tag);
// The renderer owns these attributes. Keep their sampled values beside
// the nodes so stable styles need neither a DOM read nor string conversion.
const attr = (el, k, v) => {
  const values = (el._attrs ??= Object.create(null));
  if (values[k] === v) return;
  if (v == null) {
    if (values[k] != null) el.removeAttribute(k);
  } else el.setAttribute(k, v);
  values[k] = v;
};
const attrs = (el, obj) => {
  for (const k in obj) attr(el, k, obj[k]);
};
const clamp = (t) => Math.min(1, Math.max(0, t));
const mix = (start, end, t) => start + (end - start) * t;
const smooth = (t) => t * t * t * (10 + t * (-15 + 6 * t));
// A render is a pure sample of two authored steps. Reverse, replay and scrub
// use the same transition, including staggered births and merges.

function createRenderer(stage, deck, shared, prefix = '') {
  stage._visibleBox = visibleBox;
  // Keep the canvas in normal HTML layout. Composited canvases in an SVG
  // foreignObject can ignore viewBox scaling in WebKit. Separate SVG runs
  // preserve the original layer order on both sides of each 3D viewport.
  const defs = element('defs');
  const base = sheet();
  base.append(defs);
  stage.replaceChildren(base);
  stage.style.backgroundColor = deck.theme.bg;
  const drawSpace =
    shared ??
    (typeof createSpace === 'function'
      ? createSpace(deck.meshes, deck.fields, deck.batches, deck.textures)
      : null);

  const live = new Map();
  let terms;
  const getTerms = () => terms;
  const text = createTextRenderer(deck, getTerms);
  const { anchor, drawText, drawInline, drawMath, mathShape, formulaBox, matchPhrase } = text;
  const routes = createRoutes({ anchor, getTerms, getLayout: () => layout, deck, drawSpace, live });
  const { termNode, endpoint, resolveOverlays } = routes;
  const layout =
    typeof createLayout === 'function'
      ? createLayout(element, anchor, drawText, drawInline, drawMath, termNode, mix, attr, defs, prefix)
      : null;
  const termMotion = () =>
    createTermMotion(deck, element, attrs, mathShape, formulaBox, mix, palette, layout, attr);
  if (typeof createTermMotion === 'function') terms = termMotion();

  const { mount, paint, moveCamera, resetMarkers } = createLayers({
    stage,
    base,
    defs,
    prefix,
    deck,
    drawSpace,
    layout,
    live,
    text,
  });
  const mapOf = (step) => new Map(step.nodes.map((n) => [n.id, n]));
  let last, plan, dissolve, stageClock, bindings, panels, marks;
  // A new palette changes cached TeX fragments and interpolators. Keep live
  // 3D viewports so an orbit, pointer grab or GPU allocation survives.
  function refreshPalette() {
    stage.style.backgroundColor = deck.theme.bg;
    last = null;
    if (terms) terms = termMotion();
    for (const [id, el] of live) {
      // Appearance changes mutate material colors in place.
      if (el.classList.contains('scene3d')) el._raster = null;
      else {
        (el._frame ?? el).remove();
        live.delete(id);
      }
    }

    resetMarkers();
  }
  function render(from, to, t, lang) {
    t = clamp(t);
    const click = t,
      origin = from,
      arrival = to;
    const delayed = from !== to && t > 0 && t < 1 && to.captionAt != null;
    if (from !== to && to.beats?.length && t > 0 && t < 1) {
      let start = 0;
      for (const beat of to.beats) {
        if (t <= beat.at) {
          to = beat;
          break;
        }
        from = beat;
        start = beat.at;
      }
      t = clamp((t - start) / ((to.at ?? 1) - start));
    }
    // At a boundary the authored frame determines paint order and the exact
    // node set. This keeps a direct jump identical to sequential presentation.
    const fromPose = t === 1 ? to : from,
      toPose = t === 0 ? from : to;
    if (
      !last ||
      last.fromPose !== fromPose ||
      last.toPose !== toPose ||
      last.lang !== lang ||
      last.delayed !== delayed ||
      last.arrival !== arrival
    ) {
      const fromNodes = mapOf(fromPose),
        toNodes = mapOf(toPose);
      // A conclusion belongs to the entire click, including all intermediate
      // poses. Fade the prior line immediately and keep the evidence clear.
      if (delayed)
        for (const [map, step] of [
          [fromNodes, origin],
          [toNodes, arrival],
        ]) {
          const caption = step.nodes.find((n) => n.id === '@caption');
          if (caption) map.set('@caption', caption);
          else map.delete('@caption');
        }
      stageClock = clocksFor(toPose.timeline, '@camera');
      dissolve = null;
      bindings = null;

      if (needsDissolve(fromPose, toPose, fromNodes, toNodes, lang, matchPhrase)) {
        live.clear();
        base.replaceChildren(defs);
        plan = null;
        dissolve = blendScenes(
          stage,
          deck,
          drawSpace,
          fromPose,
          toPose,
          fromNodes,
          toNodes,
          lang,
          arrival,
          delayed,
        );
        last = { fromPose, toPose, lang, delayed, arrival };
        return dissolve(t, click);
      }
      if (fromPose.program != null || toPose.program != null)
        bindings = bindingPlan(deck.programs, fromPose, toPose, clocksFor, deck.bindingTables, lang);
      if (fromPose.layout) layout.prepare(fromNodes, fromPose.layout, lang);
      if (toPose.layout) layout.prepare(toNodes, toPose.layout, lang);
      const ids = paintOrder(fromNodes, toNodes);
      const termPlans =
        fromPose !== toPose
          ? terms?.plan(fromNodes, toNodes, toPose.timeline, (map, id) => endpoint(map, id, lang))
          : null;

      const tween = createTweenPlanner({ deck, layout, drawSpace, bindings, terms, text, routes });
      plan = mount(fromPose, toPose, fromNodes, toNodes, ids, (id, el, src, dst) => {
        if (delayed && id === '@caption') {
          const start = arrival.captionAt;
          return {
            id,
            el,
            global: true,
            at: (t) => {
              if (src && localized(src.value, lang) === localized(dst.value, lang)) return dst;
              if (t < start && src) return { ...src, opacity: 1 - smooth(clamp(t / Math.min(0.2, start))) };
              return { ...dst, opacity: smooth(clamp((t - start) / (1 - start))) };
            },
          };
        }
        return {
          id,
          el,
          at: tween(
            src,
            dst,
            fromNodes,
            toNodes,
            lang,
            to.ease,
            clocksFor(toPose.timeline, id),
            termPlans?.get(id),
          ),
        };
      });
      panels = plan.filter((item) => item.el.classList.contains('scene3d'));
      marks = panels.length ? plan.filter((item) => !item.el.classList.contains('scene3d')) : plan;
      last = { fromPose, toPose, lang, delayed, arrival };
    }
    if (dissolve) return dissolve(t, click);
    const phase = motionEase(t, to.ease);
    bindings?.sample(t, phase);
    const cameraTime = stageClock?.('all', t, phase) ?? phase;
    const left = fromPose.camera2d?.bind ? bindings.camera(fromPose.camera2d, true) : fromPose.camera2d;
    const right = toPose.camera2d?.bind ? bindings.camera(toPose.camera2d, false) : toPose.camera2d;
    const camera = stageCamera(left, right, cameraTime);

    moveCamera(camera, left, right, cameraTime);
    const moved = !last.camera || camera.some((v, i) => v !== last.camera[i]);
    last.camera = camera;
    const raw = new Map();
    for (const item of plan) {
      const n = item.at(item.global ? click : t, phase);
      raw.set(
        item.id,
        n.type === 'polyline' && n.draw < 1
          ? { ...n, opacity: n.draw > 0 ? n.opacity : 0, points: tracing(n.points, n.draw) }
          : n,
      );
    }
    if (fromPose.layout || toPose.layout) layout.refit(raw, lang);
    // Reproject from the live 3D camera on drag, including link endpoints.
    // Blend the correction, so binding and release are continuous and reversible.
    function overlays() {
      const resolve = resolveOverlays(raw, lang);
      for (const item of marks) {
        const n = resolve(item.id);
        if (item.previous === n && (!moved || n.fixed || n.id.startsWith('@'))) continue;
        paint(item.el, n, raw, lang, camera);
        item.previous = n;
      }
    }
    for (const { id, el } of panels) {
      // A redraw at the same playhead (theme, language, resize) is not a camera move.
      if (el._arrival !== arrival || el._click !== click) el._orbit = [0, 0];
      el._arrival = arrival;
      el._click = click;
      paint(el, raw.get(id), raw, lang, camera, overlays);
    }
    overlays();
    const spoken = ['@title', '@subtitle', '@caption']
      .map((key) => raw.get(key))
      .filter((n) => n?.opacity > 0.45)
      .map((n) => n.value);
    const description = to.bare
      ? [to.title, to.subtitle, delayed && click < arrival.captionAt ? '' : to.caption]
      : spoken;
    attr(
      stage,
      'aria-label',
      description
        .map((v) => localized(v, lang))
        .filter(Boolean)
        .join('. '),
    );
  }
  // Opt-in inspection uses rendered ink bounds in stage units. No layout
  // reads are made by this API until a caller asks for the visible terms.
  render.inspectTerms = () => {
    const bounds = stage.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return [];
    const zx = 1600 / bounds.width,
      zy = 900 / bounds.height;
    const result = [];
    for (const mark of stage.querySelectorAll('[data-term-id]')) {
      const formula = mark.closest('svg[data-id]');
      if (!formula) continue;
      const opacity =
        Number(formula.getAttribute('opacity') ?? 1) *
        Number(mark.getAttribute('opacity') ?? 1) *
        Number(mark.closest('.dissolve-layer')?.dataset.weight ?? 1);
      if (!opacity) continue;
      const r = visibleBox(mark, mark.getBoundingClientRect());
      if (!r) continue;
      result.push({
        math: formula.dataset.id,
        id: mark.dataset.termId,
        from: mark.dataset.termFrom ?? null,
        to: mark.dataset.termTo ?? null,
        opacity,
        fromMath: mark.dataset.termFromMath ?? null,
        copy: mark.dataset.termCopy === 'true',
        x: (r.x + r.width / 2 - bounds.x) * zx,
        y: (r.y + r.height / 2 - bounds.y) * zy,
        width: r.width * zx,
        height: r.height * zy,
      });
    }
    return result;
  };
  render.inspectValues = () => bindings?.snapshot() ?? Object.freeze({});
  render.refreshPalette = refreshPalette;
  return render;
}
