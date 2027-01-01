# Directing a change of scene

Write one line per adjacent pair before splitting the talk into chapters. Include the last **click** of the earlier scene, the common subject, a visible intermediate action and the first **click** of the next. Work out the actual values on both sides. For instance, an open box can turn into a square in a precise way.

| Departure | What survives | Action | Arrival |
| --- | --- | --- | --- |
| An open cube viewed obliquely | The top four edges and the query point | Look straight down. Trace the projected rim while it is still visible. | A planar winding path with the same point |
| One turn drawn around the point | The start, end and direction of travel | Open the loop by reducing curvature. Plot the unwrapped angle against the actual path parameter. | The measured change in angle |
| An opening where winding reaches ½ | The **height** of the opening | Hold the marker, change coordinate frames, then show the two limiting distances. | A new quantity measured at the same height |
| A register bank outlined around three operations | The frame that drew the viewer’s eye | Empty it, move its outline, then split it into two equal tracks. Establish the workload and time units. | Two measured runtimes fill the tracks from a common zero. |
| Two highlighted exception bytes | Each literal, its original column and its rank among exceptions | Move the literals down before packing left. Their outlines stay behind to receive an escape code. | Three streams can now be compared on a bit scale. |
| An unrelated measurement with no useful common reference | Neither the old data nor its scale | Dissolve and let the new scope settle. | A separately labeled benchmark |

## Which identity should survive?

First reselect the subject if the last highlighted item is a distraction. Highlight the row you will expand while the other rows still give it context. Then try these checks before dissolving.

- **Revisit.** If the next argument resumes an older case, recover the earlier layout, values and scale first. After a benchmark, bring back the small worked example in its original arrangement. Let the viewer recognize it before changing the data path. Do not morph measured timings into a toy matrix.
- **Common reference.** Name what remains true across different cases. A piano key can stay lit when the same pitch takes a different harmonic role. Keep the key, retire the first role label and give the next role its own ID. If the register also changes, retain only the pitch class and show the two distinct keys.

Check with the titles covered. Can someone identify what came back and what is new? If even a restored view would suggest false continuity, let the previous case finish and introduce the next one separately.

## Carry a visual reference

