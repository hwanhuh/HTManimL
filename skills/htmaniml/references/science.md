# Math and 3D

## A formula the audience can follow

Use `math(id,x,y,value,options)` for TeX math. Destructure `math,tex` in the author function. The `tex` template tag is `String.raw`, so use a single backslash and omit dollar signs. A regular JavaScript string needs escaped backslashes. Keep prose in ordinary `text` nodes. Use `inlineMath:true` and `$...$` for single-line prose. Use separate anchored nodes for multiline prose with equations. Give stand-alone variables, sums, powers, subscripts and register contents real math nodes. Keep code identifiers and tick numbers as text.

```js
const d = 64;
const rule = math('scores', 800, 360,
  tex`S=\frac{Q K^\top}{\sqrt{${d}}}`,
  {size:48, align:'middle', fill:'$accent', maxWidth:960});
const state = math('state', 800, 575, tex`\begin{aligned}
 m' &= \max(m,\max_{i\in B}s_i) \\
 \alpha &= e^{m-m'}
\end{aligned}`, {size:36,align:'middle'});
```

- `x` uses `align:'start'|'middle'|'end'`, and `y` is the formula's vertical center. `size` is the em size in stage units, default 38. A stacked fraction or sum can be over twice that tall. Give it room. `maxWidth` scales down to fit. `display:false` uses compact inline math style. `fill` sets the base color. Use `\color{#ffb050}{...}` to call out a term inside one expression. Translation maps work as with `text`.
- Give one expression a stable ID through a derivation. The player matches intact MathJax subtrees first, then repeated symbols by context, fraction position, color and order. Matched glyphs move, resize and change color. Fraction bars grow or shrink. Terms that cross can take different paths. Remaining symbols fade. This is visual matching. Check algebra and repeated symbols yourself.
- Use `morph:'groups'` on a destination where powers split or combine. It preserves matching bases and initial exponent runs and fades the rest as units. This avoids transferring a lone digit to another base. Scrub before and after the exchange to check the intended grouping.
- For a one-to-one replacement such as `e^1` becoming `e^6`, `morph:'outline'` on the destination additionally interpolates the outlines of unmatched characters at the same index with the same notation role. The glyph counts must agree. Use it for short substitutions where the shape change communicates something. Avoid pausing midway through a glyph.
- Set `morph:false` on the destination to fade between unrelated formulas. Give identical-looking terms distinct names with `\term{name}{...}` to preserve their identities. Use [term tracks](terms.md#bring-numerators-into-one-fraction) for independent paths and timing inside a single formula. For a fixed equals sign, anchor the left side with `align:'end'`, set `=` on its own, and anchor the right side with `align:'start'`. A `link` can follow a formula box or a [named term](terms.md) within it.
- The build includes MathJax 4.1.3 with the TeX SVG font. Supported packages include base, AMS, boldsymbol, color, mathtools and newcommand. Expressions compile independently. Use `\begin{bmatrix}`, `\begin{aligned}` or `\begin{cases}` as needed. The compiler excludes document preambles, dynamic package loading, HTML and external links. An unsupported command causes a build error with the scene, step, node and language. No network or math library is needed during playback. Unusual text glyphs, including Korean words in `\text`, can depend on system fonts.

For example, the orange factor moves intact across the sum. Keep the formula ID and allow space above and below. The [softmax shift](../examples/shift.mjs) uses `morph:'groups'` and an expanding fraction bar.

```js
const forms=[
  tex`\sum_{i\in A} e^{s_i-m}\,{\color{#ffc079}e^{m-m'}}`,
  tex`{\color{#ffc079}e^{m-m'}}\,\sum_{i\in A}e^{s_i-m}`
];
const steps=forms.map(value=>({duration:1800,nodes:[
  math('mass',800,450,value,{size:78,align:'middle'})
]}));
```

## Choose what survives a substitution

When two identical symbols represent different measurements, a factor splits, or an arrow follows a term inside a formula, use [named terms](terms.md). If the question asks for two evaluations of one rule, keep the rule visible and reveal the evaluations separately. Automatic visual correspondence can otherwise leave only punctuation and a few operators in the middle of a large rewrite.

In the [BF16 example](recipes/bf16.mjs), the empirical entropy definition stays centered. The exponent frequencies light up before their substitution. The fraction frequencies and their own substitution follow. The two field widths and sample counts stay visible throughout. Inspect the [expected values and order](review.md#check-a-worked-example) to see how the claim is verified.

## A spatial explanation

Use a 3D viewport for a spatial question. For instance, a projected slope can conceal an oscillation. Start with an oblique view to establish the shape, rotate the camera over the same point to expose the path, then hold the view steady while the parameter changes. State which distances, counts or colors represent measured quantities. Keep captions outside the orbit area. Keep the explanation legible without interaction.

```js
const surface = surface3d('loss', (u,v)=>{
  const x=4*u-2, z=4*v-2;
  return [x,.18*(x*x+z*z)-.5,z];
}, {uSteps:28,vSteps:28,color:'#39c6c1',grid:12});
const panel = yaw => view3d('model',600,200,900,580,{
  label:'A paraboloid and its minimum', interactive:true,
  camera:{yaw,pitch:44,distance:9,fov:38,target:[0,0,0]},
  objects:[surface, sphere3d('minimum',[0,-.38,0],.12,{color:'$accent2'})]
});
const steps = [{nodes:[panel(-35)]},{nodes:[panel(40)],duration:1400}];
```

Destructure the helpers from the default export argument. All input geometry is authored offline. Use the same viewport and object IDs across poses. Viewports use the same 1600 × 900 stage coordinates as rectangles. Coordinates **inside** a viewport are right-handed world units with +Y up. At yaw and pitch zero, the camera looks toward the target from +Z. Angles are degrees.

| Helper | Geometry |
| --- | --- |
| `view3d(id,x,y,w,h,{camera,objects,interactive,label})` | Perspective view in a stage rectangle. Nested arrays in `objects` are allowed. |
| `box3d(id,center,[w,h,d],opts)` | Cuboid. A single number gives a cube. |
| `sphere3d(id,center,radius,opts)` | Smooth sphere. |
| `cylinder3d(id,center,radius,height,opts)` | Cylinder along its local Y axis. |
| `rod3d(id,from,to,radius,opts)` | Cylinder between two distinct 3D points, useful for vectors or segments. |
| `surface3d(id,(u,v)=>[x,y,z],opts)` | A sampled surface over [0,1]². Set `uSteps` and `vSteps` (default 32), and optional `colorAt(u,v,point)` returning a hex color. |
| `mesh3d(id,{positions,indices,normals?,uv?,colors?},opts)` | Indexed triangles. Provide flat numeric xyz and zero-based index arrays. Use consistent winding. Normals default to area-weighted vertex normals. UVs are flat pairs. Colors are one hex string per vertex. Set `color:'#ffffff'` to preserve vertex colors. |
| `mesh3d(id,{positions,faces},opts)` | Each face is a boundary loop of three or four distinct vertex indices. Use convex quads in cyclic order. A quad `[a,b,c,d]` is filled as `ABC, ACD` with its internal diagonal hidden. |

### Paint and clip a deforming sheet

In the [checkerboard study](recipes/texture.mjs), follow the yellow cell through a wave, a shear and the shear applied to the wave. The last click bends the sheets and isolates the same patch on all three. Drag a sheet to inspect the edges.

```js
// Include texture3d and surface3d in the deck factory's helper list.
const texture = texture3d(8,8,(u,v,i,j) => {
  if (i===4 && j===5) return '#ffd051';
  return (i+j)%2 ? '#419790' : '#c4e9dc';
});
const sheet = (bend,inset) => surface3d('sheet',(u,v) => [
  2*u-1, 2*v-1, bend*Math.cos(2*Math.PI*v)
], {texture, uvClip:[inset,inset,1-inset,1-inset], morph:true});
// Use sheet(0,0) and sheet(.36,.22) in consecutive poses of one view3d.
```

- `texture3d(width,height,sample)` calls the sampler at texel centers at build time. It receives normalized `u,v` and integer column and row `i,j`. Return `'#rrggbb'` or four RGBA bytes. A direct `texture:{width,height,rgba}` with row-major bytes also works. Each dimension is 1–1024. Row zero starts at `v=0`. Use alpha 255 for a solid pixel or 0 for a hole. The offline deck stores each distinct image once.
- `surface3d` generates UVs from its two parameters. For `mesh3d`, supply `geometry.uv` as flat pairs in vertex order. Keep corresponding vertices and use `morph:true` for deformation. Duplicate vertices at a seam where one position needs two UVs. Automatic retessellation cannot preserve this correspondence.
- `uvClip:[uMin,vMin,uMax,vMax]` keeps a rectangle in **material coordinates**. Each interval includes the lower bound and excludes the upper bound. The default window is `[0,0,1,1]`. Equal endpoints hide that axis. You can use a window alone on a plain UV mesh. The bounds interpolate on the object track. A changed image switches halfway through the object track. To retain the pattern, use one texture on both poses.
- Texture pixels multiply the vertex colors and material tint before lighting. A textured mesh defaults to white tint. The pixels stay fixed across theme changes. Nearest-neighbor sampling preserves a categorical grid. For photos, supply decoded RGBA data yourself. Three.js material maps, translucent blending and image filters are outside this API.
- WebGL and the Canvas fallback both use perspective-correct UVs and depth testing for textured panels. The fallback approximates lighting, grid lines and wire widths and can be slower for large panels. Holes and clipped fragments let geometry behind them show through. A triangle pin remains a projected overlay even if its point is cropped or occluded. Keep markers inside the window or hide them explicitly.

### Show connectivity

For edges of the **actual faces**, use `{wire:'$ink',wireWidth:2}`. Width is in stage units. `wire:true` gives a dark default. Set width to zero to fade out the lines. `grid` draws a UV pattern and says nothing about edge connectivity. A flat `indices` list contains triangles, so it shows every diagonal. Supply `faces` when the source contains quads. The player does not guess which triangles to pair.

Try the [folding strip](recipes/edges.mjs). Keep one vertex order while unfolding it, then change only the face grouping. With `morph:true` the triangle indices must agree after triangulation. Corresponding diagonals can then fade while the boundary holds. For an actual change of tessellation, mark the cut explicitly. Hide wires before using automatic volume correspondence, whose intermediate edges are unrelated to the source mesh.

For live 3D positions, rod endpoints and camera aim, see [binding a point in space](bindings.md#follow-one-point-in-3d). For dense moving samples, see [point clouds and vector fields](#animate-point-clouds-and-vector-fields).

A persistent `rod3d` interpolates its two endpoints. If the ends coincide midflight, the segment disappears at that instant. Setting a custom transform gives ordinary object interpolation. Keep endpoint markers on the same timeline as the rod.

## Author with Three.js

Snapshot rotations follow the shortest quaternion arc. To show a deliberate full spin, supply explicit `rotation:[0,360,0]` on the arriving object or author intermediate poses. Framing uses the vertices referenced by the draw range.

Destructure `THREE,fromThree,view3d` in the author function. The skill includes Three.js core. Build a scene in ordinary JavaScript, set local transforms, then pass each pose to `fromThree`. No external import or network is necessary. Try [dolly.mjs](../examples/dolly.mjs) for a complete working scene.

```js
const rig=new THREE.Group();
const ring=new THREE.Mesh(new THREE.TorusGeometry(1,.06,12,72),
  new THREE.MeshBasicMaterial({color:0xffbf72}));
ring.name='ring';
rig.add(ring);
function pose(radians){
  rig.rotation.y=radians;
  const objects=fromThree('rig',rig);
  return view3d('window',600,150,930,600,{
    objects,interactive:true,camera:{fit:'rig:ring',yaw:0,pitch:8,padding:1.18}
  });
}
const steps=[{nodes:[pose(0)]},{duration:1200,nodes:[pose(.7)]}];
```

- `fromThree(id,root,options)` returns an array accepted by `view3d`. Pass a triangle `BufferGeometry`, a `Mesh`, an `InstancedMesh`, or an `Object3D` hierarchy. Child names become stable IDs such as `rig:ring`. Unnamed children use their array index. Name siblings distinctly when reordering. Instances append their index. Optional object style and pose overrides apply to every result.
- Three.js rotations are radians. Conversion snapshots world transforms, indexed or unindexed triangles, normals, UVs, base color, vertex colors and instance tints. The offline player uses its own lighting and interpolates the captured poses. Supply your own intermediate steps for deformations. Snapshots require positive scales without shear, one opaque solid color material per mesh, and triangle primitives. Use tubes for curves. Textures, skinning, shader effects, imported lights, live callbacks and arbitrary Three.js renderer state do not carry over.

## Direct the camera

Camera defaults are `{yaw:30,pitch:23,roll:0,distance:8,fov:38,target:[0,0,0]}`. The vertical FOV controls framing. For a centered object at the target, the vertical span there is `2 × distance × tan(fov / 2)` with degrees converted to radians. Allow space for near corners, all beats and the orbital path. Check that the area is visibly occupied, with no unintended crop. A viewport clips its contents at its own edges.

- `target:[x,y,z]` sets a point of interest. `target:'id'` resolves to the center of the transformed mesh bounds at that pose. For automatic framing set `fit:true` for all objects, `fit:'id'` or `fit:['a','b']`. This computes both target and distance from a bounding sphere and viewport aspect ratio. `padding` defaults to 1.13 and must be at least 1.
- Use [live tracking](tracking.md) with `track:'id'` on both poses to center the current object origin while the lens and orbit follow their own timing. The [two-camera example](../examples/tracking.mjs) compares this with `target:'id'` at the halfway mark.
- Yaw travels by the shortest route. Add `turns:1` or `turns:-1` on a destination for a full extra orbit. Pitch is limited to ±90°. `roll` rotates the camera about its sight line. Keep text separate from the viewport.
- Add `keyframes` to the destination camera to direct an uninterrupted move within a step or beat. The intermediate poses inherit the final pose's resolved values. Keyframe `at` values increase strictly between 0 and 1 in eased time. Use `ease:'linear'` on the step when times must be literal. Smooth cubic interpolation limits overshoot. Check camera clearance between poses.
- `dollyZoom(start,fov)` requires explicit positive distance and field of view. It returns a destination with the same framing on the target plane. For the optical effect, keep the target, yaw, pitch and viewport size fixed. The player interpolates distance and tangent of half the field of view in logarithmic space so magnification stays constant throughout this two-pose move. Geometry away from that plane changes in apparent size.

```js
const wide={yaw:0,pitch:0,target:'rig:ring',distance:5,fov:55};
const approach={...wide,keyframes:[
  {at:.38,yaw:-23,pitch:6,roll:2,distance:8.2,fov:45}
]};
const tele=dollyZoom(wide,20);
// Give successive views the same ID and use approach, then tele as cameras.
```

Object options include `color` (hex or theme token), `position`, `rotation:[x,y,z]` in degrees, `scale` (positive number or triple) and `grid` (UV grid interval count). The convenience constructors set scale from their dimensions. An explicit scale overrides those dimensions. Transform order is scale, rotate X then Y then Z, then translate. The runtime interpolates camera target and angles, object transforms, grid density and color. Entering and departing objects scale up and down. Matching geometry is stored once. Without an explicit morph, a mesh replacement switches at halfway. Give unrelated meshes separate IDs and stage the change.

Set `interactive:true` for optional drag orbit. Double-click resets the view. Navigating restores the authored camera. Keep some space for taps or swipes outside the viewport. Playback uses WebGL2 depth testing and shaded, double-sided, opaque surfaces. If unavailable, Canvas 2D projects and sorts triangles for ordinary panels and rasterizes [textured panels](#paint-and-clip-a-deforming-sheet) with a depth buffer. Its lighting, intersections and sphere shading are approximate. Use modest triangle counts. Avoid coplanar faces. This API accepts mesh arrays and procedural geometry. Convert any needed file formats before authoring.

## Quality checks

Open the review sheets and the largest formulas in both languages. Check superscripts, denominators, grid density, occlusion, the first and last camera pose, and the camera halfway through the move. Exercise orbit, reset, previous and replay. For a 3D frame, inspect `document.querySelector('#stage canvas').dataset.renderer`. A value of `webgl2` confirms the graphics path and `canvas2d` denotes fallback. A nonempty canvas can still show the wrong geometry. Check it visually.

See [descent.mjs](../examples/descent.mjs) for a full bilingual worked example that keeps the numerical path, camera and equations together.


## Project and deform

- `project3d(panel,[x,y,z])` projects a world point through an authored `view3d` camera into 1600 × 900 stage coordinates before `camera2d`. Use an object ID in place of the triple to follow the object's position. It includes viewport rotation and perspective. A point outside the camera depth range fails author-time projection.
- Give a circle, text or math node `{pin:{view:'panel-id',point:'object-id'},offset:[12,-18]}`. Alternatively pass a world point. Its x and y are computed each frame, including manual orbit and reset. Omit the pin in the next pose to release the mark smoothly. Keep the same `fixed` setting as its viewport. Overlay marks are not depth-tested. A point behind the subject can still have a visible label. Fade a pin before it passes behind the surface, or use a small 3D sphere if the point must disappear naturally on orbit. For a pair of synchronized counters such as an angle and four times that angle, set the second counter’s `increment:4` when the first rounds to degrees.
- For an object-local coordinate or a point on a deforming triangle, use a [point reference](tracking.md#choose-a-point) in `pin.point`, `project3d` or `camera.track`.
- On an arriving `mesh3d` use `{morph:true}` for the same surface sampled at corresponding vertices. Keep viewport and object IDs stable. The compiler requires the same vertex count and exact index order. Authors must ensure semantic correspondence and inspect for foldovers. Positions, normals, color and UV interpolate in object space. WebGL reads two vertex buffers, while software playback performs the same interpolation on the CPU. The software renderer approximates lighting and intersections.

## Meshes with different connectivity

The [worked demo](../examples/morph.mjs) has a 12-triangle cube, a 2,976-triangle sphere and a torus. The factory can use procedural meshes or the triangle geometry from `fromThree`. Keep the same panel ID and object ID and set the incoming object's `morph` explicitly.

| Setting | Meaning and use |
| --- | --- |
| `true` | Exact indexed interpolation. Requires the same vertex count and index order. Use for a known physical deformation, including open patches. |
| `'auto'` | Sample rays on a cube surrounding each centered shape. If all sampled directions have a unique positive surface hit on both shapes, use the radial atlas. A missing or repeated hit selects a field blend. |
| `'radial'` | Require one hit per sampled direction. Fails on detected occluded layers or missed rays. Useful for star-shaped objects with very different tessellations. |
| `'field'` | Interpolate signed distance samples of the normalized solids. Extract the zero set on every moving frame. This permits holes to open or close without inventing vertex identities. |

```js
const body = (geometry,color) =>
  mesh3d('body',geometry,{color,morph:'auto',resolution:36});
```

**Registration.** Align axes, orientation and landmarks before export. The compiler centers each local bounding box and scales uniformly by its longest half-extent. Positions, rotation and object scale remain separate. The ray origin is the center of this box. A hand and a glove can have compatible geometry but disagree about which finger is which. For identifiable parts, use matching part IDs or supply a designed intermediate shape.

**Input.** Automatic methods expect closed triangle surfaces. The build checks edge incidence after welding duplicate positions at seams. It cannot certify self-intersection freedom or detect every bad input. Thin sheets, open surfaces and inconsistent components need explicit handling. A field morph uses the object tint. Vertex colors and UV grids are rejected for field blends. Use a separate diagram or cut for unrelated objects.

**Approximation.** A sampled ray test can miss fine concavities. Field mode computes nearest-triangle distances and scanline parity at build time, stores two quantized signed grids and reconstructs polygons in the browser using a shared face rule. The sign describes the solid under the even–odd convention. Interpolated values generally do not remain exact signed distances. The result is a visual explanation. Thin structures, sharp corners and the time of a topology change depend on sampling. Only the original stops preserve the exact source surfaces. Slight endpoint shifts can occur.

**Cost.** `resolution` is an integer from 12 through 64. The default is 24 subdivisions per side of the radial cube, or 36 samples per axis for fields. Field memory grows cubically. Inspect a modest setting first and increase only when the key feature needs it. The software fallback can be slower. The CLI and review report give the selected method and resolution. Scrub near each opening, closing and endpoint. Use [timing tracks](timing.md) to pause a difficult event while the viewpoint changes.

## Animate point clouds and vector fields

The [wave field example](../examples/wave-field.mjs) uses 50,000 points and 2,000 arrows. It builds two sampled surfaces, then reuses the second surface while the panel slides across the stage. Keep the row order stable between poses so each arrow stays with the same patch.

Try [shearing a cube](recipes/shear.mjs). Its seven layers slide by different amounts. The slanted edge length is nonlinear, so the recipe computes it from the live displacement. The camera, rods, corner, numerical reading and two batches all use the same linear clock.

```js
const starts = [[-1,0,0],[-1,1,0],[-1,2,0]];
function shot(s){
  const tips = starts.map(([x,y,z])=>[x+s*y,y,z]);
  return [
    view3d('flow',100,200,1200,560,{
      camera:{target:[0,1,0],distance:6},renderScale:1,interactive:true,
      objects:[
        vectors3d('wind',starts,tips,{width:3,color:'$accent'}),
        points3d('particles',tips,{size:8,color:'$accent2'})
      ]
    }),
    text('label',0,0,'P',{offset:[12,-20],
      pin:{view:'flow',point:{object:'wind',index:2,end:'to'}}})
  ];
}
const steps = [{nodes:shot(0)},{nodes:shot(1),duration:1800,ease:'linear'}];
```

- Pass nonempty arrays of xyz triples, flat numeric arrays or flat typed arrays. Vectors take absolute origins and endpoints in world units. Each batch has one color. The player uses square points with `size` (default 4) and arrows with shaft `width` (default 2), both in stage units. The point-size limit depends on the WebGL device. Arrows disappear when projected length is zero or either endpoint falls outside camera depth.
- Keep the ID, kind, row count and row order across poses. Distinct buffers are stored once as float32, 12 bytes per point or 24 per arrow before base64. WebGL2 interpolates them in one draw per batch. Canvas interpolates the same coordinates and approximates intersections by painter sorting. The `objects` track controls the entire batch. Set `objects:['wind','particles']` to time both together. The input arrays are sampled at build time. For curved travel, supply intermediate beats and check the straight segments between samples. For an exact nonlinear trajectory, [bind an individual mesh or rod](bindings.md#follow-one-point-in-3d).
- Use zero-based `{object:'particles',index:2}` for a point or `{object:'wind',index:2,end:'from'}` / `end:'to'` for an arrow. These references work with `pin.point`, `camera.track` and `project3d`. A camera fit uses the batch's world coordinates. Allow extra padding for screen-sized marks.
- Set `renderScale:1` on `view3d` to draw one backing pixel per stage unit. Defaults are 1.5 for WebGL2 and 1 for Canvas, with the longest side capped at 2048 pixels. Use the same positive scale on both poses to avoid reallocating the canvas. At the repository root, `node scripts/benchmark-3d.mjs --scale 1` times 2,000 arrows and 50,000 points separately and together. It uses headless Chromium with SwiftShader and forced Canvas, including a synchronous pixel readback. Check playback on the presentation device.

## Dense repeated geometry

For 32 or more stationary copies of one mesh with the same lifetime, scale, rotation, grid and color, the compiler pools positions after fitting the camera. WebGL2 draws the batch in one call. This applies to `box3d` and compatible copies from `fromThree`. Give each object a stable ID. A moving, morphing, individually tracked or pinned object retains its own draw. To highlight a voxel, pin a label to its ID and leave the rest stationary.

On the CPU fallback batches above 30,000 triangles use depth-sorted flat footprints at each center. Pick a smaller example when exact silhouettes or intersections carry the explanation. Check on the intended hardware. For field morphs test two surfaces with overlapping stagger windows in both directions.

## Read a live camera value

Use `numberText` with `readout` when a lens or position changes continuously. The following example assumes a view named `studio`. Its two world points lie on the rim. Use the same points for `pin` markers. The 53.8 fallback documents the initial pose. The renderer evaluates the actual measurement on every frame, including drag.

```js
numberText('coverage',80,702,53.8,{
  precision:1, suffix:'% of frame height',
  readout:{view:'studio',property:'heightPercent',points:[[0,-1.4,0],[0,1.4,0]]}
})
```

`heightPercent` is the absolute vertical separation of the projected points divided by viewport height, in percent. It hides when a point is outside camera depth. Use `property:'distance'` for camera-to-target distance or `'fov'` for vertical field of view in degrees. The [dolly zoom](../examples/dolly.mjs) shows all three. The apparent height of a tilted object is generally different from the front-facing formula.
