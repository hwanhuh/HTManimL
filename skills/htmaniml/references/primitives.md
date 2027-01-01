# Technical diagrams

Destructure these helpers from the object passed to the default export of your author file. Put their results in a step’s `nodes` array. Use the same ID on consecutive steps for the thing that changes. Check the midpoint of a move when labels cross.

## Rearrange a matrix or bit field

For a tensor becoming a sequence, follow a single colored element across the change. Separate the rows horizontally while they still occupy distinct heights. Once each cell has its own column, collapse the rows vertically. This keeps cell 4 from covering label 3. This example creates two complete steps.

```js
const values = Array.from({length: 12}, (_, i) => i)
const options = {
  cell: 82, gap: 8,
  style: i => i === 5 ? {fill: '$accent', stroke: 'none'} : {},
  labelStyle: i => i === 5 ? {fill: '$bg'} : {}
}
const rows = Array.from({length:3},(_,r)=>strip('t',264+360*r,351+90*r,values.slice(r*4,r*4+4),{
  ...options,keys:values.slice(r*4,r*4+4),style:i=>options.style(4*r+i),labelStyle:i=>options.labelStyle(4*r+i)
}))
const steps = [
  {nodes: [grid('t', 624, 351, 3, 4, {...options, values})]},
  {duration:1950, beats:[{at:.48,nodes:rows}],captionAt:.94,
   nodes: [strip('t', 264, 442, values, options)],
   caption: 'Row 1, column 1 maps to offset 5 with zero-based indexing.'}
]
```

- `grid(id, x, y, rows, cols, options)` uses an upper-left origin and row-major order. A cell defaults to 48 × 48 with a gap of 5. Set `cell` or use `w` and `h` separately. Total width is `cols*w + (cols-1)*gap`.
- `values` is an optional flat array containing one item per cell. Use numbers, strings, translation objects or null for blanks. `strip(id, x, y, values, options)` is the one-row form and also accepts a string such as `'0111111000000000'`.
- `style` and `labelStyle` take rect and text options respectively, either directly or via `(index,row,col) => options`. Cell IDs are `t-0`, `t-1`, … and label IDs append `-label`. A link can target the cell itself. Align its port with the direction of travel.
- For a permutation pass a unique `keys` array in the same order as the values. Changing `[a,b,c]` to `[b,c,a]` with the corresponding keys moves **a** to the last slot even if all labels are identical. With no keys the positions retain their identities as their contents change.

## Unfold discrete 3D cells

In the [working voxel sequence](recipes/unpack.mjs), each occupied cell keeps its own ID through the packing step. Select one visible cell before movement. First clear depth and assign a distinct horizontal slot to every cell, then close the rows. Count only after the row settles.

```js
const cells = []
for (let x=0; x<5; ++x)
  for (let y=0; y<5; ++y)
    for (let z=0; z<4; ++z)
      if (x === 0 || y === 0 || z === 0) cells.push([x,y,z])

const color = (i, [x,y,z]) => z === 0 ? '#68d5ff' : '#ffbe72'
const steps = [
  {nodes: [voxels('shape', cells, {size: 52, color})]},
  {nodes: [voxels('shape', cells, {
    mode: 'strip', width: 1160, height: 50, color, spread: 0.16
  })], duration: 1300, caption: cells.length + ' occupied cells → ' + cells.length + ' tokens'}
]
```

`voxels(id, points, options)` treats each unique integer triple as one cell center. The default isometric projection looks along the body diagonal with +z pointing up. Set `x` and `y` to position the **center** of the projected bounding box (default 800, 490). A projected axis step spans `size` pixels. `gap` shrinks individual cubes. An empty input returns no nodes.

Each voxel contributes three SVG quadrilaterals, keyed by its coordinates. Give the helper a six-digit hex `color` or a callback returning one. The two side faces shade automatically and collapse onto edges when unfolded. Strip order follows the **input array**, independent of depth sorting. Its `width` includes all gaps. To compare counts, keep token pitch constant across strips of different lengths with `width: points.length * pitch - gap` and the same explicit `gap`. Set a common left edge with `x: left + width / 2`. Use small illustrative sets and label any subsampling.

For a cutaway, pass `style: (i, [x,y,z], face) => z > 2 ? {opacity:0} : {}` to `voxels`. Keep hidden cells in the input to hold the original projection center. For a custom slice or layout, `voxelTile('shape', [x,y,z], left, top, w, h, {fill:'#68d5ff'})` folds the same three faces into a rectangle at the given coordinates. Use the same prefix and integer triple as the original projection.

## Plot on a shared scale

```js
const chart = axes('signal', 175, 275, 1230, 430, {
  xDomain: [0, 1], yDomain: [-1, 1], xTicks: 4, yTicks: [-1, 0, 1],
  formatX: t => (1000 * t) + ' ms'
})
const wave = Array.from({length: 101}, (_,i) => [i/100, Math.sin(2*Math.PI*i/100)])
const nodes = [
  chart.nodes,
  plot('samples', chart, wave, {stroke: '$accent', strokeWidth: 5}),
  circle('peak', ...chart.at(0.25, 1), 9, {fill: '$accent2'})
]
```

`axes(id, x, y, w, h, options)` describes the plot rectangle from the upper left. Leave room for text below and to its left. Both domains default to [0, 1] and must increase. Values map linearly, increasing upward on the y-axis. Tick options accept an interval count (default 4, zero hides ticks) or a list of values. `formatX` and `formatY` return labels. Set `gridLines: false` to suppress grid lines.

`plot(id, chart, pairs, style)` joins at least two points in input order. Coordinates outside the domains extrapolate. For curve morphs keep sample counts and x positions fixed. Never imply a measured trend from schematic data.

Use [`parametric` and `sampleCurve`](curves.md) for a trace ending at a live input or an adaptive plot split at explicit breaks.

## Stage the motion

`stagger(i, count, spread = 0.32)` returns normalized `{delay, span}` to spread starts over the first part of a transition. Spread these properties into a destination node’s options. All nodes receive equal time, the last one ends exactly at the destination, and a singleton gets the whole transition. Grids, strips and voxels accept `spread` directly and default to moving together. Use sequential timing when order carries meaning.
