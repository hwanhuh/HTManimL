function sheet() {
  const svg = element('svg');
  attrs(svg, { viewBox: '0 0 1600 900', 'aria-hidden': true });
  return svg;
}

function createLayers({ stage, base, defs, prefix, deck, drawSpace, layout, live, text }) {
  const { anchor, drawMath, drawInline, drawText } = text;
  let worldGroups, clipLayers;
  const arrowIds = new Map();
  function marker(color) {
    if (!arrowIds.has(color)) {
      const m = element('marker'),
        head = element('path'),
        id = prefix + 'arrow-' + arrowIds.size;
      attrs(m, {
        id,
        viewBox: '0 0 14 14',
        markerUnits: 'userSpaceOnUse',
        markerWidth: 15,
        markerHeight: 15,
        refX: 12,
        refY: 7,
        orient: 'auto',
      });
      attrs(head, { d: 'M1 1 L13 7 L1 13 L4 7 Z', fill: color });
      m.append(head);
      defs.append(m);
      arrowIds.set(color, id);
    }
    return 'url(#' + arrowIds.get(color) + ')';
  }
  function paint(el, n, state, lang, camera, notify) {
    const [z, dx, dy] = n.fixed || n.id.startsWith('@') ? [1, 0, 0] : camera;
    attr(el, 'opacity', n.opacity);
    if (n.type === 'view3d') {
      const [x, y] = n.pivot ?? [n.x + n.w / 2, n.y + n.h / 2];
      Object.assign(el.style, {
        left: (n.x * z + dx) / 16 + '%',
        top: (n.y * z + dy) / 9 + '%',
        width: (n.w * z) / 16 + '%',
        height: (n.h * z) / 9 + '%',
        opacity: n.opacity,
        visibility: n.opacity <= 0 ? 'hidden' : 'visible',
        transformOrigin: ((x - n.x) * 100) / n.w + '% ' + ((y - n.y) * 100) / n.h + '%',
        transform: n.angle ? 'rotate(' + n.angle + 'deg)' : 'none',
      });
      if (n.opacity > 0) drawSpace(el, n, notify);
      return;
    }
    if (n.opacity <= 0) return;
    attrs(el, {
      fill: n.fill,
      stroke: n.stroke,
      'stroke-width': n.strokeWidth,
      'stroke-dasharray': n.dash,
      'stroke-linecap': n.cap || 'round',
      'stroke-linejoin': 'round',
      'marker-end': n.arrow ? marker(n.stroke) : null,
    });
    let transform = !worldGroups && (z !== 1 || dx || dy) ? `translate(${dx} ${dy}) scale(${z})` : '';
    if (n._pose || el._attrs['data-frame-clip'] != null) layout.clip(el, n, lang, [z, dx, dy]);
    if (n._pose) {
      const { x, y, c, s } = n._pose;
      transform += ' matrix(' + [c, s, -s, c, x, y].join(' ') + ')';
    }
    if (n.angle) {
      const [cx, cy] = n.pivot ?? anchor(n, lang);
      transform += (transform ? ' ' : '') + `rotate(${n.angle} ${cx} ${cy})`;
    }
    attr(el._frame ?? el, 'transform', transform || null);
    switch (n.type) {
      case 'rect': {
        // Review can distinguish a selected label resizing its own outline
        // from a discontinuity in the position of either mark.
        const label = n._fit?.ids.length === 1 && state.get(n._fit.ids[0]);
        el._fitLabel = label?.bind?.text != null ? live.get(label.id) : null;
        attrs(el, { x: n.x, y: n.y, width: n.w, height: n.h, rx: n.rx });
        break;
      }
      case 'circle':
        attrs(el, { cx: n.x, cy: n.y, r: n.r });
        break;
      case 'line':
        attrs(el, { x1: n.x1, y1: n.y1, x2: n.x2, y2: n.y2 });
        break;
      case 'polyline':
        attr(el, 'data-draw', n.draw ?? 1);
        attr(el, 'points', n.points.join(' '));
        break;
      case 'link':
        attr(el, 'data-draw', n.draw ?? 1);
        attr(el, 'd', n.points ? 'M ' + n.points.map((p) => p.join(' ')).join(' L ') : '');
        break;
      case 'path':
        attr(el, 'd', n.d);
        break;
      case 'math':
        drawMath(el, n, lang);
        break;
      case 'image':
        attrs(el, {
          x: n.x,
          y: n.y,
          width: n.w,
          height: n.h,
          href: deck.images[n.image],
          role: 'img',
          'aria-label': localized(n.alt, lang),
        });
        break;
      case 'text':
        if (n.rich) {
          attr(el, 'data-inline', '');
          drawInline(el, n, lang);
        } else drawText(el, n, lang);
        break;
    }
  }

  function mount(fromPose, toPose, fromNodes, toNodes, ids, planNode) {
    for (const [id, el] of live)
      if (!fromNodes.has(id) && !toNodes.has(id)) {
        (el._frame ?? el).remove();
        live.delete(id);
      }
    // Preserve paint order across fixed marks and 3D panels. A bound
    // camera moves each consecutive SVG run with one parent transform.
    base.replaceChildren(defs);
    stage.replaceChildren(base);
    worldGroups = fromPose.camera2d?.bind || toPose.camera2d?.bind ? [] : null;
    clipLayers = fromPose.camera2d?.viewport || toPose.camera2d?.viewport ? [] : null;
    let parent = stage,
      layer = base,
      group = null;

    return ids.map((id) => {
      const src = fromNodes.get(id),
        dst = toNodes.get(id),
        type = (src || dst).type;
      if (!live.has(id)) {
        const el =
          type === 'view3d'
            ? document.createElement('div')
            : element((src || dst).rich ? 'g' : type === 'link' ? 'path' : type === 'math' ? 'svg' : type);
        if (type === 'view3d') el.className = 'scene3d';
        // WebKit ignores transforms on a nested SVG viewport. Apply
        // camera and rotation to a group enclosing the typeset ink.
        if (type === 'math') {
          el._frame = element('g');
          el._frame.append(el);
        }
        el.dataset.id = id;
        live.set(id, el);
      }
      const el = live.get(id),
        world = !(dst ?? src).fixed && !id.startsWith('@');
      if (clipLayers && world !== (parent !== stage)) {
        parent = stage;
        layer = group = null;
        if (world) {
          parent = document.createElement('div');
          parent.dataset.cameraClip = '';
          clipLayers.push(parent);
          stage.append(parent);
        }
      }
      if (type === 'view3d') {
        parent.append(el);
        layer = group = null;
      } else {
        if (!layer) {
          layer = sheet();
          parent.append(layer);
        }
        if (worldGroups && world) {
          if (!group) {
            group = element('g');
            worldGroups.push(group);
            layer.append(group);
          }
        } else group = null;
        (group ?? layer).append(el._frame ?? el);
      }

      return planNode(id, el, src, dst);
    });
  }
  function moveCamera(camera, left, right, cameraTime) {
    if (worldGroups) {
      const [z, x, y] = camera,
        transform = `translate(${x} ${y}) scale(${z})`;
      for (const group of worldGroups) attr(group, 'transform', transform);
    }
    if (clipLayers) {
      const full = [0, 0, 1600, 900],
        end = right?.viewport ?? full;
      const viewport = (left?.viewport ?? full).map((v, i) => mix(v, end[i], cameraTime));
      const [x, y, w, h] = viewport;
      const inset = `inset(${y / 9}% ${(1600 - x - w) / 16}% ${(900 - y - h) / 9}% ${x / 16}%)`;
      for (const layer of clipLayers) {
        layer._viewport = viewport;
        layer.style.clipPath = inset;
      }
    }
  }
  function resetMarkers() {
    arrowIds.clear();
    defs.replaceChildren();
  }
  return { mount, paint, moveCamera, resetMarkers };
}
