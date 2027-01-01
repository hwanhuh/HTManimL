// Compound helpers emit ordinary scene nodes. Nothing runs on the playback clock.
import {rect, text, line, path, polyline} from './shapes.mjs';
import {expr} from './bindings.mjs';
export {parametric, sampleCurve} from './curves.mjs';

function check(ok, message) {
  if (!ok) throw new RangeError(message);
}
const positive = n => Number.isFinite(n) && n > 0;
const optionsAt = (v, ...args) => typeof v === 'function' ? v(...args) : v;
const sameTime = ({delay, span, via, enterFrom, exitTo, opacity}) =>
  Object.fromEntries(Object.entries({delay, span, via, enterFrom, exitTo, opacity})
    .filter(([, value]) => value !== undefined));

/** Offset starts while giving every element an equal duration. */
export function stagger(i, count, spread = 0.32) {
  check(Number.isSafeInteger(count) && Number.isSafeInteger(i) && i >= 0 && i < count,
    'stagger expects a zero-based index in [0, count)');
  check(Number.isFinite(spread) && spread >= 0 && spread <= 0.95, 'spread must be in [0, 0.95]');
  if (count === 1) return {delay: 0, span: 1};
  return {delay: spread * (i / (count - 1)), span: 1 - spread};
}

/** Upper-left origin, row-major order. Supply semantic keys when permuting cells. */
export function grid(id, x, y, rows, cols, {
  cell = 48, w = cell, h = cell, gap = 5, values, keys,
  style, labelStyle, spread = 0
} = {}) {
  const n = rows * cols;
  check(Number.isSafeInteger(rows) && rows > 0 && Number.isSafeInteger(cols) && cols > 0,
    id + ': expected positive integer rows and cols');
  check(positive(w) && positive(h) && Number.isFinite(gap) && gap >= 0,
    id + ': invalid cell width, height or gap');
  if (values != null) check(values.length === n, id + ': one value per cell required');
  if (keys != null) check(keys.length === n && new Set(keys.map(String)).size === n,
    id + ': one unique key per cell required');
  const nodes = [];
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / cols), col = i % cols;
    const left = x + col * (w + gap), top = y + row * (h + gap);
    const key = id + '-' + (keys?.[i] ?? i);
    const box = {
      fill: '$surface', stroke: '$line', strokeWidth: 1.5, rx: Math.min(5, w / 6, h / 6),
      ...(spread ? stagger(i, n, spread) : {}), ...optionsAt(style, i, row, col)
    };
    nodes.push(rect(key, left, top, w, h, box));
    const value = values?.[i];
    if (value != null && value !== '') {
      nodes.push(text(key + '-label', left + w / 2, top + h / 2,
        typeof value === 'object' ? value : String(value), {
          align: 'middle', size: Math.min(28, h * 0.54), maxWidth: w * 0.86,
          font: 'mono', fill: '$ink', ...sameTime(box), ...optionsAt(labelStyle, i, row, col)
        }));
    }
  }
  return nodes;
}

export function strip(id, x, y, values, opts = {}) {
  const list = typeof values === 'string' ? Array.from(values) : values;
  check(Array.isArray(list), id + ': strip expects a string or an array of values');
  return grid(id, x, y, 1, list.length, {...opts, values: list});
}

// With equal foreshortening of all three unit axes the viewing direction is
// (1, 1, 1). Integer coordinates are voxel centers. Higher z projects upward.
const cos30 = Math.sqrt(3) / 2;
const digits = v => +v.toFixed(3);
const quad = corners => corners.map(([x,y],i) =>
  (i ? 'L' : 'M') + digits(x) + ' ' + digits(y)).join(' ') + ' Z';
function shade(color, brightness) {
  return '#' + color.slice(1).match(/../g).map(byte =>
    Math.round(parseInt(byte, 16) * brightness).toString(16).padStart(2, '0')).join('');
}

/** Flatten a cube into an arbitrary rectangle while preserving face identities. */
export function voxelTile(id, point, x, y, w, h, options={}) {
  check(Array.isArray(point) && point.length===3 && point.every(Number.isSafeInteger),
    id + ': expected integer [x, y, z]');
  check([x,y].every(Number.isFinite) && positive(w) && positive(h), id + ': invalid tile bounds');
  const key=id+'-'+point.join('_');
  const a=[x,y], b=[x+w,y], c=[x+w,y+h], d=[x,y+h];
  const face=(name,corners)=>path(key+'-'+name,quad(corners),
    {fill:'$accent',stroke:'none',strokeWidth:0,...options});
  return [face('left',[d,c,c,d]),face('right',[c,b,b,c]),face('top',[a,b,c,d])];
}

