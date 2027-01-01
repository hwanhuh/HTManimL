# Measured 2D layout

Run the [speed example](recipes/layout.mjs). Six cards open from a row into two columns and return to the original drawing. Switch to Korean to see the cards resize. The source keeps a single copy of the opening pose and uses it again for the last step.

## Move a diagram in local coordinates

```js
const body = arrange('body', [
  text('name', 0, 0, {en:'One minute', ko:'1분'}, {size:28}),
  math('value', 0, 0, tex`60\,\mathrm{s}`, {size:46})
], {columns:1, gap:18});

const card = (x, angle=0, scale=1) => frame2d('card', [
  surround('edge', 'body', {pad:[24,18], rx:12, fill:'$surface'}),
  body
], {x, y:460, angle, scale});

const home = card(430);
const steps = [
  {nodes:home},
  {nodes:card(1140, 15, 1.3), duration:1400},
  {nodes:home, duration:1400}
];
```

- `frame2d(id, children, {x:0,y:0,scale:1,angle:0,pivot:[0,0]})` accepts one SVG mark, another frame or nested arrays. Use a distinct, stable name for each frame and mark. Each level applies positive uniform scale and clockwise rotation in degrees about its local pivot, then adds its translation. Inside children use local coordinates. A mark can still have its own angle and pivot. Angles interpolate literally, so 0 to 360 makes a full turn.
- The helpers return copies of ordinary marks. Their IDs and paint order survive nesting. Reuse a pose to return to it. Keep the same frame hierarchy for a rigid move. When a mark changes parents, its old and new transforms blend in their nearest common frame.
- A timeline target like `'$card'` selects every mark inside the frame. The same name without the dollar sign works in a bridge selection. Plain `group` keeps nested selections too. Each mark samples its ancestor transforms on its own movement clock. Give all the parts the same clock to keep them together. Staggering the parts will separate them. A bridge measures the subset in each beat, so keep a whole arrangement together to preserve its spacing.
- Add `clip:[width,height]` to a frame for a window centered at its local origin. Nested windows intersect. Keep the clipping frames in the same hierarchy at both ends. Their dimensions animate with the frame. Clipping affects paint only. Measurements, ports and paths still use the full geometry. Check rotated clips visually, especially near the corners.

## Place items by their bounds

```js
const notes = [
  nextTo(text('note', 0, 0, '60 seconds'), 'clock', {side:'right', gap:24}),
  circle('clock', 400, 350, 72),
  alignTo(text('unit', 0, 520, 'Seconds'), 'clock', 'left')
];
```

- `arrange(id, children, options)` creates a frame with its grid centered at the local origin. Give it any frame transform. Each direct child mark or frame occupies one cell in row-major order. Use a frame to keep multiple marks in one cell. The default is a single row. Set `columns:1` for a column or `columns:2` for two columns. Each column takes the width of its widest item, each row the height of its tallest. `gap` defaults to 20 between columns and `rowGap` defaults to `gap`. Set `align` to `'left'`, `'center'` (default) or `'right'` within each cell. Items are centered vertically. A child frame's x and y offset its packed position, useful for a detour during a beat.
- `nextTo(item, target, {side:'right', gap:20, align:'center'})` puts one mark or frame against a sibling. Choose `left`, `right`, `top` or `bottom`. A negative gap overlaps the items. For horizontal placement align their tops, centers or bottoms with `top`, `center` or `bottom`. For vertical placement use `left`, `center` or `right`.
- `alignTo(item, target, edge)` moves along just one axis. Choose `left`, `right`, `top`, `bottom`, `centerX` or `centerY`. You can apply it to the result of `nextTo`.
- `surround(id, target, {pad:12, ...rectStyle})` returns a rectangle. Supply a single padding value or `[horizontal,vertical]`. Put it before the target to paint a background. Place it after the target to draw an outline on top. Link to the rectangle ID for a port on a frame's boundary.
- A target can be a sibling mark ID, a sibling frame ID or a [named term](terms.md) such as `{math:'sum',term:'eq'}`. To align two equals signs at the same x coordinate, write `alignTo(secondFormula, {math:'sum',term:'eq'}, 'centerX', {term:'eq'})`. The last argument names the term in the formula being moved.
- Names resolve independently of paint order. Use a common parent and camera space. The compiler checks target names and rejects cycles. Wrap a relative placement and its target in a frame before arranging them in a cell. Keep links, followers, pins, live camera readings and 3D viewports outside these frames. They can still track the child IDs. A link's gap is measured in stage units before camera zoom.

## What changes during a move

The player measures text, inline math, paths and typeset TeX in an attached SVG after loading the embedded fonts. Language changes remeasure the drawing. Rectangles, circles, line and polyline vertices, and image viewports supply geometry directly. Bounds exclude stroke width and arrowheads. Rotated text, formulas and SVG paths use the corners of their local bounding rectangles. Leave space for strokes and for differences between fallback fonts.

Placement is solved at authored stops and beats. Between them the resulting local transforms interpolate. Add a beat to keep items from crossing, as in the speed example. A changing number can grow between two stops without pushing its neighbors aside. A `surround` rectangle with the same target marks at both ends also refits during motion, including rotation and changing text. When its target changes, the rectangle interpolates between the two fitted poses.