Look for two kinds of continuity. If the object is still the same sample, preserve its identity and check its coordinates. If only a shape is useful, carry the frame while the contents change. For example, a focus ring can become a circular axis after its old label clears. Start a fresh measurement from the new origin. If both options would mislead, a deliberate cut or dissolve is clearer. The [worked examples](direction.md#give-the-highlight-a-job) show when to split the two roles.

Scrub just before and after every beat as well as in the middle. Check whether an outline jumps in front of a filled surface, or all the equations disappear together. Keep the layer order stable where marks overlap. When changing both halves of a worked example, replace one half while the other stays readable. A shared ID on a nearly invisible mark can pass a structural check and still look like a cut.

## Check the invariant in motion

Name something that must stay true **between** clicks. Examples include a pen touching its path, a rod meeting both markers and the two copies of a seam describing the same point after closing. Sample 25%, 50% and 75%, then seek back. Check the locations, not just the presence of a drawing. For an SVG follower, compare the marker center and `path.getPointAtLength(path.getTotalLength())` after transforming each with its own `getScreenCTM()`. A screenshot checker cannot infer that relationship.

When a long article includes several solvers, keep the chosen unknown visible. Try a fractional period, trace where it misses, solve a small integer case and close the loop in the original view. Say which assumptions make that reduction possible. Avoid suggesting that an illustration of pairing triangles implements a remesher.

## Carry an input across scenes

Suppose a point follows a parabola as `u` moves from 0 to 2. Halfway through, its height should be 1. By default each scene owns its inputs, even when the names and node IDs match. Blending the endpoint heights 0 and 4 puts the point at 2 and takes it off the curve.

Keep the calculation in one scene, or put `carryParams` on the **first step of the arriving scene**. In the [two-second parabola](recipes/carry-params.mjs), both scenes evaluate the square of the same moving input.

```js
const derive = {height:expr.mul('u','u')};
const scenes = [
  {title, derive, steps:[{nodes, params:{u:0}}]},
  {title, derive, steps:[{nodes, params:{u:2}, carryParams:['u'], duration:2000, ease:'linear'}]}
];
```

- Carry only inputs with matching meaning and units. List distinct scalar names from `params` on both sides. Derived values stay with each scene. If a formula changes, the node blends the two live results on its own clock. Check that both formulas make sense over the whole interval.
- The crossing ends at the first beat, or at the end of the click if there are no beats. A beat inherits the arriving step's `params` unless it supplies a complete replacement. Give that first beat its own `params:{u:1}` at `.5` to split the move evenly. The remaining segments follow ordinary [binding rules](bindings.md#choose-the-clock).
- The arriving segment supplies the ease. To give `u` its own clock, put an `@param.u` track on that segment's timeline. With beats, this means the first beat's timeline. Keep `carryParams` on the step. Cuts and dissolves cannot carry inputs.

The `check` and `review` commands flag shared marks whose bindings use a changed, uncarried input on both sides. Review lists these marks and input names under `boundaries[].endpointInterpolation` in `report.json`. The note leaves strict checks unchanged. To test the actual relationship, [measure the point and reading](review.md#measure-moving-geometry) at several fractions and seek back through them.

## Carry a count into a calculation

In the [BF16 study](recipes/bf16.mjs), each tile represents a sample. Its ID includes the sample index so six copies of 126 remain distinct. First move the tiles to their final heights in separate columns. Then collapse the columns. The stack of six becomes the source of 6/8, with the histogram still visible while that frequency enters the calculation.

Before adding another scene, identify the last moment a presenter needs to explain. A question that needs a reply deserves its own click. A quick gathering motion can be an automatic beat. If an example changes from eight demonstration values to a measured distribution from a large model, identify the new population and its source. The example's frequencies cannot establish that measurement. Use [review expectations](review.md#author-expectations) to check the displayed sample count, a critical intermediate value and which answer arrived first.

## Transferring a moving marker

When a marker moves from path A to the beginning of path B, put a short beat at the junction. Align both endpoints and switch `follow` while B is stationary. Then animate B’s `draw`. Changing the binding at the same moment as extending B blends two moving targets and the marker can lag behind the tip. Check the tip a quarter and three quarters of the way through the second path, including in reverse.

## A complete example

A marker on a 3D line becomes the pen drawing its projected length. The two drawings meet in stage coordinates. Keep the empty baseline as a reference while the pen moves. Save the code as a trusted module and build it with the CLI.

```js
export default ({view3d,rod3d,project3d,circle,polyline,group,bridge})=>{
  const a=[-1.8,0,0], b=[1.8,0,0];
  const rig=yaw=>view3d('rig',300,225,1000,500,{
    objects:[rod3d('segment',a,b,.035,{color:'$muted'})],
    camera:{yaw,pitch:0,fov:32,distance:5.5}
  });
  const pen=(x,y,options)=>circle('pen',x,y,12,{fill:'$accent2',...options});
  const pinned=pen(0,0,{pin:{view:'rig',point:a}});
  const before={nodes:[rig(55),pinned]};
  const front=rig(0);
  const line=[project3d(front,a),project3d(front,b)];
  const measure=draw=>[
    group('ruler',polyline('base',line,{stroke:'$line',strokeWidth:9})),
    polyline('travel',line,{draw,strokeWidth:7}),
    pen(...line[0],{follow:'travel'})
  ];
  const after=bridge(before,{nodes:measure(1)},{duration:2100,beats:[
    {at:.44,keep:['pen'],nodes:[front]},
    {at:.63,nodes:[...measure(0),{...front,opacity:.16}]}
  ]});
  return {title:'Projection',scenes:[
    {title:'How long does this rod look?',steps:[before]},
    {title:'Turn the rod parallel to the screen to see its full length.',steps:[after]}
  ]};
};
```

## Direct the eye

- Draw only what the audience should track during a move. Preserve the previous frame long enough to establish the reference. Reveal the consequence after the subject arrives.
- At a 3D/2D change, calculate the projected points and compare them to the first 2D coordinates. Keep a common stroke or dot visible as the underlying viewport recedes. Use `pin` for a moving camera. Use `follow` for a drawn curve. Place overlays after the viewport in paint order.
- Make the interpolation tell the truth. A linearly blended ring and graph can fold through themselves. Compute intermediate curves from the angle or curvature. A discontinuity needs separate branches. A triangle projection can use the same barycentric lattice in both frames. Never animate through fabricated measurements.
- Time one action across several beats with `in`, `linear`, `out` to avoid stopping at every sample. Use smooth stops at points where the viewer needs to reorient. Prefer clicks for conclusions that need reading time.
- Inspect `bridges-*.png` first. Then scrub every change with moving objects, especially where several drawings cross. Watch it backward. At 25%, 50% and 75%, can you still name the mark and its units without the title? A surviving dot alone on a blank slide is often too little.
- Read `report.json`. A linked segment is a structural hint. It cannot prove that two objects with the same ID really have the same meaning, or that the camera revealed the intended detail. For false positives inspect labels, symmetry, clipping, opacity and the actual projected size. Fix the drawing before considering a timing adjustment.


## Bridge the wording too

A beat inherits the destination text unless you override it. Keep a question visible while the evidence moves. Set `captionAt:.78` once on the arriving step to delay the answer. Leave `caption` off every intermediate beat, including empty captions. Check the reading in the middle of the shortest track. A trace head, moving symbol and reported value should agree. If a target is being created, keep its pin hidden until the geometry is in view.
