# Turning a concept into motion

Pick a picture the audience can use to reason about a new case. For example, keep three operations in view and trace each intermediate value out to global memory and back. Fuse the kernels. Before showing the total, can the viewer point to the two round trips that disappeared? If a fourth operation joined the chain, could they predict the extra saving under the same assumptions?

Start with a view the audience can already read. A keyboard reveals octave and interval, a mesh shows adjacency, and a memory diagram shows where a value lives. Keep that view when changing examples. Add a graph or a formula where it lets the audience measure something new.

In the [edge-collapse study](recipes/qem.mjs), hold on two highlighted edges until the viewer has made a prediction. Follow one midpoint into its neighborhood. Establish the plane before drawing the perpendicular, square its length, then sum the contributions. Return to the same camera and show both costs beside the mesh. The click controls the thinking time. The beats inside it control the order of discovery.

Try the same pause with the answer covered. If the viewer would have to guess, make the missing relationship visible. A stable reference, a different viewpoint or a single well-chosen still may do the job. Compute and test the worked example. Avoid inventing performance claims.

| Conceptual difficulty | What stays fixed | What visibly changes |
|---|---|---|
| The object has two representations | Each item's ID, order where meaningful, one highlighted witness | A grid unfolds into a sequence. First establish spatial correspondence, then reveal a measured length. |
| Why the faster algorithm works | Input, goal, work scale and axes | Trace the expensive path first, move only the elements that change, then recompute the amount of work. |
| Where a result came from | A selected input or output | Isolate the dependency subgraph, move the actual source marks into a detail view, reveal the operation and return the result. |
| A constraint is hidden | Capacity, axes, ruler and units | Fill available slots until the first limit binds. Let the empty slots remain visible before regrouping. |
| A rule has a failure case | The same rule and drawing scale | Move one parameter across the threshold. Show the first concrete failure and a separate repair. |
| An iterative procedure converges | Data points and coordinate frame | Mark the current decision and the next update. Recompute coordinates for each successive step. |

## A directing pass

- Draft the peak frame at projection scale. Place the tracked geometry first. Anchor annotation to the object or reserve a quiet reading column. Avoid a full paragraph over a moving diagram. Use the title to name the observation rather than repeating the axis labels.
- Before a dense change, reduce the previous frame to the one part worth carrying forward. Keep its ID. During the change, use a short stagger for items with real order. Keep concurrent operations concurrent. Afterward, bring in the consequence once the viewer can see its cause.
- A click should give the presenter a useful place to pause or ask for a prediction. Use a short motion for focus, a longer one for a representation change. Add a mid-state to explain crossing or occlusion rather than merely slowing a confusing path.
- Compare using the same baseline, identity colors and units. Derive all counts and scales from the data used to draw the figure. When a symbol changes meaning, give it a new ID. For introductory analogies, state what the analogy leaves out.
- At review, mute the captions mentally. Can a viewer point at the original element, the cause of the change and the final evidence? If the answer is unclear, change the choreography first. Check words next. Validate numerics independently of the animation.

## Give the highlight a job

Work backward from the next action. On the last outgoing click, choose something the audience already has a reason to inspect. On the next, let **that mark move first**. Dim competing detail while it travels. Let it stop before a second motion asks the eye to change direction. A persistent colored label at the edge of the slide rarely helps if the action is somewhere else.

For a difficult boundary, sketch three frames side by side. In the first, circle the last point of attention. In the middle, draw what the viewer will actually track. In the third, show what the mark enables them to read. Try these choices in order of meaning.

- **Same object.** A ray leaving a drop becomes the first generator of a cone. Keep its origin at the eye and its angle to the axis fixed. Sweep the remaining rays around that line. Turn the camera toward the eye before the projected rim takes over as a 2D circle. Now the horizon can hide the lower arc. The changing view explains why a circle looks like a bow.
- **One source, two jobs.** An address stays in its column while its contents travel. Hold the outline at the source and move the original value. Give the replacement symbol its own ID. For a copy, start it exactly over the source at a shared beat. Separate the two before revealing new text.
- **Only a visual resemblance.** A selected row, enclosure, bracket or edge can become a chart track, a new frame or a baseline. Carry its geometry. Retire its previous text and any numbers before introducing the next unit. If the common feature is just decoration, choose a quiet cut or dissolve.

### From a highlighted kernel to latency bars

The outline around a fused operation tells the viewer *which work changed*. Its width says nothing about speed. In the [runnable latency example](recipes/latency.mjs), follow the stroke through three actions.

