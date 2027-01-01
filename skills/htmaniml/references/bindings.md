# One input, several moving marks

Use a parameter for the quantity that changes over time, then write the relationships that must hold between clicks. In the [runnable parabola](recipes/parabola.mjs), moving from 0 to 2 puts the point at (1, 1) halfway through. The tangent has slope 2 at that instant. Only the input needs a track.

```js
export default ({axes, circle, numberText, expr}) => {
  const chart = axes('plot', 180, 230, 850, 490, {xDomain:[0,2], yDomain:[0,4]});
  const nodes = [
    chart.nodes,
    circle('point', 0, 0, 12, {fill:'$accent', bind:{position:chart.point('x','height')}}),
    numberText('reading', 1170, 430, 0, {precision:2, bind:{number:'height'}})
  ];
  return {title:'Height', appearance:'auto', scenes:[{
    title:'How fast does the height change?',
    derive:{height:expr.mul('x','x')},
    steps:[
      {params:{x:0}, nodes},
      {params:{x:2}, nodes, duration:1500,
        timeline:{tracks:[{target:'@param.x', ease:'linear'}]}}
    ]
  }]};
};
```

## Choose the clock

- Each step supplies its own `params` map of finite numbers. A beat inherits the destination step's map unless you give it a complete replacement. Define `derive` on the scene for shared relationships. A step can override individual scene definitions. A beat inherits the step's local definitions unless it supplies its own local map.
- Use `@param.name` in a [timeline](timing.md) for cues, holds, easing and reversals. The parameter must exist at both ends of that segment. Only the whole-value `all` channel applies. Without a track, a shared input uses the segment's ease. An input present on just one side holds that value.
- Names are local to a scene. Crossing a scene boundary tweens between evaluated stops by default. To keep a relationship live across scenes, [carry the input](continuity.md#carry-an-input-across-scenes) with `carryParams:['u']` on the first arriving step. Only listed inputs can use parameter tracks during that crossing.
- Keep the same binding at both ends to follow the relationship for the whole move. Each side uses the current inputs. Changing, attaching or releasing a binding blends the two results on the node's clock. A fading mark continues to follow its inputs. A split or merge starts or ends at the specified other mark. A dissolve shows two fixed layers.
- The player evaluates parameters and derived values before geometry, tracing, projection, links and followers. `motionDeck.values` returns a deeply frozen snapshot of named inputs and results for the destination pose, or the outgoing pose when it is the only one with bindings. A dissolve has no shared values. For an independent check, compare actual marks and readings against known answers in [review](review.md).

## Write a relationship

Within `bind` and `derive`, a string names an input or derived value except inside a literal choice table. Use a letter or underscore first, followed by letters, digits or underscores. The compiler checks forward references, cycles, operation arity, vector dimensions, node fields and finite endpoint results. Expressions are data. The player never parses author code or runs callbacks. Keep every expression defined throughout its travel, including both sides of a changing binding. A singularity inside a segment raises a runtime error. Build-time checks cannot certify the whole interval.

- Scalar `expr` operations are `add`, `sub`, `mul`, `div`, `neg`, `pow`, `sqrt`, `abs`, `exp`, `log`, `min`, `max`, `hypot`, `floor`, `ceil`, `round`. Use radians for `sin`, `cos`, `tan`, `asin`, `acos`, `atan` and `atan2(y,x)`. Pass two or more inputs to `add`, `mul`, `min`, `max` or `hypot`.
- Use `[x,y]` or `[x,y,z]` for a vector. Add or subtract equal-size vectors, multiply a vector by a scalar, or divide it by a scalar. Read components with `expr.x(v)`, `expr.y(v)` and `expr.z(v)`. Use `chart.point(x,y)` for a live projection through the same axes as `chart.at(x,y)`.
- `bind` replaces the indicated positional arguments, including the placeholders in the example. Use `position` or individual `x`, `y` fields on a circle, rectangle, text, formula, image or viewport. Use `from` and `to` or `x1`, `y1`, `x2`, `y2` on a line. Bind `points` on a polyline to at least two 2D points. Bind `number` on `numberText` for normal precision and units. Choose one owner for a field. Position bindings conflict with `pin`, `follow` and `via`. A live camera `readout` owns its number.
- Other supported fields are circle `r`, rectangle `rx`, box dimensions `w` and `h`, polyline or link `draw`, and the common `opacity`, `strokeWidth` and `angle` (degrees). Viewport fields describe the 2D panel. Nested 3D transforms and camera properties have their own [API](science.md).

## Keep the label, highlight and reading in sync

The [sensor example](recipes/sensor.mjs) accumulates 1,000 simulated measurements into eight histogram bars. In step 3, pause at 49.999%, 50% and 50.001%. The mean at reading 599 is about 26.9952 °C. The display reads 27.00 °C. The line, label and highlight follow the **displayed** number, so all three switch at the same instant.

Build the table in the author module. This excerpt uses two rows from the example. Move `params.index` from 0 to 1 and keep the same nodes and derivations in both poses.

```js
const rows = [[598, 26.99498328], [599, 26.99515860]];
const derive = {
  row: expr.lookup('index', rows),
  shown: expr.fixed(expr.y('row'), 2),
  band: expr.bucket('shown', [27]),
  ink: expr.paint('band', ['$accent', '$accent2']),
  label: expr.choose('band', ['Below 27 °C', 'At least 27 °C'])
};
const nodes = [
  numberText('mean', 450, 400, 0, {precision:2, suffix:' °C', bind:{number:'shown', fill:'ink'}}),
  text('status', 450, 480, '', {bind:{text:'label', fill:'ink'}}),
  line('marker', 400, 525, 800, 525, {bind:{stroke:'ink'}})
];
```

| Expression | Result |
| --- | --- |
| `expr.lookup(index, rows)` | A finite number, 2D vector or 3D vector. All rows must have the same shape. Components and vector math work as usual. |
| `expr.bucket(value, bounds)` | Number of bounds less than or equal to the value. With `[10,20]`, a value below 10 gives 0, exactly 10 gives 1 and exactly 20 gives 2. Supply finite, strictly increasing bounds. |
| `expr.fixed(value, precision)` | A number rounded like `numberText` with the same literal precision from 0 to 10. Uses JavaScript `toFixed` on the underlying binary number and removes negative zero. |
| `expr.choose(index, labels)` | Plain text for `bind.text`. Each entry is a literal string or a map covering every deck language, such as `{en:'Low', ko:'낮음'}`. |
| `expr.paint(index, colors)` | A color for `bind.fill` or `bind.stroke`. Use [theme tokens or paired colors](authoring.md#light-and-dark-presentations), `#rgb`, `#rrggbb` or `none`. |

Use nonempty literal arrays. Indices start at zero. Lookup, choose and paint take the floor of an index and clamp to the nearest endpoint outside the table. Rows switch instantly at integer indices. For a switch halfway through a click between adjacent rows, move the index from 0.5 to 1.5. Keep a single derived index for related displays. Table lookup takes constant time, and bucket uses a binary search. Equal tables of the same kind are stored once per deck. All rows load with the HTML. Large tables still increase download size and memory, so reuse a small set of visible nodes.

Use `bind.text` on ordinary `text` nodes. It replaces the placeholder with literal characters, even in decks with global `inlineMath`. Omit `matchWords` and per-node `inlineMath`. For formulas, keep the TeX fixed and change its fill, or use a separate `numberText` with a typeset prefix or suffix. Both paints work on circles, rectangles, paths, polylines and text. Use stroke for lines and links, and fill for formulas. Explicitly colored TeX terms keep their own color. The inspector and `motionDeck.values` show the current language and palette for named choices.

When the question concerns the **raw** sensor value, classify the raw number and mark rounded readings as approximate. When it concerns the **display**, share a single `fixed` result, match `numberText.precision`, and leave `increment` unset. Check both the printed string and category [at each boundary](review.md#author-expectations). A numeric tolerance alone can miss a contradictory label.

## Build a moving polyline

A helper can generate a whole path at build time while each vertex still depends on the same live input. For a rotating five-sided outline, reuse the first point at the end and add the resulting node to both steps. Set `params:{turn:0}` and `params:{turn:Math.PI/2}` on those steps.

```js
const {add, mul, cos, sin} = expr;
const vertex = angle => add([800,450], mul(210, [cos(angle),sin(angle)]));
const ring = Array.from({length:5}, (_,i) => vertex(add('turn', i*2*Math.PI/5)));
const outline = polyline('outline', [], {bind:{points:[...ring,ring[0]]}});
```

## Follow one point in 3D

The same expression slots drive transforms inside a viewport. In both steps below, use the same `nodes` and `derive`, with `params:{u:-1}` then `params:{u:1}`. Halfway along a linear move the ball reaches the origin and the rod points straight up. Its tip, the label and the camera follow the parabola throughout.

```js
const derive = {point:['u',expr.mul('u','u'),0]};
const nodes = [
  view3d('plot',200,150,1200,600,{
    camera:{bind:{target:'point'},distance:6,yaw:0,pitch:20},
    objects:[
      rod3d('segment',[0,-1,0],[0,0,0],.025,{bind:{to:'point'}}),
      sphere3d('ball',[0,0,0],.14,{bind:{position:'point'}})
    ]
  }),
  text('label',0,0,'P',{pin:{view:'plot',point:'ball'},offset:[20,-25]})
];
```

Use a 3D vector for each nested field. On a mesh, bind `position`. On a rod, bind `from`, `to` or both and leave the transform to the endpoints. Coincident endpoints hide the rod until it has length. An unbound end stays at its authored point. On the camera, bind `target` and omit `track`, `fit` and static `target`, including on its keyframes. Use [camera.track](tracking.md) to follow a local coordinate on the moving mesh. Automatic framing is solved at stops. To place an overlay in a bound viewport, use `pin`. The build-time `project3d` helper requires a static pose.

Keep the same bindings on both sides to follow the parameter clock, even while an object or camera track is held. Changing the binding blends the two live results on the corresponding object or camera clock. Use [carryParams](continuity.md#carry-an-input-across-scenes) for a live input across scenes.

## Follow a moving point with a 2D camera

Give the point and the camera the same expression. In the [camera study](recipes/camera2d.mjs), a point follows a parabola through a fixed grid. Each doubling of magnification halves the visible gap to the tangent one grid square away.

```js
const {mul,pow} = expr;
const derive = {point:[mul(120,'x'),mul(-120,'x','x')], magnification:pow(2,'level')};
const camera2d = {
  anchor:[608,460], viewport:[128,190,960,540],
  bind:{center:'point',zoom:'magnification'}
};
const nodes = [
  circle('dot',0,0,8,{bind:{position:'point'}}),
  numberText('zoom',1200,420,0,{fixed:true,suffix:'×',precision:2,bind:{number:'magnification'}})
];
const steps = [
  {nodes,camera2d,params:{x:-1,level:0}},
  {nodes,camera2d,params:{x:1,level:3},duration:2400,
    expect:[{target:'dot',at:[.17,.5,.83],equals:[608,460]}]}
];
// Use {title:'Follow the point',derive,steps} as a scene.
```

- Bind `center` and `anchor` to 2D vectors and `zoom` to a positive scalar. The camera shares the marks’ sampled inputs and derived values. Reuse the binding on both ends for exact tracking. Use `@param.x` to pace the movement. Across a scene boundary, list shared inputs in `carryParams` to keep the relationship live.
- When a binding changes or a camera becomes static, `@camera` blends the two live poses. It interpolates center and anchor linearly and zoom logarithmically. Holding this track still lets shared inputs move. Press **T** and choose `@camera` to inspect its dependencies.
- `viewport:[x,y,width,height]` clips the moving world in 1600 × 900 **stage coordinates**. Its bounds must lie inside the stage. Use `anchor` to place the camera center inside it. The rectangle interpolates on the camera clock and defaults to the full stage. A beat inherits the step’s camera. A new step without a camera returns to the identity.
- Keep labels, grid ticks and controls at a consistent size with `fixed:true`. They retain their paint order and bypass both the camera transform and its clip. For a moving dot that should keep its screen radius, bind `r` to `expr.div(8,'magnification')`. The same trick works for stroke widths.
