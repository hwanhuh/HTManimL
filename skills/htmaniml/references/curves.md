# Follow a point on a curve

Start with [the moving tangent](../examples/tangency.mjs). The second click holds the radius fixed so the velocity of the point is tangent to the circle. Differentiating the circle equation gives the dot product of the radius and velocity.

In the [runnable semicircle and reciprocal](recipes/curves.mjs), the radius grows from 60 to 120 in 2.4 seconds. The angle changes only from 0.3 to 2.1 seconds. At 1.2 seconds the radius reads 90, the point sits at the top, and the tangent is horizontal. Open `#scene=1&step=2&at=0.5` to check it. The second scene shows two separate branches of the reciprocal.

## Choose what advances

- Use the [timeline](timing.md) to control elapsed time, easing and pauses.
- Use `parametric` for an input such as an angle or a graph's x coordinate. Halfway from x = 0 to x = 2 on a parabola, the point is (1, 1).
- Use `draw` and `follow` for distance traveled along the rendered polyline. Halfway along that same parabola by length, the point is farther to the right.

### A live input and a tangent

Pass an expression builder to `parametric(id, fn, options)`. Destructure the helpers from the default export's argument. Include the same nodes at each stop, set `params:{x:0}` then `params:{x:2}`, and use a linear track on `@param.x`. The callback runs at build time, writing ordinary [bindings](bindings.md) in stage coordinates.

```js
const chart = axes('axes', 150, 250, 850, 480, {
  xDomain:[-.25,2.25], yDomain:[-.5,4.5]
})
const curve = parametric('rise', u => chart.point(u, expr.mul(u,u)), {
  domain:[0,2], at:'x', segments:64,
  trace:true, marker:{r:11}, tangent:{length:170}
})
const nodes = [
  chart.nodes, curve.nodes,
  text('label', 0, 0, 'P', {bind:{position:expr.add(curve.point, [12,-40])}})
]
```

The return value contains `nodes` and the live position expression `point`. Use it again for annotations, a radius or a second construction. The full polyline has the given ID and accepts `style`. Set `style:false` to supply your own background, such as the recipe's SVG arc.

- `domain` defaults to `[0,1]`. Give finite increasing bounds. `at` is a scalar expression or name, clamped to the domain. It defaults to the upper bound. Other live inputs such as the radius can appear anywhere in the expression builder.
- `trace:true` adds `rise-trace` from the lower bound to the exact value of `point`. Use `trace:{from:'start',strokeWidth:6}` for a trimmed interval. Both ends can move or reverse. The trace reflects the current curve at each seek. It keeps no playback history. Use the full curve for a separate length-based `draw` track.
- `marker:true` adds the circle `rise-marker`. `tangent:true` adds the line `rise-tangent`. Both take style objects. The tangent is centered on the live point and defaults to length 140. By default its direction is estimated from two samples at ±0.00001 times the domain width, clipped to the domain. For a known derivative, supply `tangent:{direction:u => [340,expr.mul(-192,u)]}` for this chart. Express the vector after axis scaling and y inversion. A zero vector collapses the line. Vectors shorter than 1e−10 shorten it proportionally. Split the domain or omit the tangent at corners and singularities.
- `segments` sets the number of straight pieces on each polyline, default 64. The endpoint uses the expression directly. Interior chord error depends on curvature and zoom. Inspect the largest scale and increase the count if necessary.

### Interpolate an SVG arc

Use matching commands and the same relative or absolute form. The player interpolates `A rx ry rotation largeArc sweep x y` and its relative `a` form, including repeated argument groups. Rotation interpolates literally in degrees. Preserve both flags. A change of either flag or incompatible command structure switches the entire path at the midpoint. SVG may enlarge radii too small to join their endpoints. For a semicircle, move the endpoints with the radius as in `M -60 0 A 60 60 0 0 1 60 0` to `M -120 0 A 120 120 0 0 1 120 0`.

## Sample a numeric JavaScript function offline

Use `sampleCurve` when the calculation needs arbitrary JavaScript and the curve can be baked into vertices at build time. Return finite stage coordinates, using `chart.at(x,y)` for a chart. The helper returns only data. Place `nodes` in the scene.

```js
const {nodes, samples, maxError} = sampleCurve('inverse', x => [735+142*x,485-65/x], {
  domain:[-4,4], breaks:[0], gap:.25, tolerance:.25, maxSamples:4096,
  style:{strokeWidth:5}
})
```

- Declare every discontinuity. Each ordered interior break removes a gap of the given width on **each side** before evaluating the callback. The default width per side is 0.001 times the domain width. Here `inverse-0` ends at −0.25 and `inverse-1` starts at +0.25. Neither branch evaluates zero. Without breaks the single polyline keeps the original ID.
- The sampler begins with eight intervals per branch. It compares three interior samples against each chord at matching parameter fractions, subdividing when the Euclidean deviation exceeds `tolerance` (default 0.5 stage units before zoom). `maxError` reports the largest **observed** deviation on accepted chords. An unsampled spike or oscillation can still escape detection. Inspect the plot and divide difficult regions explicitly.
- `samples` counts callback evaluations including probes. The default budget is 4096 across all branches. Exceeding it, returning a non-finite point or reaching insufficient parameter resolution fails the build. Choose a tighter domain, a larger gap, a higher budget or a tolerance suited to the displayed scale.

Run [strict midpoint review](review.md) on the recipe. Its independent screen checks cover the point, label, trace tip, tangent center and end, arc endpoint, radius reading and both ends facing the gap. On the 3.2× stage the midpoint marker is at [552,385], with the tangent ending at [676.8,385].
