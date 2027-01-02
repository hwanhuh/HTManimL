# HTManimL authoring guide

[Overview](README.md) · [Examples](#examples) · [Author a talk](#author-directly) · [Present](#present-and-inspect) · [Verify](#verify) · [Pages](docs/pages.md)

New here? [Build and check one click](skills/htmaniml/references/quickstart.md) with a circle, a TeX equation and live measurements. The [whole example](skills/htmaniml/references/recipes/first.mjs) fits in a single file. Then try the [QEM prediction and close-up](skills/htmaniml/references/quickstart.md#predict-zoom-and-compare). Use [player events](skills/htmaniml/references/events.md) to synchronize an external simulation with the steps and beats.

## Open the gallery

[Open the gallery](https://hwanhuh.github.io/HTManimL/#examples). Choose **↓ HTML** under a talk to save a self-contained file with both languages, animations and fonts. To browse the whole gallery offline, [build the local copies](#refresh-the-examples) and open `index.html`.

The original talk that inspired HTManimL, *Faster Inference, Fewer Bytes*, won first prize at the 2026 NC AI Dev Conference. Hwan Heo drew on [3Blue1Brown](https://www.3blue1brown.com/about/) when he made the talk. The gallery edition includes a bilingual viewing copy with its own controls. [Preview the gallery introduction](docs/gallery.png).

In the [opening animation](scripts/gallery/scatter.js), the letters in **HTML** slide apart to spell **HTManimL**. They dissolve into the 90,476 splats of the [Gaussian splatting example](examples/gaussian-splatting/cloud.mjs). The jellyfish swims, then its splats gather on a [torus](scripts/gallery/construction.js). Watch the surface unroll and the edge labels move into $2\pi R \times 2\pi r = 4\pi^2Rr$.

The opening plays against a dark background, then the jellyfish moves into the gallery. Select **Skip intro** or press **Esc** to go straight to the install prompt. Following a link to `#examples` or returning from a talk also skips the opening.

Use **Intro**, **Splats** and **Torus** to jump between scenes. Drag the jellyfish or torus to rotate it. Double-click to reset the view. With reduced motion enabled, the gallery opens on a still frame of the jellyfish.

**Open demo** starts the [rainbow talk](examples/rainbow.mjs). Follow a ray through a raindrop to see why the arc appears about 42° from the point opposite the Sun. To explore the jellyfish from the intro, open [3D Gaussian splatting](examples/gaussian-splatting.mjs) in the gallery. The [kernel fusion example](examples/fusion-story.mjs) adapts slides 9–16 of the original conference talk into editable scenes.

## Motion to watch

Shared words move for the full length of their track. Try the common factor in FlashAttention, scene 5, step 8. The title takes just over a second to settle as the formula changes underneath. Formula terms follow continuous arcs. The review tool records fleeting crossings in `report.json` as notes and still flags overlaps that persist or occur at a stop.

Camera readouts track the live view. Paused orbits survive palette changes. Text-only counters, math-prefixed readings, path splits and formula connectors interpolate during playback and scrubbing. The review command checks for hidden labels, crossing terms, overlapping words and sudden jumps around timed events.

Two short, editable studies show how to [open up a Q/K pipeline](skills/htmaniml/references/recipes/focus.mjs) and [pack occupied voxels into a row](skills/htmaniml/references/recipes/unpack.mjs). The [direction guide](skills/htmaniml/references/direction.md) walks through the cues. Both build with the same command as any gallery source.

Try these moments in the gallery.

- **Drawing with Fourier series** adds more rotating vectors. Watch the tip of the hummingbird’s tail as the average error falls. [Replay the complete drawing](https://hwanhuh.github.io/HTManimL/fourier-drawing.html?replay=1#scene=5&step=2).
- **Why 42°?** sends a family of parallel rays into a drop. [Watch the rays bunch up](https://hwanhuh.github.io/HTManimL/rainbow.html?replay=1#scene=3&step=4) near the peak of the curve.
- **The dolly zoom** keeps the ring between two marks. Advance again to separate the effects of moving the camera and changing the lens.
- **Gradient descent** leaves the first trajectory on the surface. Compare a second learning rate from the same starting point.
- **Conic sections** uses a single geometric construction to turn a distance of 15 into a perimeter of 45.

## Short examples for authors

Run `npm run build` to generate these studies in `dist/recipes/`. When planning a scene change, start one click earlier. What did you ask the viewer to look at? Give that mark a job in the next drawing.

- **Change the unit.** In [latency](https://hwanhuh.github.io/HTManimL/recipes/latency.html?replay=1#scene=2&step=1), the border of a kernel becomes two equal, empty tracks. Only then does elapsed time determine the lengths of the bars. [Inspect the split](skills/htmaniml/references/recipes/latency.mjs).
- **Keep the data.** In [packing](https://hwanhuh.github.io/HTManimL/recipes/packing.html?replay=1#scene=2&step=1), follow the two uncommon bytes into a side stream. Each leaves a three-bit code behind. On the next click the three rows shrink to a common bit scale. [Check the byte order](skills/htmaniml/references/recipes/packing.mjs).

- **Follow identical terms.** Open `named-terms.html`. Advance twice, press **T** and scrub the swap. Two copies of $x_1$ cross on separate paths. Each wire stays with its own copy. See the [source](skills/htmaniml/references/recipes/named-terms.mjs) and [named-term guide](skills/htmaniml/references/terms.md).
- **Show the evidence before the answer.** Open `bf16.html`. Eight samples form two histograms. Watch the frequencies light up before the two entropy calculations. The [source](skills/htmaniml/references/recipes/bf16.mjs) checks the frequencies, displayed values and timing. Compare the [simultaneous version](skills/htmaniml/references/recipes/bf16-together.mjs) in `bf16-together.html`. Both reach the same final image. Scrub the last transition to 32% and follow the six copies of exponent 126 into the equation.

## Inside a presentation

Open [the kernel fusion demo](https://hwanhuh.github.io/HTManimL/kernel-fusion.html) and advance to scene four. Press T and replay with R. How much global memory traffic remains when three kernels become one? In scene five, four values leave the highlighted lane only after the row has unfolded. Try `examples/shift.html` to inspect a continuous measurement.

- [Authoring](skills/htmaniml/references/authoring.md) supports moving number labels, shared title words, embedded local fonts and raster images, inline TeX and traced links with adjustable ports.
- [Timing](skills/htmaniml/references/timing.md) includes a click-wide `captionAt` and documents automatic header targets. A claim can wait through several beats.
- [3D](skills/htmaniml/references/science.md#dense-repeated-geometry) batches compatible static copies. Independent field phases, delayed pins and path-bound formulas work during scrubbing and reverse playback.
- Offline review samples short actions and checks painted bounds, blank canvases, clipping and text collisions. A human still needs to verify which claim the motion supports.

## Mesh transitions

Open [the mesh transition demo](https://hwanhuh.github.io/HTManimL/morph.html) or [inspect its source](skills/htmaniml/examples/morph.mjs). The cube and sphere have different triangulations. The sphere and torus also differ in topology. Press T, step forward, and drag a timing row to examine the two methods. On the final click the aperture holds while the camera continues.

- [Direct the timeline](skills/htmaniml/references/timing.md) with named cues, per-channel windows, ordered stagger, holds, speed changes and cubic Bézier timing.
- [Choose a mesh transition](skills/htmaniml/references/science.md#meshes-with-different-connectivity) using exact indexed correspondence, a common radial atlas or a signed field. Automatic modes are approximate and require aligned closed surfaces. The field method can change topology and does not preserve point identities.

## Scene continuity

When a highlight leads into the next explanation, plan its first move before finalizing the previous click. The [latency study](skills/htmaniml/references/recipes/latency.mjs) splits a single outline into two empty time tracks. The [packing study](skills/htmaniml/references/recipes/packing.mjs) separates the contents of an exception slot from its address. See [directing the handoff](skills/htmaniml/references/direction.md#give-the-highlight-a-job) for the distinction between a shared subject and a visual echo.

Scene changes now have their own [direction guide](skills/htmaniml/references/continuity.md) and contact sheets. The [authoring API](skills/htmaniml/references/authoring.md) includes reusable selections, staged transitions, a 2D camera, progressive strokes and tracked markers. SVG overlays can follow points in a rotating 3D viewport. Compatible meshes can interpolate on the GPU or in the software fallback.

For a short demo open [the winding number demo](https://hwanhuh.github.io/HTManimL/gwn.html#scene=6&step=3) and advance once. Ten spherical triangles return to the open cube, its vertical section stays in view and the height plot appears next to it. Replay with R or scrub backward. Compare the two-dimensional rim in chapter 2 to the viewpoint at the end of chapter 1.

## Examples

Each HTManimL example has a **Prompt** button in the [gallery](https://hwanhuh.github.io/HTManimL/#examples). These edited starting prompts give your agent the teaching goal and a visual cue. **Copy prompt** includes the reference URL when one is shown. The agent chooses the scenes, drawing and timing. **View code** opens the source of the version in the gallery.

To see one prompt directly, open [the FlashAttention prompt](https://hwanhuh.github.io/HTManimL/#prompt-flash-attention). The original conference talk predates the engine and has its own player.

[Browse the presentations and their editable sources](examples/). Each presentation includes the English and Korean versions. Use Node.js 20 or later to rebuild a talk. The [refresh instructions](#refresh-the-examples) cover library and gallery changes.

Three short studies each isolate one idea. [Adding fractions](https://hwanhuh.github.io/HTManimL/fractions.html) brings two numerators into the same fraction. [Tracking a moving subject](https://hwanhuh.github.io/HTManimL/tracking.html) shows what happens when a ball finishes its move a second before the camera. [A moving tangent](https://hwanhuh.github.io/HTManimL/tangency.html) follows a point on a growing semicircle, then fixes the radius to derive the right angle.

In [Modal interchange in jazz](https://hwanhuh.github.io/HTManimL/jazz-modes.html), the keyboard and the [listening controls](examples/jazz-modes/listen.mjs) read the same notes. Press **Listen** to hear the current step. Muting keeps the keys moving. Scrubbing stops playback so you can inspect a chord in silence. To rebuild the offline talk with its controls, run this from the project root.

```sh
node skills/htmaniml/scripts/deck.mjs build examples/jazz-modes.mjs jazz.html --extension examples/jazz-modes/listen.mjs --strict
```

Earlier examples remain available directly. Open [Towers of Hanoi](https://hwanhuh.github.io/HTManimL/hanoi.html) for staged moves, [the wagon-wheel effect](https://hwanhuh.github.io/HTManimL/wheel.html) for discrete sampling and [softmax invariance](https://hwanhuh.github.io/HTManimL/shift.html) for matching repeated symbols.

[Drawing with Fourier series](examples/fourier-drawing.mjs) samples a continuous pen stroke at 4,096 evenly spaced positions along its length. The mean fixes the origin. Each pair of frequencies adds two rotating vectors. Change the cutoff to compare the error across the whole drawing with the error at the tip of one feather.

[Why 42°?](examples/rainbow.mjs) traces two refractions and one internal reflection in a spherical drop. It uses a refractive index of 4/3 for the first ray, then [different indices for red and violet](https://org.coloradomesa.edu/~chmiddle/research/files/Rainbows.pdf#page=32). The ray spacing illustrates the concentration of light. The colors and brightness are illustrative.

The Gaussian splatting talk adapts [A Comprehensive Analysis of Gaussian Splatting Rasterization](https://hwan-h-heo.github.io/blogs/posts/a-comprehensive-analysis-of-gaussian-splatting-rasterization/). The opening jellyfish is a procedural illustration. Its three depth layers are included in the package. To regenerate them, run `node examples/gaussian-splatting/render.mjs` with Node.js 22 or newer.

The flow matching talk adapts [From Flow Matching to Optimal Transport](https://hwan-h-heo.github.io/blogs/posts/from-flow-matching-to-optimal-transport-a-physics-based-view-of-generative-models/). It uses a one-dimensional Gaussian example to compare straight training paths, the trajectory of the conditional mean velocity field and an optimal coupling. You can check each of the three paths analytically.

The quad remeshing deck adapts Hwan Heo’s [Quad Remeshing](https://hwan-h-heo.github.io/blogs/posts/quad-remesh/). Its Armadillo figures and 32-face greedy fixing trace come from the article and its original animation. The 52 mm sleeve, square pyramid and two-path gradient example are teaching models. The presentation computes the geometric examples locally, then replays recorded solves for the mixed-integer example. The four variables are shown to three decimals. Intermediate motion illustrates the change between solutions.

For the method, see [Mixed-Integer Quadrangulation](https://cgg.unibe.ch/publications/miq/) and [QEx](https://www.graphics.rwth-aachen.de/publication/204/ebck2013_1.pdf). The extraction chapter follows one unit cell through the input triangulation. Its auxiliary chart rotation, zero-length edge and flipped triangle illustrate specific cases from [libQEx](https://github.com/hcebke/libQEx/tree/517dcaa0cc87646baa89e52cfc8e23766776f6d5). The HTML does not link or execute the C++ solver or extractor.

The GWN presentation adapts Hwan Heo’s [Generalized Winding Number](https://hwan-h-heo.github.io/blogs/posts/generalized-winding-number/). It uses an open box as a worked example of the signed solid angle in [Jacobson, Kavan and Sorkine-Hornung (2013)](https://igl.ethz.ch/projects/winding-number/).

[BF16 packing and Triton decode](examples/bf16-triton.mjs) follows slides 25–30 of the original talk. Start with eight BF16 words or jump to [the Triton decoder](https://hwanhuh.github.io/HTManimL/bf16-triton.html#scene=4&step=1) to follow three GPU blocks. The build packs and decodes a 768-word teaching tensor on the CPU. The saved HTML illustrates the Triton execution model. The 13-byte sample counts only the payload. The 1,536-byte temporary buffer covers one decoded layer, excluding resident weights, activations and GEMM workspace.

The spatial and kernel examples use explicit counting models. Runtime depends on the hardware and implementation. In the spatial example a token represents one exposed cell in an illustrative 6 × 6 × 6 grid. In the kernel example the counts cover logical transfers of the row data.

The FlashAttention deck separates the illustrative per-head FP16 counts from the A100 benchmark reported in [Dao et al., Fig. 2](https://arxiv.org/pdf/2205.14135#page=6). Its tile schedule follows [FlashAttention-2, Algorithm 1](https://arxiv.org/pdf/2307.08691). The 128 MiB difference covers only logical reads and writes of the two intermediate matrices in the example.

## Keep a diagram accurate between clicks

The [moving tangent](skills/htmaniml/references/recipes/parabola.mjs) animates one number, `x`. [Expressions and bindings](skills/htmaniml/references/bindings.md) compute the position, slope and readings from that input each time you seek. Press **T** and select a mark to see its inputs.

```sh
node skills/htmaniml/scripts/deck.mjs build skills/htmaniml/references/recipes/parabola.mjs parabola.html --strict
node skills/htmaniml/scripts/deck.mjs review parabola.html review/parabola --midpoints --strict
```

Open `parabola.html#scene=1&step=2&at=.5`. The height should be 1 and the slope 2. The [geometry checks](skills/htmaniml/references/review.md#measure-moving-geometry) independently measure the point and tangent on the rendered stage. Failed checks include a link to the sampled time.

Use the same build and review commands with a different source to try these studies.

- [Which edge costs less to collapse?](skills/htmaniml/references/recipes/qem.mjs) Start with two choices. Follow one midpoint down to its error plane and return to the full mesh to compare the two costs. [Play the study](https://hwanhuh.github.io/HTManimL/recipes/qem.html)
- [Crossing a scene boundary](skills/htmaniml/references/recipes/carry-params.mjs) moves from 0 to 2 in two seconds. At the midpoint the height is 1. Remove `carryParams:['u']` to see why interpolating endpoint heights gives 2. Only carry inputs whose meaning and units stay the same. [Play the study](https://hwanhuh.github.io/HTManimL/recipes/carry-params.html?replay=1#scene=2&step=1)
- [A thousand temperature readings](skills/htmaniml/references/recipes/sensor.mjs) uses a table prepared at build time. At reading 599 the displayed mean rounds up to 27.00 °C. The label and line use the same rounded value. The unrounded mean reaches 27 °C one reading later. [Play the study](https://hwanhuh.github.io/HTManimL/recipes/sensor.html?replay=1#scene=1&step=3)
- [Six cards](skills/htmaniml/references/recipes/layout.mjs) switch from a row to two columns. Change languages or reverse the move. [Measured layout](skills/htmaniml/references/layout.md) keeps the frames and arrows attached. [Play the study](https://hwanhuh.github.io/HTManimL/recipes/layout.html?replay=1#scene=1&step=2)
- [A parabola up close](skills/htmaniml/references/recipes/camera2d.mjs) follows the point through three zooms. The camera and tick labels read the same magnification. [Play the study](https://hwanhuh.github.io/HTManimL/recipes/camera2d.html?replay=1#scene=1&step=3)

- [Curves](skills/htmaniml/references/recipes/curves.mjs) moves the point and tangent on a growing semicircle. At the midpoint the radius is 90. The [curve guide](skills/htmaniml/references/curves.md) also shows how to split a graph at a pole.
- [Tracking](skills/htmaniml/examples/tracking.mjs) shows two cameras watching the same ball. Look at the crosshairs when the ball stops halfway through the shot. [Camera tracking](skills/htmaniml/references/tracking.md) follows the subject through an orbit and a lens change.

## Equations and 3D

Three short studies show how to keep a reference point visible as the drawing changes.

- [The area of a square](skills/htmaniml/references/recipes/derivation.mjs) sends two colored copies of `x` from different strips into a sum. [Align the four rows](skills/htmaniml/references/terms.md#line-up-a-derivation) on the equals signs and follow the two copies into `2x`. [Play the study](https://hwanhuh.github.io/HTManimL/recipes/derivation.html?replay=1#scene=1&step=2)
- [Shearing a cube](skills/htmaniml/references/recipes/shear.mjs) moves seven layers by different amounts. Rotate the result to compare the slanted edge and the perpendicular height. For larger fields, [point and arrow batches](skills/htmaniml/references/science.md#animate-point-clouds-and-vector-fields) keep stable row indices. Measure the local rendering cost with `node scripts/benchmark-3d.mjs --scale 1`. [Play the study](https://hwanhuh.github.io/HTManimL/recipes/shear.html?replay=1#scene=1&step=2)
- [Two maps on one sheet](skills/htmaniml/references/recipes/texture.mjs) tracks three colored cells through two deformations and their composition. A [UV window](skills/htmaniml/references/science.md#paint-and-clip-a-deforming-sheet) cuts the same patch from all three sheets. [Play the study](https://hwanhuh.github.io/HTManimL/recipes/texture.html?replay=1#scene=1&step=2)

The [fraction study](skills/htmaniml/examples/fractions.mjs) copies two numerators into an already typeset result. Scrub the move and watch the arrows. A single formula can have [separate timing and paths for named terms](skills/htmaniml/references/terms.md), even when the sources belong to different equations.

Use the [math and 3D authoring guide](skills/htmaniml/references/science.md) for the full API. MathJax runs at build time and outputs vector geometry. A deck with no 3D content skips the WebGL renderer. This entire scene works offline.

```js
export default ({math,tex,view3d,surface3d}) => {
  const bowl = surface3d('bowl',(u,v)=>{
    const x=4*u-2, z=4*v-2;
    return [x,(x*x+z*z)/5-.6,z];
  }, {grid:12,color:'#54dcca'});
  const frame = yaw => ({nodes:[
    math('loss',100,420,tex`f(x,z)=\frac{x^2+z^2}{5}`,{size:45}),
    view3d('view',590,200,925,590,{
      camera:{yaw,pitch:42,distance:9}, objects:[bowl], interactive:true
    })
  ]});
  return {title:'Quadratic',appearance:'auto',scenes:[{
    title:'Which way is downhill?',steps:[frame(-45),frame(20)]
  }]};
};
```

Reuse a `math` ID to match subexpressions, powers, indices and individual symbols automatically. Use `morph:'outline'` for a single-slot digit change and `morph:false` for a clean swap. The correspondence is visual. Check ambiguous formula transitions in the viewer.

For repeated symbols, write `\term{left}{x_1}+\term{right}{x_1}` inside a `tex` template and keep the node ID stable. The [softmax example](skills/htmaniml/examples/shift.mjs) uses `termFrom` to collect the denominator's two shifts into one factor. On an exported slide, `motionDeck.terms` reports the visible terms and their positions in stage coordinates.

Use `THREE` in the authoring function to create meshes, geometry and groups. `fromThree` captures named objects and their world transforms at build time. The standalone player renders the triangles with its own lighting. Use opaque solid colors. Live Three.js shaders, textures and scene callbacks stay outside the export. Cameras can frame a set of objects by ID, traverse keyframes, roll and perform a `dollyZoom`.

Drag an interactive view to orbit. Double-click to restore the authored pose. Both the camera and individual objects can be animated between stops. The 3D API supports indexed triangles, procedural surfaces, solids and rods. On a device without WebGL2, a Canvas 2D fallback uses approximate lighting and depth sorting. Check for occlusion on the actual presentation device. Keep the diagram readable at its default angle.

## Give an agent a concept

Run `npx skills add hwanhuh/HTManimL` in your project or follow the [manual installation instructions](skills/htmaniml/README.md#manual-installation). The `htmaniml` skill includes the compiler, player, fonts and examples. Run `node scripts/deck.mjs --version` from inside the installed skill to verify it. Building requires Node.js 20 or later.

Example prompts

> $htmaniml 왜 같은 해상도의 3D 형상이라도 전역 어텐션 연산량이 달라지는지 한영 발표로 보여줘.

> Use $htmaniml to show why a hash table can slow down as it fills up. Explain it to someone who understands arrays.

A plain concept is sufficient. Optionally specify the audience, runtime, source data, languages or a comparison to demonstrate. The agent plans the explanation and writes the module. The CLI runs that module and renders the result. It does not call a model. Inspect factual claims, reading time and the hardest transition before presenting.

## Build a deck by hand

You need Node.js 20 or later to build slides. Viewing a deck only takes a browser. No dependency installation is required for the following command.

```sh
node skills/htmaniml/scripts/deck.mjs build skills/htmaniml/examples/morph.mjs talk.html
```

Open `talk.html` and advance with the arrow keys. To use an agent, [install the skill](#give-an-agent-a-concept). For a new presentation, set `appearance:'auto'` to use both palettes. Omit this option to keep a fixed palette. The [authoring guide](skills/htmaniml/references/authoring.md#light-and-dark-presentations) shows how to pair custom colors.

## Author directly

Save as `transfer.mjs`.

```js
export default ({rect, circle}) => {
  const pose = (x, y) => [
    rect('barrier', 690, 460, 220, 220, {rx:12}),
    circle('packet', x, y, 40, {fill:'$accent'})
  ];
  return {
    title:'Delivery',appearance:'auto',
    scenes:[{
      title:'How can the packet clear the barrier?',
      steps:[
        {nodes:pose(400,610)},
        {duration:1600, beats:[
          {at:0.25, nodes:pose(400,320)},
          {at:0.75, nodes:pose(1200,320)}
        ], nodes:pose(1200,610)}
      ]
    }]
  };
};
```

```sh
cli=skills/htmaniml/scripts/deck.mjs
node "$cli" check transfer.mjs
node "$cli" build transfer.mjs transfer.html
node "$cli" build examples/spatial.mjs spatial-en.html --lang en
```

Every step and intermediate beat defines the full drawing. Stable IDs connect corresponding shapes. The runtime interpolates positions, colors, rotations, compatible paths and labels. Links follow their endpoints. Split and merge anchors, staggered timing, control points and intermediate poses handle more complex changes. Read the [authoring API](skills/htmaniml/references/authoring.md), [diagram helpers](skills/htmaniml/references/primitives.md) and [direction notes](skills/htmaniml/references/direction.md).

**Trust boundary.** Build and check import executable JavaScript with your local permissions. Inspect unfamiliar source before running it. The output contains the scene data and every included translation. Only bundle material you can share. Standalone playback uses inline script and style. Hosts with restrictive Content Security Policy may require serving the executable script as a separate same-origin resource.

## Present and inspect

| Action | Controls |
| --- | --- |
| Step forward or back | Right arrow, Space, left arrow, swipe |
| Jump to a scene | O for the contents, Home or End for the first or last step |
| Timing tracks | T to toggle, [ and ] to jump between cues, drag a track to seek |
| Record a silent live take | T → Record in browsers with tab capture, then V to save |
| Inspect motion | P to pause or resume, R to replay, drag the scrubber where visible |
| Fullscreen, language or theme | F for fullscreen, L for language, D for light or dark mode |
| Share a specific frame | Append `?lang=en#scene=2&step=1` to a bilingual deck URL |

The SVG retains a 16:9 composition in portrait and landscape. Landscape gives diagrams more space on phones. Reduced-motion preferences skip automatic transitions. You can still explicitly replay one. The browser API uses zero-based indices, while the URL uses one-based numbers.

```js
window.motionDeck.go(1, 1);
window.motionDeck.seek(0.75);
window.motionDeck.setLanguage('en');
```

## Render a video

With Playwright Chromium and FFmpeg installed, export a complete talk, a selected range or the square gallery animation. The hero and promo commands build the gallery on first use. Run `npm run gallery` again after editing the animation.

```sh
npm run render -- skills/htmaniml/examples/dolly.mjs dolly.mp4
npm run render -- examples/fusion-story.mjs fusion.mp4 --from 1.1 --to 3.1 --theme dark --fps 60
npm run render:hero -- hero.mp4 60
npm run render:promo -- promo.mp4 60
```

For a narrated MP4, [map a local recording and captions to each step](skills/htmaniml/references/video.md#sync-a-local-recording). The language selects its own timing. The HTML still advances on click. A [local frame cache](skills/htmaniml/references/render-cache.md) lets you revise one passage and reuse unaffected frames.

```sh
npm run render -- talk.html talk-ko.mp4 --lang ko --narration cues.json --cache .htmaniml-frames
```

The [rainbow article](https://hwanhuh.github.io/HTManimL/docs/rainbow.html) embeds the last scene of the talk. In the [kernel fusion article](https://hwanhuh.github.io/HTManimL/docs/fusion.html), one click joins three kernels. The [jazz article](https://hwanhuh.github.io/HTManimL/docs/jazz.html) lets you isolate one voice, then hear the surrounding chords. Its clip uses the same notes and Web Audio instrument as the slides. The dedicated script renders those notes offline and synchronizes the key presses to the audio. Run the corresponding command after changing a sequence.

```sh
npm run render -- examples/rainbow.mjs docs/rainbow.mp4 --from 5.1 --to 5.4 --hold 650 --theme dark --lang en --fps 60 --size 1080p --crf 16
npm run render -- examples/fusion-story.mjs docs/fusion.mp4 --from 2.4 --to 3.1 --hold 1250 --theme dark --fps 60
node scripts/render-jazz.mjs
```

The 39.6-second hero follows the full gallery loop. The 30-second promo carries the jellyfish straight into the torus area proof and finishes on the HTManimL wordmark. Both films use the gallery’s own playhead, a scripted drag and the same offline renderer as the talks. [Choose timing, resolution and quality](skills/htmaniml/references/video.md).

## Verify

```sh
npm ci
npm run check
npm test
npx playwright install chromium webkit
npm run test:browser
npm run test:webkit
npm run examples
node scripts/check-examples.mjs
npm run test:gallery
```

[Review a slide](skills/htmaniml/references/review.md) at a particular size, in a particular language and theme. For example, after building the gallery try

```sh
node skills/htmaniml/scripts/deck.mjs review dist/recipes/bf16.html review/bf16-phone --theme dark --lang ko --viewport 390x844 --midpoints --strict
```

To inspect one edit, keep the previous HTML and compare the same scene and click in both files. Each row in `compare-*.png` shows the previous and current frames at the same fraction. Run the full review before sharing.

```sh
node skills/htmaniml/scripts/deck.mjs review talk.html review/edit --only 3.1 --compare previous.html --midpoints --strict
```

The [kernel fusion example](examples/fusion-story.mjs) uses `afterDraw` to verify the full memory transfer is visible before the cost appears. The check samples the rendered path and equation. Add explicit samples for very short events.

Use `step.expect` or an external `--expect checks.json` file to check displayed values, minimum size, visibility and reveal order. Failed expectations fail strict review. The reviewer also flags sparse formula transitions and possible pauses in `attention-*.png` when it finds them. Check those frames in context. An empty list of expectations means the reviewer has no numerical claims to test.

The WebKit regression checks composited pixels at desktop and phone sizes, including a simulated failed WebGL copy. Set `MOTION_WEBKIT_PATH` for a custom Playwright WebKit executable.

For a single output, run `node skills/htmaniml/scripts/deck.mjs review transfer.html review/transfer --midpoints`. Chromium captures every step and beat plus 25%, 50% and 75% of each animated segment, named cues, interior timing keys and up to 32 distinct active interval midpoints per click. Open `bridges-*.png` to see the outgoing, middle and incoming frames together. `--strict` on check, build and review rejects unexplained cuts and scene changes with no detected shared subject. Strict review also rejects detected blank frames, missing subjects, empty 3D views, clipped bounds and text collisions. Strict mode checks continuity and the listed visual problems. It does not validate every JavaScript option name. Inspect the visual result even after a clean report. A new review replaces its own captures and removes obsolete sheets from the previous report. Use one output directory per deck and language if you need to retain multiple reviews. Open the numbered contact sheets and inspect suspected overlaps in `report.json`. Non-text occlusion, scientific correctness and whether the animation communicates the idea require a visual and editorial pass. Use the same fonts and browser you expect at presentation time.

## Measure playback cost

[Open the wave field](https://hwanhuh.github.io/HTManimL/wave-field.html) or [edit its source](skills/htmaniml/examples/wave-field.mjs). The second step moves the surface, arrows and camera together. The third keeps the same camera and geometry while moving the panel. This shows when it is safe to reuse a frame. The benchmarks below use a separate fixed workload for repeatable measurements.

After running `npm run examples`, run either benchmark from the repository root.

```sh
node scripts/benchmark-playback.mjs
node scripts/benchmark-3d.mjs --scale 1
node scripts/benchmark-3d.mjs --scale 1 --held
```

The playback test opens nine of the locally generated HTML examples in Chromium. It plays up to 1.4 seconds of each selected transition at normal speed, then measures 60 direct seeks with a layout read. Each JSON row includes frame intervals, average main-thread work per observed frame (`taskMs`), and median and 95th percentile seek times. Script and layout measurements are parts of browser work and may overlap. Refresh rate limits visible frame cadence, so check task time even when both runs show the same median interval.

To compare builds, save the old HTML files before rebuilding. Run `node scripts/benchmark-playback.mjs old-examples examples` with the same filenames in both folders. The script alternates which build runs first. Repeat under similar load and check the listed renderers. A change in the browser or display can shift a result by more than the optimization being measured.

The 3D workload measures 50,000 points and 2,000 vectors separately and together, with a one-pixel readback to wait for drawing. Pass `--held` to move the combined panel across the stage while keeping its geometry and camera fixed. At scale 1 the drawing buffer is 1280 × 720. It uses SwiftShader for WebGL2 and runs the Canvas fallback separately. These are software measurements. Test on the intended device before promising a frame rate.

## Switching to a different subject

Carry the same point or term across a boundary whenever it still represents the same quantity. If the coordinate system and subject both change, the incoming step can specify `duration:1250, transition:'dissolve', transitionReason:'Switch to a different mesh.'`. Scrub and replay the blend like any other step. See the [continuity guide](skills/htmaniml/references/continuity.md) for the marker handoff and the [authoring guide](skills/htmaniml/references/authoring.md) for timing restrictions.

## Compatibility

The supported authoring interface is the documented `.mjs` format and its helpers. The CLI exposes `build`, `check`, `review` and `render`. Run `node skills/htmaniml/scripts/deck.mjs --version` to identify your installation. Each exported presentation contains its own player. Rebuild from source to adopt a newer player. Internal SVG structure, the embedded JSON format and automatically matched glyph paths can change between versions.

## Implementation notes

Keep the number of visible marks and triangles manageable and document any sampling assumptions. The runtime supports TeX math expressions. Document preambles, dynamic LaTeX package loading and direct GLB import are outside this version.

## License

The [MIT License](LICENSE) covers the HTManimL gallery, compiler, player, authoring skill and original example code. The separate conference presentation, its artwork and the two Armadillo figures from the blog retain their original terms. Each standalone HTML includes the player notice. You choose the terms for your slide content. Embedded media, fonts and third-party software retain their own terms.

The standalone [conference talk](showcase/faster-inference-fewer-bytes.html) embeds the notices for KaTeX, Three.js and the fonts it uses.

The build-only MathJax module lives in `skills/htmaniml/scripts/vendor`. It bundles MathJax, mathjax-tex-font and mathjax-newcm-font 4.1.3 under the [Apache 2.0 license](skills/htmaniml/scripts/vendor/MathJax-LICENSE). The same directory includes Three.js core r188 under the [MIT license](skills/htmaniml/scripts/vendor/Three-LICENSE). Run `npm ci` followed by `npm run vendor` to rebuild both modules from the pinned packages. No npm install is required to compile a presentation with the included skill.


## Refresh the examples

Run `npm run build` to compile the talks and authoring studies into `dist/` with Node.js alone. Run `npm run gallery` to generate the local gallery in `dist/` with Playwright and Chromium.

To generate the local gallery, including the standalone `examples/*.html` files, run

```sh
npm ci
npx playwright install chromium
npm run examples
```

Open `index.html` directly. The build also creates the gallery posters. Edit the source files, rebuild, and run `npm run test:gallery`. Commit only your source changes. [Pages](docs/pages.md) builds a new copy from those sources.

To inspect the rainbow example, run `node skills/htmaniml/scripts/deck.mjs review dist/rainbow.html review/rainbow --only 1.2 --midpoints --scan-labels --strict`. The captures and measured reveal order are in `review/rainbow/`. A passing sample checks the specified moment and conditions. It cannot judge the explanation or guarantee that every frame is clear.

[Manrope](skills/htmaniml/assets/manrope-OFL.txt) supplies the Latin type in the example gallery and presentations. The conic sections and BF16 examples also include [Noto Sans KR subsets](examples/OFL.txt). [Quad remeshing](examples/quad-remesh/OFL.txt), [Gaussian splatting](examples/gaussian-splatting/OFL.txt) and [Flow matching](examples/flow-matching/OFL.txt) each embed a Korean subset. These fonts ship under the SIL Open Font License.
