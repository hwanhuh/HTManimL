// Layout queries term bounds during fitting. Routes also use the fitted
// layout when converting a local attachment point to stage coordinates.

function createRoutes({ anchor, getTerms, getLayout, deck, drawSpace, live }) {
  function tip(trace) {
    const point = trace?.points?.at(-1);
    if (!point) return;
    if (!trace.angle) return trace._pose ? getLayout().point(trace._pose, point) : point;
    const [cx, cy] = trace.pivot ?? trace.points[0],
      r = (trace.angle * Math.PI) / 180;
    const x = point[0] - cx,
      y = point[1] - cy;
    const end = [cx + x * Math.cos(r) - y * Math.sin(r), cy + x * Math.sin(r) + y * Math.cos(r)];
    return trace._pose ? getLayout().point(trace._pose, end) : end;
  }
  // Resolve a split or merge once, at the corresponding endpoint. The live
  // source may travel elsewhere while the copy follows an independent path.
  function endpoint(map, id, lang) {
    const n = map.get(id);
    if (n?.pin?.math) {
      const point = termPoint(endpoint(map, n.pin.math, lang), n.pin.term, lang);
      if (point) return { ...n, x: point[0] + (n.offset?.[0] ?? 0), y: point[1] + (n.offset?.[1] ?? 0) };
    }
    if (!n?.follow) return n;
    const path = map.get(n.follow);
    const points =
      path.type === 'link'
        ? routePoints(path, (key) => endpoint(map, key, lang), lang)
        : tracing(path.points, path.draw ?? 1);
    const [x, y] = tip({ ...path, points }),
      [dx, dy] = n.offset ?? [0, 0];
    return { ...n, x: x + dx, y: y + dy };
  }
  const direction = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1], center: [0, 0] };
  function port(node, side, gap, lang, at = 0.5) {
    const pivot = anchor(node, lang),
      [dx, dy] = direction[side];
    const [x, y, w, h] =
      node._pose && (node.type === 'text' || node.type === 'math') ? getLayout().portBox(node, lang) : pivot;
    if (node._pose) gap /= node._pose.scale;
    const rad = ((node.angle || 0) * Math.PI) / 180,
      ux = dx * (w + gap) + Math.abs(dy) * (2 * at - 1) * w,
      uy = dy * (h + gap) + Math.abs(dx) * (2 * at - 1) * h;
    const [cx, cy] = node.pivot ?? pivot,
      px = x + ux - cx,
      py = y + uy - cy;
    const p = [cx + px * Math.cos(rad) - py * Math.sin(rad), cy + px * Math.sin(rad) + py * Math.cos(rad)];
    return node._pose ? getLayout().point(node._pose, p) : p;
  }
  function termNode(n, name, lang, other, peer, arrival) {
    if (!n || name == null) return n;
    // Both poses of a retargeted wire or pin must use the travelling
    // occurrence, even when the source stays on screen as a separate copy.
    const handoff =
      peer &&
      peer.id !== n.id &&
      (getTerms().transfer(n, name, peer.id, other) || getTerms().transfer(peer, other, n.id, name));
    const box = handoff || getTerms().locate(n, name, lang, peer && peer.id !== n.id ? null : other, arrival);
    if (!box) return null;
    const [x, y, w, h, angle] = box;
    return {
      type: 'rect',
      _pose: angle == null ? n._pose : null,
      x: x - w / 2,
      y: y - h / 2,
      w,
      h,
      angle: angle ?? n.angle,
      pivot: angle == null ? (n.pivot ?? anchor(n, lang)) : [x, y],
    };
  }
  function termPoint(n, name, lang, other, peer, arrival) {
    const mark = termNode(n, name, lang, other, peer, arrival);
    return mark && port(mark, 'center', 0, lang);
  }
  function route(n, get, lang, other, arrival) {
    const endpointMark = (key) =>
      termNode(
        get(n[key]),
        n[key + 'Term'],
        lang,
        other?.[key + 'Term'],
        other?.[key + 'Term'] && other[key] !== n[key] ? get(other[key]) : null,
        arrival,
      );
    const a = endpointMark('source'),
      b = endpointMark('target');
    if (!a || !b) return null;
    const start = port(a, n.sourceSide, n.gap, lang, n.sourceAt),
      end = port(b, n.targetSide, n.gap, lang, n.targetAt);
    const [x, y] = start,
      [u, v] = end;
    if (n.bend === 'x') {
      const k = mix(x, u, n.bendAt);
      return [start, [k, y], [k, v], end];
    }
    if (n.bend === 'y') {
      const k = mix(y, v, n.bendAt);
      return [start, [x, k], [u, k], end];
    }
    return [start, end];
  }
  function routePoints(n, get, lang) {
    if (!n._routes) {
      const points = route(n, get, lang);
      return points && tracing(points, n.draw ?? 1);
    }
    const poses = n._routes;
    const routes = poses.flatMap(([p, w], i) =>
      w > 0 ? [[route(p, get, lang, poses[1 - i]?.[0], i === 1), w]] : [],
    );
    let points = routes[0][0];
    if (routes.length === 2 && points && routes[1][0]) {
      const [a, b] = alignPaths(points, routes[1][0]);
      points = a.map((p, i) => between(p, b[i], routes[1][1]));
    }
    return points && tracing(points, n.draw ?? 1);
  }

  function resolveOverlays(raw, lang) {
    const state = new Map();
    // Resolve live endpoints before their paths and followers, regardless
    // of layer order. Opposite dependency orders may meet during a handoff.
    function resolve(id) {
      if (state.has(id)) return state.get(id);
      let n = raw.get(id);
      if (!n || !(n.readout || n.type === 'link' || n._bindings || n.pin || n.follow)) return n;
      // Store the uncorrected mark as the recursion guard for handoffs.
      state.set(id, n);
      if (n.readout) {
        const { view, property, points } = n.readout,
          panel = raw.get(view);
        let value = panel?.camera[property];
        if (panel && property === 'heightPercent') {
          const [a, b] = points.map((p) => projectPoint(panel, p, live.get(view)?._orbit));
          if (a && b) value = (100 * Math.abs(a[1] - b[1])) / panel.h;
        }
        n = Number.isFinite(value) ? setNumber({ ...n }, value, lang) : { ...n, opacity: 0 };
      }
      if (n.type === 'link') {
        const points = routePoints(n, resolve, lang);
        const q = { ...n, points, opacity: !points || n.draw === 0 ? 0 : n.opacity };
        state.set(id, q);
        return q;
      }
      if (!(n._bindings || n.pin || n.follow)) {
        state.set(id, n);
        return n;
      }
      const q = { ...n };
      let unavailable = 0;
      const bindings = n._bindings ?? [[n, 1]];
      for (const [pose, w] of bindings) {
        const { pin, follow, offset = [0, 0] } = pose;
        if (w <= 0 || (!pin && !follow)) continue;
        let point;
        if (pin?.math) {
          const parent = resolve(pin.math);
          const other = bindings.find(([mark]) => mark !== pose && mark.pin?.math)?.[0].pin;
          const peer = other && other.math !== pin.math ? resolve(other.math) : null;
          if (parent?.opacity > 0 || peer?.opacity > 0)
            point = termPoint(parent, pin.term, lang, other?.term, peer, pose === bindings[1]?.[0]);
        } else if (pin) {
          const panel = raw.get(pin.view);
          const subject = pointObject(pin.point);
          const present =
            !subject ||
            panel?.objects.some(
              (o) => o.id === subject && (o.glyph ? o.size > 0 : o.scale.some((s) => s > 0)),
            );
          if (panel?.opacity > 0 && present)
            point = projectPoint(
              panel,
              pin.point,
              live.get(pin.view)?._orbit,
              deck.meshes,
              drawSpace.buffers,
            );
        } else {
          const trace = resolve(follow);
          point = tip(trace);
        }
        if (!point) {
          unavailable += w;
          continue;
        }
        q.x += w * (point[0] + offset[0] - pose.x);
        q.y += w * (point[1] + offset[1] - pose.y);
      }
      q.opacity *= Math.max(0, 1 - unavailable);
      state.set(id, q);
      return q;
    }

    return resolve;
  }
  return { resolveOverlays, termNode, endpoint, port };
}
