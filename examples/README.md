# Talks you can open offline

[Open the live gallery](https://hwanhuh.github.io/HTManimL/#examples) to try the talks in your browser.

To save a talk offline, pick a title, click **Download raw file** on GitHub and open the saved HTML in your browser. Each file contains the slides, animations and both languages. With a local checkout, open `index.html` in the repository root to browse the full gallery.

Use **← / →** to step, **R** to replay, **T** to scrub, **L** to switch between English and Korean, and **D** to change the theme. Drag a 3D view to orbit it.

| Presentation | What to follow | Edit |
| --- | --- | --- |
| [A vector field on water](wave-field.html) | Orbit 50,000 points and watch 2,000 arrows follow the slope of a moving wave. | [Source](../skills/htmaniml/examples/wave-field.mjs) |
| [Drawing with Fourier series](fourier-drawing.html) | Trace a hummingbird with rotating vectors. Can a better fit make the tail worse? | [Source](fourier-drawing.mjs) |
| [Why 42°? The primary rainbow](rainbow.html) | Follow sunlight through a drop and see why so many rays leave at nearly the same angle. | [Source](rainbow.mjs) |
| [From three kernels to one](fusion-story.html) | Trace the memory traffic, then follow Q and K through normalization and RoPE. | [Source](fusion-story.mjs) |
| [BF16 packing and Triton decode](bf16-triton.html) | Follow two escape bytes through a lossless codec, decode three blocks in parallel and reuse a single layer buffer. | [Source](bf16-triton.mjs) |
| [Gaussian splatting](gaussian-splatting.html) | Follow a 3D Gaussian into the tiles it overlaps and see how depth order determines one pixel’s color. | [Source](gaussian-splatting.mjs) |
| [Mesh transitions](morph.html) | Follow an opening as a sphere turns into a torus. | [Source](../skills/htmaniml/examples/morph.mjs) |
| [Quad remeshing](quad-remesh.html) | Transport a cross, resolve conflicting gradients with a Poisson solve, choose integer transitions and trace a quad through a seam. | [Source](quad-remesh.mjs) |
| [Flow matching](flow-matching.html) | A training pair connects 2 to 1. Why does the sampled trajectory from 2 end at 3? | [Source](flow-matching.mjs) |
| [Generalized Winding Number](gwn.html) | Follow one point through the missing face of a cube. See why an inside test alone cannot give the distance to a repaired surface. | [Source](gwn.mjs) |
| [FlashAttention](flash-attention.html) | Follow two intermediate matrices to HBM, lift one tile, and move the correction factor outside the online softmax sum. | [Source](flash-attention.mjs) |
| [Dolly zoom](dolly.html) | Compare the projected heights of a ring and a doorway while the camera moves back. | [Source](../skills/htmaniml/examples/dolly.mjs) |
| [Adding fractions](fractions.html) | Watch two numerators move into the same fraction while the common denominator stays in place. | [Source](../skills/htmaniml/examples/fractions.mjs) |
| [Tracking a moving subject](tracking.html) | Compare two camera moves when the ball stops halfway through the shot. | [Source](../skills/htmaniml/examples/tracking.mjs) |
| [A moving tangent](tangency.html) | Grow a semicircle, then hold its radius fixed to see why the tangent makes a right angle with the radius. | [Source](../skills/htmaniml/examples/tangency.mjs) |
| [Softmax shift](shift.html) | Watch the exponent digits change and cancel a shared factor while the probability stays fixed. | [Source](../skills/htmaniml/examples/shift.mjs) |
| [Gradient descent](descent.html) | Orbit a 3D quadratic surface and compare two trajectories with the same starting point. | [Source](../skills/htmaniml/examples/descent.mjs) |
| [Same resolution, different work](spatial.html) | Follow one orange voxel through a cross-section, sequence and score matrix. | [Source](spatial.mjs) |
| [One kernel. Two reads.](kernel-fusion.html) | Follow lane 9 through the reduction. Count the bytes read and written at each step. | [Source](../skills/htmaniml/examples/kernel-fusion.mjs) |
| [The wagon-wheel effect](wheel.html) | Predict the next spoke at 24 fps. Overlay the two candidate motions and double the frame rate. | [Source](wheel.mjs) |
| [Conic sections](conics.html) | Follow the altitude and asymptote to solve a perimeter problem. | [Source](conics.mjs) |
| [Towers of Hanoi](hanoi.html) | Follow the three legal moves and see why a two-disk tower needs each of them. | [Source](../skills/htmaniml/examples/hanoi.mjs) |

The [original conference talk](../showcase/faster-inference-fewer-bytes.html) uses its own player. See the [guide](../GUIDE.md#examples) for references and the assumptions behind each example.
