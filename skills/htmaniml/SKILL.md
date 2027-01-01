---
name: htmaniml
description: Create or revise offline, animated HTML presentations that explain a mechanism, algorithm, scientific idea or system using coordinated diagrams, animated LaTeX terms and interactive 3D scenes with Three.js and WebGL. Use when the user gives only a concept, a paper, or a sketch and wants a technical talk, step-through visualization or interactive slides with meaningful object motion. Also use it to render an HTManimL talk or clip to MP4 or help record a live demonstration.
license: MIT
metadata:
  author: Hwan Heo
  homepage: https://hwanhuh.github.io/HTManimL/
---

# HTManimL

Deliver an editable `.mjs` source and a self-contained `.html` the user can actually present. The runtime ships here. Work in the user's output directory, leaving the installed skill intact. Use their language. A short concept is enough to start. Choose a reasonable audience, scale and worked example when unspecified. Ask only if missing information would materially change the explanation.

## Set up the stage

For a first talk, start with the [single-file working example](references/recipes/first.mjs) and its [quick start](references/quickstart.md). They cover 2D marks, TeX, one click, timing and browser checks. Use the specialist guides only as the talk needs them.

Start new talks with `appearance:'auto'` for paired light and dark palettes and the embedded Manrope face. Match the language of the request. Use English first for the packaged examples. Keep one clear question, one visual subject and a stable reference on screen. Let the player handle navigation. Reserve most of the 16∶9 stage for motion. Assign custom diagram colors a light and dark pair using the [authoring guide](references/authoring.md). Keep an existing author's palette unless they ask you to change it.

## Direct the explanation

