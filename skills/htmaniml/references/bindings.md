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
- Use `@param.name` in a [timeline](timing.md) for cues, holds, easing and reversals. The parameter must exist at both ends of that segment. Only the whole-value `all` channel applies. Without a track, a shared input uses the segment's ease. An input present on just one side holds that value. Names are local to a scene. Crossing a scene boundary tweens between evaluated stops.
- Keep the same binding at both ends to follow the relationship for the whole move. Each side uses the current inputs. Changing, attaching or releasing a binding blends the two results on the node's clock. A fading mark continues to follow its inputs. A split or merge starts or ends at the specified other mark. A dissolve shows two fixed layers.
- The player evaluates parameters and derived values before geometry, tracing, projection, links and followers. `motionDeck.values` returns a deeply frozen snapshot of named inputs and results for the destination pose, or the outgoing pose when it is the only one with bindings. A dissolve has no shared values. For an independent check, compare actual marks and readings against known answers in [review](review.md).

## Write a relationship

Within `bind` and `derive`, a string names an input or derived value. Use a letter or underscore first, followed by letters, digits or underscores. The compiler checks forward references, cycles, operation arity, vector dimensions, node fields and finite endpoint results. Expressions are data. The player never parses author code or runs callbacks. Keep every expression defined throughout its travel, including both sides of a changing binding. A singularity inside a segment raises a runtime error. Build-time checks cannot certify the whole interval.

- Scalar `expr` operations are `add`, `sub`, `mul`, `div`, `neg`, `pow`, `sqrt`, `abs`, `exp`, `log`, `min`, `max`, `hypot`, `floor`, `ceil`, `round`. Use radians for `sin`, `cos`, `tan`, `asin`, `acos`, `atan` and `atan2(y,x)`. Pass two or more inputs to `add`, `mul`, `min`, `max` or `hypot`.
- Use `[x,y]` or `[x,y,z]` for a vector. Add or subtract equal-size vectors, multiply a vector by a scalar, or divide it by a scalar. Read components with `expr.x(v)`, `expr.y(v)` and `expr.z(v)`. Use `chart.point(x,y)` for a live projection through the same axes as `chart.at(x,y)`.
- `bind` replaces the indicated positional arguments, including the placeholders in the example. Use `position` or individual `x`, `y` fields on a circle, rectangle, text, formula, image or viewport. Use `from` and `to` or `x1`, `y1`, `x2`, `y2` on a line. Bind `points` on a polyline to at least two 2D points. Bind `number` on `numberText` for normal precision and units. Choose one owner for a field. Position bindings conflict with `pin`, `follow` and `via`. A live camera `readout` owns its number.
- Other supported fields are circle `r`, rectangle `rx`, box dimensions `w` and `h`, polyline or link `draw`, and the common `opacity`, `strokeWidth` and `angle` (degrees). Viewport fields describe the 2D panel. Nested 3D transforms and camera properties have their own [API](science.md).

## Build a moving polyline

A helper can generate a whole path at build time while each vertex still depends on the same live input. For a rotating five-sided outline, reuse the first point at the end and add the resulting node to both steps. Set `params:{turn:0}` and `params:{turn:Math.PI/2}` on those steps.

```js
const {add, mul, cos, sin} = expr;
const vertex = angle => add([800,450], mul(210, [cos(angle),sin(angle)]));
const ring = Array.from({length:5}, (_,i) => vertex(add('turn', i*2*Math.PI/5)));
const outline = polyline('outline', [], {bind:{points:[...ring,ring[0]]}});
```
