// Compare normalized records only when constructing a segment. Identical
// rows in the embedded JSON need not share their JS object identity.

function sameRecord(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (!sameRecord(a[i], b[i])) return false;
    return true;
  }
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length && keys.every((k) => Object.hasOwn(b, k) && sameRecord(a[k], b[k]))
  );
}
const palette = (a, b, t) => {
  if (a === b || t <= 0) return a;
  if (t >= 1) return b;
  if (a === 'none' || b === 'none') return t < 0.5 ? a : b;
  return (
    '#' +
    [1, 3, 5]
      .map((i) =>
        Math.round(mix(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), t))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
};
// SVG 'none' has no RGB components. Fade the other endpoint's paint
// in place so an outline need not disappear when its interior changes.

function mixPaint(a, b, t) {
  if (a === b || t <= 0 || t >= 1 || (a !== 'none' && b !== 'none')) return palette(a, b, t);
  const color = a === 'none' ? b : a;
  const alpha = a === 'none' ? t : 1 - t;
  return (
    color +
    Math.round(255 * alpha)
      .toString(16)
      .padStart(2, '0')
  );
}

// Build interpolators once per segment. Each sample reads the current
// parameter values from that segment's binding plan.

function createTweenPlanner({ deck, layout, drawSpace, bindings, terms, text, routes }) {
  const { anchor, formulaBox, matchPhrase } = text;
  const { port, endpoint } = routes;
  function ghost(n, target, lang) {
    const g = { ...n, opacity: 0 };
    if (g.bind) {
      // Fade from zero opacity. A split or merge also owns its ghost geometry.
      if (target) delete g.bind;
      else {
        g.bind = { ...g.bind };
        delete g.bind.opacity;
      }
    }
    if (!target) return g;
    delete g.pin;
    delete g.follow;
    const center = port(target, 'center', 0, lang);
    const [x, y] = n._pose ? layout.inverse(n._pose, center) : center;
    if (g.pivot) g.angle = 0;
    if (n.type === 'rect' || n.type === 'image') Object.assign(g, { x, y, w: 0, h: 0, rx: 0 });
    else if (n.type === 'circle') Object.assign(g, { x, y, r: 0 });
    else if (n.type === 'text' || n.type === 'math') Object.assign(g, { x, y, size: n.size * 0.45 });
    else if (n.type === 'line') Object.assign(g, { x1: x, y1: y, x2: x, y2: y });
    else if (n.type === 'polyline') g.points = n.points.map(() => [x, y]);
    return g;
  }
  const fields = [
    'x',
    'y',
    'w',
    'h',
    'r',
    'rx',
    'x1',
    'x2',
    'y1',
    'y2',
    'size',
    'weight',
    'lineHeight',
    'tracking',
    'opacity',
    'angle',
    'strokeWidth',
    'gap',
    'maxWidth',
  ];
  function spatialTween(a, b, clock, hasSource, hasDestination) {
    // An entering or retiring panel keeps its own camera. Its live aim
    // still moves, but an old orbit or keyframe must not play a second time.
    const single = a.camera === b.camera;
    // Equal stops may still make a complete turn or visit camera keys.
    const held = single || (!b.camera.turns && !b.camera.keyframes?.length && sameRecord(a.camera, b.camera));
    const sampleCamera =
      held && !a.camera.bind && !a.camera.track
        ? () => a.camera
        : cameraPath(a.camera, single ? { ...b.camera, keyframes: [], turns: 0 } : b.camera);
    const first = new Map(a.objects.map((o) => [o.id, o])),
      second = new Map(b.objects.map((o) => [o.id, o]));
    const pairs = [...new Set([...first.keys(), ...second.keys()])].map((id) => {
      const p = first.get(id),
        q = second.get(id);
      return [p, q, !p?.bind && sameRecord(p, q)];
    });
    const stationary = pairs.every(([, , fixed]) => fixed);
    const lerp = (x, y, t) => x.map((v, i) => mix(v, y[i], t));
    return (n, overall, time) => {
      const left = bindings?.values(hasSource),
        right = bindings?.values(!hasDestination);
      n.objects = stationary
        ? a.objects
        : pairs.map(([src, dst, fixed]) => {
            if (fixed) return src;
            if (src?.bind) src = boundObject(src, left);
            if (dst?.bind) dst = boundObject(dst, right);
            const p = src ?? dst,
              q = dst ?? src;
            const t = clock?.('objects', time, overall, p.id) ?? overall;
            if (p.glyph)
              return {
                ...p,
                batchTo: q.batch,
                phase: t,
                size: mix(src ? p.size : 0, dst ? q.size : 0, t),
                color: palette(p.color, q.color, t),
              };
            const phase = clock?.('morph', time, overall, p.id) ?? overall;
            const x = src ? p.scale : [0, 0, 0],
              y = dst ? q.scale : [0, 0, 0];
            const morph = src && dst && q.morph && p.mesh !== q.mesh;
            const pair = q.correspondence;
            let shape = { mesh: phase < 0.5 ? p.mesh : q.mesh };
            if (morph && phase > 0 && phase < 1) {
              if (pair?.method === 'field') shape = { mesh: p.mesh, field: pair.field, phase };
              else shape = { mesh: pair?.a ?? p.mesh, meshTo: pair?.b ?? q.mesh, phase };
            }
            if (p.texture != null || q.texture != null) {
              // The mapping travels with the vertices. A replacement image
              // switches once, while the material window travels continuously.
              shape.texture = t < 0.5 ? p.texture : q.texture;
              shape.uvClip = lerp(p.uvClip ?? [0, 0, 1, 1], q.uvClip ?? [0, 0, 1, 1], t);
            }
            const scale = lerp(x, y, t);
            const pose =
              src && dst && p.rod && q.rod && p.batch == null
                ? rodPose(
                    lerp(p.rod[0], q.rod[0], t),
                    lerp(p.rod[1], q.rod[1], t),
                    mix(p.rodRadius ?? p.scale[0], q.rodRadius ?? q.scale[0], t),
                  )
                : {
                    scale,
                    position: lerp(p.position, q.position, t),
                    rotation:
                      p.quaternion && q.quaternion
                        ? snapshotRotation(p.quaternion, q.quaternion, t)
                        : lerp(p.rotation, q.rotation, t),
                  };
            return {
              id: p.id,
              ...shape,
              batch: p.batch,
              count: p.count,
              grid: mix(p.grid, q.grid, t),
              color: palette(p.color, q.color, t),
              ...(p.wire || q.wire
                ? {
                    wire: palette(p.wire || q.wire, q.wire || p.wire, t),
                    wireWidth: mix(p.wireWidth ?? 0, q.wireWidth ?? 0, t),
                  }
                : {}),
              ...pose,
            };
          });
      // The lens and orbit own their clock. Aim through the current transforms
      // and morph phase even when the camera clock is holding an endpoint.
      n.camera = sampleCamera(
        clock?.('camera', time, overall) ?? overall,
        n,
        deck.meshes,
        left,
        right,
        drawSpace.buffers,
      );
    };
  }
  function tween(src, dst, fromNodes, toNodes, lang, ease, clock, termPlan) {
    const a = src || ghost(dst, endpoint(fromNodes, dst.enterFrom, lang), lang);
    const b = dst || ghost(src, endpoint(toNodes, src.exitTo, lang), lang);
    // A retiring illustration clears the stage before unrelated labels enter.
    // Explicit timing and tracked split/merge motions still use the full clock.
    // An entrance delay must not also delay an unrelated exit.
    const timing = dst || (src.exitTo ? src : {});
    const autonomous = timing.delay == null && timing.span == null;
    // A new formula receiving existing ink needs a visible layer from
    // the start. Its unpaired operators still enter on the formula clock.
    if (!src && termPlan?.imports.size) a.opacity = b.opacity;
    const incoming = !src && !dst.enterFrom && autonomous && !termPlan?.imports.size;
    const outgoing = !dst && !src.exitTo && autonomous;
    const delay = timing.delay ?? (incoming ? 0.52 : 0);
    const span = timing.span ?? (outgoing ? 0.42 : 1 - delay);
    const props = fields.filter(
      (k) => a[k] != null && b[k] != null && (a[k] !== b[k] || a.bind?.[k] != null || b.bind?.[k] != null),
    );
    const spatial = a.type === 'view3d' ? spatialTween(a, b, clock, !!src, !!dst) : null;
    const liveSpace = spatial && [a, b].some((v) => v.camera.bind || v.objects.some((o) => o.bind));
    const dynamicPath = a.bind?.points != null || b.bind?.points != null;
    const fixedPaths =
      a.type === 'polyline' && !dynamicPath
        ? sameRecord(a.points, b.points)
          ? [a.points, a.points]
          : alignPaths(a.points, b.points)
        : null;
    const fixedRoute =
      a.type === 'link' &&
      !a.sourceTerm &&
      !b.sourceTerm &&
      !a.targetTerm &&
      !b.targetTerm &&
      ['source', 'target', 'sourceSide', 'targetSide', 'sourceAt', 'targetAt', 'gap', 'bend', 'bendAt'].every(
        (k) => a[k] === b[k],
      );
    const path = a.type === 'path' ? pathBlend(a.d, b.d) : null;
    // A selected label already has its own clock. Endpoint word matching or
    // a crossfade would hide it just when a category can change.
    const liveText = a.bind?.text != null || b.bind?.text != null;
    const movedText =
      !liveText &&
      (a.type === 'text' || a.type === 'math') &&
      localized(a.value, lang) !== localized(b.value, lang);
    const numeric = a.number != null && b.number != null;
    const words =
      movedText &&
      !numeric &&
      !a.runs?.[lang] &&
      !b.runs?.[lang] &&
      a.type === 'text' &&
      (b.matchWords ?? b.id === '@title')
        ? matchPhrase(a, b, lang)
        : null;
    const motion =
      a.type === 'math' &&
      (b.morph !== false || termPlan?.moved.size) &&
      (termPlan ||
        a.formulas[lang] !== b.formulas[lang] ||
        (src && dst && a !== b && (b.termFrom || a.hiddenTerms || b.hiddenTerms)))
        ? terms.prepare(a, b, lang, termPlan, clock)
        : null;
    const relativeBox = (n) => {
      const [x, , w, h] = formulaBox(n, lang);
      return [x - n.x, w, h];
    };
    // An unchanged equation can still move between alignments or width
    // constraints. Share its measured box with the glyphs and the ports.
    const bounds =
      a.type === 'math' && (movedText || a.align !== b.align || a.maxWidth !== b.maxWidth)
        ? [relativeBox(a), relativeBox(b)]
        : null;
    const textWidths =
      a.type === 'text' && (!movedText || numeric) && (a.maxWidth == null) !== (b.maxWidth == null)
        ? [2 * anchor(a, lang)[2], 2 * anchor(b, lang)[2]]
        : null;
    // A regular fade inherits the visible mark's stream. A changed binding
    // interpolates between live values using the usual per-node clock.
    const sample = (mark, left) => {
      const n = bindings.node(mark, left);
      return n.bind.number != null ? setNumber(n, n.number, lang) : n;
    };
    // Even while a connector's own clock is held, it needs both names
    // to find the correct branch of a travelling term.
    const handoff =
      (a.pin?.math && b.pin?.math) ||
      (a.type === 'link' && ((a.sourceTerm && b.sourceTerm) || (a.targetTerm && b.targetTerm)));
    const transform = a._chain || b._chain ? layout.between(a, b) : null;
    // Keep dependencies live. A stationary link still follows its two
    // endpoints, and a bound mark still samples its shared program once.
    if (!timing.via && !motion && !termPlan && !handoff && !spatial && sameRecord(a, b)) {
      if (!a.bind) return () => a;
      if (bindings.shared) return () => sample(a, true);
    }
    const first = a,
      last = b;
    return (time, phase) => {
      const a = first.bind ? sample(first, !!src) : first,
        b = last.bind ? sample(last, !dst) : last;
      const fallback = delay === 0 && span === 1 ? phase : motionEase(clamp((time - delay) / span), ease);
      const u = clock?.('all', time, fallback) ?? fallback;
      if (!clock && !termPlan && !handoff && !liveSpace && u <= 0) return a;
      if (!clock && !termPlan && !handoff && !liveSpace && u >= 1) return b;
      const n = { ...(u < 0.5 ? a : b) };
      transform?.(n, u);
      for (const k of props) n[k] = mix(a[k], b[k], u);
      if (a.pivot && b.pivot) n.pivot = a.pivot.map((v, i) => mix(v, b.pivot[i], u));
      if (timing.via && n.x != null) {
        const [x, y] = timing.via;
        n.x += 2 * u * (1 - u) * (x - (a.x + b.x) / 2 - (n.type === 'rect' ? (a.w + b.w) / 4 : 0));
        n.y += 2 * u * (1 - u) * (y - (a.y + b.y) / 2 - (n.type === 'rect' ? (a.h + b.h) / 4 : 0));
      }
      if (clock) n.opacity = mix(a.opacity, b.opacity, clock('opacity', time, u));
      if (textWidths) n.maxWidth = mix(textWidths[0], textWidths[1], u);
      if (bounds) {
        n._portBox = bounds[0].map((v, i) => mix(v, bounds[1][i], u));
      }
      if (numeric) {
        setNumber(n, mix(a.number, b.number, u), lang);
      } else if (words && u > 0 && u < 1) {
        n._words = words;
        n._phase = u;
      } else if (motion && (termPlan || (u > 0 && u < 1))) {
        n._motion = motion;
        n._phase = u;
        n._time = time;
      } else if (movedText && a.type === 'text') n.opacity *= Math.abs(2 * u - 1);
      else if (movedText || (a.type === 'image' && a.image !== b.image))
        n.opacity *= smooth(clamp(Math.abs(2 * u - 1) * 1.75));
      // Pin and follow corrections below add to this local offset.
      if (n.type === 'text' && a.align !== b.align && !words) {
        const cx = (pose) => anchor(pose, lang)[0] - pose.x;
        n.x += mix(cx(a), cx(b), u) - cx(n);
      }
      if (spatial) spatial(n, u, time);
      if (path) n.d = path(u);
      if (a.type === 'link') {
        n.draw = mix(a.draw ?? 1, b.draw ?? 1, clock?.('draw', time, u) ?? u);
        if (!fixedRoute)
          n._routes = [
            [a, 1 - u],
            [b, u],
          ];
      }
      const paths = dynamicPath ? alignPaths(a.points, b.points) : fixedPaths;
      if (paths) {
        n.points = paths[0] === paths[1] ? paths[0] : paths[0].map((p, i) => between(p, paths[1][i], u));
        n.draw = mix(a.draw ?? 1, b.draw ?? 1, clock?.('draw', time, u) ?? u);
      }
      if (a.pin || b.pin || a.follow || b.follow)
        n._bindings = [
          [a, 1 - u],
          [b, u],
        ];
      n.fill = mixPaint(a.fill, b.fill, u);
      n.stroke = mixPaint(a.stroke, b.stroke, u);
      return n;
    };
  }

  return tween;
}
