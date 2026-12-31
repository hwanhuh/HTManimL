# Turning a concept into motion

Pick a picture the audience can use to reason about a new case. For example, keep three operations in view and trace each intermediate value out to global memory and back. Fuse the kernels. Before showing the total, can the viewer point to the two round trips that disappeared? If a fourth operation joined the chain, could they predict the extra saving under the same assumptions?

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