1. Finish the explanation inside the enclosure. Clear the old labels while the border remains fully visible. Move that same rectangle to the footprint of the first empty track.
2. At rest, place a second outline directly on the first. Separate them vertically. Show the two run names and state that the chart measures the **whole workload** in seconds. Both tracks have the same length and left edge.
3. Fill from zero on the new scale. Show each time as the bar lands, then the difference. Never scale a duration from the earlier box width. A kernel-level time in milliseconds and an end-to-end measurement in seconds require separate labels and scales even when both charts look alike.

A practical implementation uses the outline ID across the boundary, a beat with two coincident outlines, another with two separate tracks, and dedicated IDs for the measured fills. `enterFrom` starts a rectangle at a point. Use an explicit intermediate rectangle when its full perimeter should survive. At the halfway frame, check that a viewer sees the comparison being set up without seeing an invented reading.

### From bytes to three streams

Try the [packing example](recipes/packing.mjs). The eight example high bytes include two exceptions, `41` and `40` in hexadecimal, at zero-based indices 2 and 5. The codebook reserves binary `111` for an exception. Use the same input array for the drawing, the ranks and the byte count.

1. Keep the low bytes still while assigning codes to the common high bytes. Highlight the two misses in place. The audience should be able to predict where the gaps will be.
2. Drop the two literals vertically into a new row. Leave the outlines at their original addresses and put `111` in each vacancy. Pause while the columns still explain which value came from where.
3. Compact the two literals to the left in encounter order. The first exception stays first even though `40` is numerically smaller. Keep the low-byte stream as the reference while the short stream moves.
4. Once the mapping reads clearly, change the horizontal scale from **one slot per input** to **one width per bit**. Eight three-bit codes occupy 24 bits. Two literal bytes occupy 16. The unchanged low bytes occupy 64. Let the three lengths settle before showing 104 bits, or 13 bytes of payload. This count excludes shared metadata.
5. For decoding, restore the column layout first. Return `41` and `40` to the marked columns, then rejoin the low bytes. Scrub backward over the split and check that the two originals never trade identities.

The same order works for sparse compaction, queue partitioning and routing a selected term into a derivation. Preserve only the relationships the operation really has. When an algorithm sorts values, show the permutation explicitly.

## Time the observation

Treat these as starting points. Watch at presentation speed and adjust for distance and density.

| Event | Starting duration | Check |
| --- | --- | --- |
| Highlight a lane | 400–750 ms | Only attention moves. |
| Reposition the row | 900–1400 ms | Order and units survive. |
| Fold two memory operations into a kernel | 1800–2500 ms | The baseline stays readable while the operations disappear. |
| Change coordinates, then route several values | 2600–4400 ms | One click can contain a landing, a hold and a second action. |

In [kernel fusion](../examples/kernel-fusion.mjs), the first 1400 ms of the register step land the cells. The next 1400 ms trace four values. During fusion scrub the count at ¼ speed and verify `bytes === 512 * moves`. The final comparison counts logical transfers. It says nothing about measured GPU speed.

For a fresh example, let five waits be 1, 2, 3, 4 and 5 minutes. Move the last value to 15 on an unchanged scale. Choose `ease:'linear'` on the step. At progress 0.27 its reading is 7.7 and the mean is 3.54. With the default smooth easing these readings would be 6.3 and 3.25. The median stays at 3. Use the same phase for the point, its `numberText` and the mean. Keep each customer’s identity fixed. If points cross in another example, compute where the median changes identity. A passing layout check cannot catch the wrong statistic.

## Keep a subject visible while revealing its mechanism

Run [the Q/K focus study](recipes/focus.mjs) when a small part of a diagram needs a full explanation. Follow the two input symbols on the second click. The other branch fades by 39%, while the two operands keep their identity and move into place by 52%. The RMS, division and rotation drawings start at 50%, 64% and 78%. The resulting score follows at 84%. These fractions come from this particular action. For another explanation, set the cues from when each dependency becomes legible.

For a merge, use [Kernel fusion](../examples/kernel-fusion.mjs), scene 4. Retain the three computations, introduce the shared enclosure while the intermediate round trips vanish, then update the byte count. In scene 5, pause at the `scale` cue. The reciprocal RMS is now visible. Applying it and reporting reuse come next. `captionAt` schedules only the footer. Give ordinary instructions, formula results and labels their own tracks.

For a change of dimension, use [the voxel study](recipes/unpack.mjs). The orange cell keeps its ID as the volume becomes a strip. The front view and distinct destination columns make each subsequent downward path legible. Verify that the final length matches the occupied cell count.