/** Same voxel and face IDs in both layouts. Width is the entire unfolded row. */
export function voxels(id, points, {
  x = 800, y = 490, size = 26, mode = 'iso', width = 1120, height = 32,
  gap, color = '#68d5ff', spread = 0, style
} = {}) {
  check(mode === 'iso' || mode === 'strip', id + ': mode must be iso or strip');
  check(Array.isArray(points), id + ': expected an array of voxel centers');
  if (!points.length) return [];
  const n = points.length, cell = width / n;
  gap ??= mode === 'iso' ? 0 : Math.min(3, cell * 0.2);
  check(positive(size) && positive(width) && positive(height) && Number.isFinite(gap)
    && gap >= 0 && gap < (mode === 'iso' ? size : cell), id + ': invalid size or gap');

  let xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity;
  const seen = new Set();
  const projected = points.map((point, i) => {
    check(Array.isArray(point) && point.length === 3 && point.every(Number.isSafeInteger),
      id + ': expected integer [x, y, z] at index ' + i);
    const key = id + '-' + point.join('_');
    check(!seen.has(key), id + ': duplicate voxel at ' + point);
    seen.add(key);
    const [a,b,c] = point;
    const u = (a - b) * cos30 * size, v = ((a + b) / 2 - c) * size;
    xmin = Math.min(xmin,u); xmax = Math.max(xmax,u);
    ymin = Math.min(ymin,v); ymax = Math.max(ymax,v);
    return {i, key, u, v, depth:a+b+c};
  });
  // Painter order is independent of the token ordering in the input.
  projected.sort((a,b) => a.depth - b.depth || a.i - b.i);
  const nodes = [];
  for (const {i,key,u,v} of projected) {
    let top, left, right;
    if (mode === 'iso') {
      const cx = x + u - (xmin + xmax) / 2, cy = y + v - (ymin + ymax) / 2;
      const s = size - gap, dx = cos30 * s;
      const a = [cx, cy - s], b = [cx + dx, cy - s/2], c = [cx, cy], d = [cx - dx, cy - s/2];
      const e = [cx - dx, cy + s/2], f = [cx, cy + s], g = [cx + dx, cy + s/2];
      top = [a,b,c,d]; left = [d,c,f,e]; right = [c,b,g,f];
    } else {
      const start = x - width / 2 + i * (width + gap) / n;
      const end = start + (width - (n - 1) * gap) / n;
      const a = [start, y-height/2], b = [end, y-height/2];
      const c = [end, y+height/2], d = [start, y+height/2];
      // Preserve corner correspondence. Side faces fold into the edges.
      top = [a,b,c,d]; left = [d,c,c,d]; right = [c,b,b,c];
    }
    const base = optionsAt(color, i, points[i]);
    check(typeof base === 'string' && /^#[0-9a-f]{6}$/i.test(base),
      id + ': voxel color must be a six-digit hex color');
    const motion = spread ? stagger(i, n, spread) : {};
    const face = (name,corners,fill) => path(key + '-' + name, quad(corners),
      {fill, stroke:'none', strokeWidth:0, ...motion, ...optionsAt(style,i,points[i],name)});
    nodes.push(face('left',left,shade(base,0.68)),
      face('right',right,shade(base,0.46)),face('top',top,base));
  }
  return nodes;
}

const defaultTick = x => String(+x.toPrecision(6));
const domainOK = d => Array.isArray(d) && d.length === 2 && d.every(Number.isFinite) && d[0] < d[1];
function ticks(domain, spec) {
  const [lo, hi] = domain;
  if (Array.isArray(spec)) {
    check(spec.every(x=>Number.isFinite(x) && x>=lo && x<=hi), 'Ticks must lie inside the domain');
    return spec;
  }
  check(Number.isSafeInteger(spec) && spec >= 0, 'Expected ticks array or nonnegative interval count');
  if (!spec) return [];
  return Array.from({length:spec+1},(_,i) => ((spec-i)*lo + i*hi) / spec);
}

/** Return both the background marks and the exact projection used for the data. */
export function axes(id, x, y, w, h, {
  xDomain = [0,1], yDomain = [0,1], xTicks = 4, yTicks = 4,
  formatX = defaultTick, formatY = defaultTick, gridLines = true
} = {}) {
  check(positive(w) && positive(h) && domainOK(xDomain) && domainOK(yDomain),
    id + ': expected positive dimensions and increasing finite domains');
  const [x0,x1] = xDomain, [y0,y1] = yDomain;
  const at = (a,b) => {
    check(Number.isFinite(a) && Number.isFinite(b), id + ': invalid data coordinate');
    return [x + w*(a-x0)/(x1-x0), y + h*(y1-b)/(y1-y0)];
  };
  const nodes = [];
  const rules = {stroke:'$line',strokeWidth:1};
  const label = {font:'mono',fill:'$muted',size:19};
  ticks(xDomain,xTicks).forEach((v,i)=>{
    const [cx] = at(v,y0);
    if (gridLines && v!==x0) nodes.push(line(id+'-vx'+i,cx,y,cx,y+h,rules));
    nodes.push(text(id+'-x'+i,cx,y+h+25,String(formatX(v)),{...label,align:'middle'}));
  });
  ticks(yDomain,yTicks).forEach((v,i)=>{
    const [,cy] = at(x0,v);
    if (gridLines && v!==y0) nodes.push(line(id+'-hy'+i,x,cy,x+w,cy,rules));
    nodes.push(text(id+'-y'+i,x-14,cy,String(formatY(v)),{...label,align:'end'}));
  });
  const spine = {stroke:'$muted',strokeWidth:1.5};
  nodes.push(line(id+'-bottom',x,y+h,x+w,y+h,spine),line(id+'-left',x,y,x,y+h,spine));
  // Same map, compiled into scalar slots when either input is a live value.
  const point=(a,b)=>[
    expr.add(x,expr.div(expr.mul(w,expr.sub(a,x0)),x1-x0)),
    expr.add(y,expr.div(expr.mul(h,expr.sub(y1,b)),y1-y0))
  ];
  return {nodes, at, point};
}

export function plot(id, chart, pairs, style={}) {
  check(Array.isArray(pairs) && pairs.length >= 2, id + ': plot needs at least two points');
  return polyline(id,pairs.map(point=>chart.at(...point)),
    {fill:'none',stroke:'$accent',strokeWidth:4,...style});
}
