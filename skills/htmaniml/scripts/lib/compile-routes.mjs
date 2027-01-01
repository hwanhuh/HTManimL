import { projectPoint } from '../../assets/projection.mjs';
import { finite, fail } from './validation.mjs';
// Node types persist across the deck. References resolve only within a frame.

export function resolveRoutes(prepared, nodeTypes, space, where) {
  const index = new Map();
  for (const node of prepared) {
    if (index.has(node.id)) fail(where, 'duplicate node id ' + node.id);
    if (nodeTypes.has(node.id) && nodeTypes.get(node.id) !== node.type)
      fail(where, 'node ' + node.id + ' changed type, assign a distinct ID');
    nodeTypes.set(node.id, node.type);
    index.set(node.id, node);
  }
  for (const node of prepared) {
    if (node.readout != null) {
      const { view, property, points } = node.readout,
        panel = index.get(view);
      if (
        node.type !== 'text' ||
        node.number == null ||
        panel?.type !== 'view3d' ||
        !['distance', 'fov', 'heightPercent'].includes(property)
      )
        fail(where, 'readout needs numberText, a view3d ID and distance, fov or heightPercent');
      if (
        property === 'heightPercent' &&
        (!Array.isArray(points) ||
          points.length !== 2 ||
          points.some((p) => !Array.isArray(p) || p.length !== 3 || !p.every(finite)))
      )
        fail(where, 'heightPercent needs two world points');
    }
    if (node.pin?.math != null) {
      const parent = index.get(node.pin.math);
      if (node.pin.view != null || parent?.type !== 'math' || !parent.terms?.includes(node.pin.term))
        fail(where, 'unknown math pin ' + node.pin.math + ' / ' + node.pin.term + ' on ' + node.id);
    } else if (node.pin) {
      const panel = index.get(node.pin.view);
      if (panel?.type !== 'view3d') fail(where, 'unknown pin viewport ' + node.pin.view);
      let projected;
      try {
        projected = projectPoint(panel, node.pin.point, undefined, space.meshes, space.buffers);
      } catch (err) {
        fail(where + ' / ' + node.id + ' / pin', err.message);
      }
      if (!projected) fail(where, 'pin outside camera depth range');
      const [dx, dy] = node.offset ?? [0, 0];
      node.x = projected[0] + dx;
      node.y = projected[1] + dy;
    }
    if (node.follow != null && !['link', 'polyline'].includes(index.get(node.follow)?.type))
      fail(where, 'unknown trace ' + node.follow);
    const parent = index.get(node.pin?.view);
    if (parent) {
      node.fixed ??= parent.fixed ?? false;
      if (!!parent.fixed !== node.fixed) fail(where, 'binding and target must share camera space');
    }
  }
  for (const node of prepared.filter((node) => node.type === 'link')) {
    for (const end of ['source', 'target']) {
      const key = node[end],
        term = node[end + 'Term'];
      if (!index.has(key)) fail(where, 'link ' + node.id + ' missing endpoint ' + key);
      if (term != null && (index.get(key).type !== 'math' || !index.get(key).terms?.includes(term)))
        fail(where, 'link ' + node.id + ' unknown ' + end + 'Term ' + term + ' on ' + key);
      if (!['rect', 'circle', 'text', 'math', 'image', 'view3d'].includes(index.get(key).type))
        fail(where, 'link ' + node.id + ' expects rect, circle, math or text endpoints');
    }
  }

  // Visit dependencies first so a chain of followers inherits the camera
  // space of its ultimate target even if the author lists it in reverse.
  const resolved = new Set(),
    visiting = new Set();
  function validateRoute(node) {
    if (resolved.has(node)) return;
    if (visiting.has(node)) fail(where, 'cyclic link or follow at ' + node.id);
    visiting.add(node);
    if (node.pin?.math != null) {
      const parent = index.get(node.pin.math);
      validateRoute(parent);
      node.fixed ??= !!parent.fixed;
      if (!!parent.fixed !== node.fixed) fail(where, 'binding and target must share camera space');
    }
    if (node.follow) validateRoute(index.get(node.follow));
    if (node.type === 'link') {
      const ends = [index.get(node.source), index.get(node.target)];
      ends.forEach(validateRoute);
      node.fixed ??= !!ends[0].fixed;
      if (ends.some((end) => !!end.fixed !== node.fixed))
        fail(where, 'link and endpoints must share camera space');
    }
    if (node.follow) {
      const trace = index.get(node.follow);
      node.fixed ??= !!trace.fixed;
      if (!!trace.fixed !== node.fixed) fail(where, 'binding and target must share camera space');
    }
    visiting.delete(node);
    resolved.add(node);
  }
  prepared.forEach(validateRoute);
}