1. Identify the question someone could answer **after** watching. Which familiar view lets them see the relationship directly? Keep that view as a reference across scenes. Add an abstraction when it reveals something the familiar view hides. Before revealing the answer, check what they could predict from the picture and why. Find a tiny example where the answer is surprising, then compute its ground truth in code. Explain assumptions. Distinguish counted operations, illustrative timings and measured data.
2. Plan the motion across each pair of clicks, including scene changes. Start with the last thing the viewer was asked to look at. What will that exact point, edge or word **do** next? Put the emphasis on the departing frame so the eye is already there when motion starts. Read [continuity.md](references/continuity.md) for a multi-scene deck. Give a continuing subject a stable ID.
3. Design the pivotal transition first. Examples in [direction.md](references/direction.md) show how to turn verbal reasoning into a sequence of motion cues. A data point takes an actual path, a quantity splits, an edge follows a moving endpoint, or a constraint fills up. If removing the motion costs no understanding, rethink that step. For a prediction, stop before giving away the answer. Within the next click, follow a highlighted detail into a close-up, reveal the evidence in order, then return to the original view for comparison. See the [QEM example](references/quickstart.md#predict-zoom-and-compare).
4. Compose for projection. Start with a distinctive drawing that poses the question. Allocate much of the frame to the mechanism. Establish a quiet base color, a stable accent for the tracked item and a second for its consequence. Keep a clear hierarchy, short local labels and room for movement. Vary the composition when the reasoning changes. Let the final state answer the opening question with the same object or a derived number. Avoid unnecessary app chrome, generic card grids, speaker notes and marketing copy.
5. Read [authoring.md](references/authoring.md) for the exact API. Consult [primitives.md](references/primitives.md) for arrays, voxels and plots. Use data-driven loops and small domain functions in the source for novel visuals. Match shape IDs across steps. Give every step its complete final state. For multiple actions in one click, see the complete [three-move example](examples/hanoi.mjs). Use the same pivot and angle on all marks attached to a rotating object. For dense technical sequences, [kernel-fusion.mjs](examples/kernel-fusion.mjs) follows four values from an array into registers, a reduction tree and a byte count. Consult it after planning your own narrative. Keep deck content out of player code.

For a calculation, draft one line before drawing. Name the sample, the quantity and its units, the evidence that survives the move and the moment the answer may appear. In the [BF16 study](references/recipes/bf16.mjs), trace exponent 126 into a stack of six, highlight 6/8 and 2/8, keep the entropy definition visible, then evaluate the two fields separately. The [review guide](references/review.md) shows how to test the displayed values and ordering.

## Keep the explanation true in motion

- For a moving construction, write down the input, the values it determines, what must stay true between stops and an independent way to check it.
- For a point on a curve, decide whether the input or the distance traveled sets the pace. Use [parametric curves](references/curves.md) to keep a marker, tangent and trace together. Give `sampleCurve` explicit breaks at discontinuities.
- Decide what must remain readable **during** each change. Keep the question, source and units visible. Before each reveal, say what the viewer can now predict and why. Label an early prediction as a question or hypothesis. For a conclusion that depends on a completed trace, check `{target:'result',afterDraw:'path'}`. Use `captionAt:.78` to hold the conclusion through multiple beats, or schedule `@title` and `@subtitle`. Apply the same evidence cue to ordinary instructions and visible readings. Plain single-line titles preserve shared words. Inspect word order in each language.
- If several marks depend on the same measurement, animate one input in `params`. Use [expressions and bindings](references/bindings.md) for the dependent positions, paths and `numberText` readings. The [moving tangent](references/recipes/parabola.mjs) shows how to keep the point, line and slope consistent while scrubbing. For a [running measurement](references/recipes/sensor.mjs), derive color and wording from the same rounded reading. Check both sides of a threshold and equality. For camera distance, field of view or projected height use [live measurements](references/science.md#read-a-live-camera-value).
- Check a relationship at several times, including away from the midpoint. Use [geometric checks](references/review.md) to compare a rendered point against an independent calculation or a connector against the mark it must follow. Reopen a failed sample at its reported URL. For a local change, save the earlier HTML and review with `--only 3.1 --compare previous.html --midpoints` before checking the full deck.
- Let a source arrive before its arrow draws. Use `link` with fractional ports between moving objects, or `polyline` with a `follow` marker on a fixed route. Keep columns ordered as a table unfolds. Trace one highlighted cell all the way through.
- Pick a pace for each event. A focus change can be quick. A change of coordinates followed by a transfer needs time for the eye to switch targets. See the worked timings in [direction.md](references/direction.md).

For a long source, choose one question a viewer can settle by watching. Carry a concrete example through a failed prediction, a correction and a visible check. Distinguish illustrative numbers from source measurements. For surfaces, use [actual face edges](references/recipes/edges.mjs) to track the same seam through a change of coordinates.

Use one caption schedule per click. For a delayed conclusion, put `captionAt` on the arriving step and leave captions off the intermediate beats. For beat captions or an `@caption` track, omit `captionAt`.

## Connect the scenes

Before choosing a dissolve, ask two questions.

- **Returning to an earlier example?** Restore its recognizable arrangement before extending it, even if another example intervened.
- **Same idea, different objects?** Isolate the shared quantity or reference. Keep it visible and give the new instance its own ID. A shared label does not establish identity.

Compare the drawings with their titles covered. Look for a useful common contour, alignment or direction. A highlighted border can open into empty chart tracks. An exception can leave its slot and move into a side stream while a code stays in its place. If only the shape carries over, clear the old units and establish the new scale before displaying a value. See [the latency and compression walkthroughs](references/direction.md#give-the-highlight-a-job). A visual resemblance alone cannot establish a data relationship.

Test the move from one click **before** the change through one click **after** it. At normal speed, can you point to the departure, follow the motion and predict where to look next? If the answer appears first, move its reveal later. If the eye has to search, fix the departure and the path before adjusting the easing.

Inputs are local to a scene. When the next scene continues the same calculation, put [`carryParams:['u']`](references/continuity.md#carry-an-input-across-scenes) on its first arriving step. Check the units and formula on both sides. Without this opt-in, even identically named inputs can produce a straight line between endpoints of a curved path.

Use [measured layout](references/layout.md) for a group that moves as one or needs to resize when translated. Use [a bound 2D camera](references/bindings.md#follow-a-moving-point-with-a-2d-camera) for a nonlinear zoom. Keep labels outside the moving viewport with `fixed:true`.

For a dense diagram, run the [Q/K focus study](references/recipes/focus.mjs) to see one selected branch expand. For dimension changes try [packing occupied cells](references/recipes/unpack.mjs). Both are standalone author sources. [Direction notes](references/direction.md#keep-a-subject-visible-while-revealing-its-mechanism) explain the timing choices and a kernel merge. Reuse the choreography with the user's own data.

Before adding a beat, ask whether the whole scene needs to stop. If one motion should continue while another pauses, use independent tracks. Read [timing.md](references/timing.md) for cue offsets, stagger, overlapping channels and holds. Use the [mesh example](examples/morph.mjs) to see how an opening can stay visible while the camera moves. Keep the inspector hidden for the actual presentation.

Use `bridge` to reuse drawings from the outgoing and incoming steps. Use `group` to select a diagram and `fixed:true` for furniture. Carry a measurement, contour, sample or term through each intermediate pose. When a diagram changes dimension, use `project3d` and `pin` for exact registration. Use `draw` and `follow` for a trace, and `morph:true` for known vertex pairs. For different tessellations, check the [geometry rules](references/science.md#meshes-with-different-connectivity) and try `morph:'auto'` on aligned closed meshes. Verify the chosen method and the intermediate silhouettes. A change in topology can illustrate a transition without establishing physical or semantic correspondence. Match the units and meaning, then match IDs. For independent scenes, let the first drawing fade into the next with `duration:1200, transition:'dissolve', transitionReason:'Switch from the cylinder to an independent surface patch.'`. Use `duration:0` with a `cutReason` only when an instantaneous jump is the intended effect. A first step in a new chapter normally animates from the prior click.

## Equations and spatial scenes

Use [`alignTerms`](references/terms.md#line-up-a-derivation) to keep rows aligned on a relation. Give repeated symbols distinct names. Use `swing` for a temporary turn during a transfer. Lay out the destination once with `hiddenTerms`, map each arriving term back to its source with `termFrom` and schedule it on the [terms channel](references/terms.md). In [adding fractions](examples/fractions.mjs), the numerators travel at different times while the bar stays still.

When the subject moves faster than the shot, use [camera tracking](references/tracking.md) to keep its origin, a local point or a point on a deforming triangle in view. Watch the [two cameras](examples/tracking.mjs) at half time.

Read [science.md](references/science.md) for TeX, WebGL or both. Use `inlineMath:true` with single-line `$...$` for symbols within prose. Use `math` for real notation, especially fractions, matrices and aligned derivations. Give successive versions of an equivalent expression one `math` ID. The player matches groups and symbols inside it. For duplicate terms, a split, a merge or a diagram attached to one factor, read [named terms](references/terms.md). For several numeric substitutions keep the definition fixed, highlight the source data and reveal the calculations on separate IDs. Keep the color of each tracked term stable. For rearranged powers try `morph:'groups'`. Typeset register indices, powers and sums in TeX, including the small ones. Reserve outline interpolation for substitutions that stay recognizable in motion. For unrelated equations use `morph:false`. Check the [softmax example](examples/shift.mjs) for a derivation with a synchronized diagram. Verify the algebra and inspect repeated symbols in the moving frame.

Use `view3d` when depth or viewpoint explains a relationship. [Bind the camera target, marker and rod](references/bindings.md#follow-one-point-in-3d) to the same 3D point. Use `THREE` and `fromThree` for procedural models and grouped meshes. Pick the subject by ID, frame it, and choreograph the path to reveal one relationship. Use the [dolly zoom example](examples/dolly.mjs) for a camera with intermediate poses or a constant projected size. Keep the explanation understandable without dragging. The [gradient descent example](examples/descent.mjs) pairs a 3D path with its equation. Check the actual curve, dimensions and camera bounds. State any illustrative scaling.

For many particles or arrows, use [packed batches](references/science.md#animate-point-clouds-and-vector-fields) with consistent row order. For a colored patch moving across a deformation, start with the [UV sheet](references/recipes/texture.mjs).

When sound or a simulation supplies evidence, [follow the player events](references/events.md). Unlock sound on a user gesture, stop the previous effect when leaving or pausing, and keep visual cues working on mute. Seeking and scrubbing should preview state silently.

## Build and critique

Use Node.js 20 or later. Set `SKILL` to the absolute path of the directory containing this `SKILL.md`. A project installation via skills.sh normally uses `.agents/skills/htmaniml`. Resolve the actual location for global installs and agent-specific links. Run the following commands from the output directory. Source modules execute JavaScript, so inspect unfamiliar code first.

```sh
node "$SKILL/scripts/deck.mjs" check talk.mjs --strict
node "$SKILL/scripts/deck.mjs" build talk.mjs talk.html --strict
node "$SKILL/scripts/deck.mjs" review talk.html review --midpoints --strict
```

Build needs only Node. The bundled MathJax compiler and Three.js core run locally. Keep vendor code out of the author source. For a new review environment run `node "$SKILL/scripts/deck.mjs" doctor` and follow the [browser setup](references/quickstart.md#check-the-rendered-frames) if needed. If review remains unavailable, inspect the HTML in an available browser and say which checks you performed.

For an important claim, attach a [step expectation](references/review.md#author-expectations) such as `expect:[{target:'mean',at:.27,equals:3.54,tolerance:.005},{target:'@caption',after:'result'}]`. Compute expected values independently. Run the review command to check the rendered values and order. A strict pass without assertions leaves the actual claims untested.

Read [review.md](references/review.md) for the sampling limits, phone and theme options, and adding expectations to an existing HTML. Open `report.json`, `bridges-*.png` and any `attention-*.png`. Check the start, middle and end of each scene change, the shortest track and the frame before a claim. Scrub the hardest cases at full size with T. Follow one mark forward and back, including any moving label or arrow. Watch at normal speed and quarter speed. Fix persistent overlaps, tiny text, misleading scales and unplanned jumps at their source. A shared ID alone cannot prove continuity.

Check each language and, when supported, the hardest frames in both themes. Use separate review folders for each combination. For moving labels, try `review --scan-labels` on the busiest click. Inspect a phone viewport. Test next, previous, seek and direct entry. For 3D verify orbit, reset and an actual WebKit screenshot where available. Rebuild and review after fixes. Return the files with the central visual idea and relevant limitations. Keep publishing separate unless requested.

## When the user wants video

Read [video.md](references/video.md). Render the requested talk or range with `node "$SKILL/scripts/deck.mjs" render talk.html talk.mp4`. For a local voice recording, align step cues and captions to each language in a [narration file](references/video.md#sync-a-local-recording). Pass `--narration cues.json --lang en`. Check the first word, an arrival and the end of each clip. For repeated exports use a [local frame cache](references/render-cache.md) with `--cache .htmaniml-frames`.

Check the encoded frames at formula moves and scene changes before sharing. Keep the interactive HTML and source. For a silent live capture of an orbit or the presenter’s own pacing, use **T → Record** and **V** to save.
