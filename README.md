<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/hero.png">
  <img src="docs/hero.gif" width="100%" alt="HTManimL — Technical Ideas in Motion. A jellyfish made of 90,476 splats gathers into a torus. Its surface unrolls into the equation for its area.">
</picture>

<p align="center">
  <strong>Agent-native HTML animation for technical explanations.</strong><br>
  Built by <a href="https://hwan-h-heo.github.io/">Hwan Heo</a> &nbsp; · &nbsp;
  <a href="https://hwanhuh.github.io/HTManimL/"><strong>Open the live demo</strong></a> &nbsp; · &nbsp;
  <a href="examples/">Examples</a> &nbsp; · &nbsp;
  <a href="skills/htmaniml/SKILL.md">Agent skill</a> &nbsp; · &nbsp;
  <a href="GUIDE.md">Authoring guide</a>
</p>

Give your agent a concept. It plans the scenes, animates the math and diagrams, and checks the result in a browser. Present it live, embed it in an article or render it to MP4.

## Give your agent one line

```text
Install the htmaniml skill from https://github.com/hwanhuh/HTManimL and use it to explain the dolly zoom.
```

Or install it in your project with the [skills.sh CLI](https://skills.sh/docs/cli).

```sh
npx skills add hwanhuh/HTManimL
```

Start a new agent session and call the skill by name.

> `$htmaniml` Keep the ring the same size as the camera moves back. Let me pause halfway through and see what happened to the doorway behind it.

You get an editable **`.mjs` source** and **one self-contained `.html` file**. Open it in a browser, step through it at your own pace and send the same file to your audience. It works offline.

HTManimL pairs a [Manim](https://github.com/3b1b/manim)-inspired animation engine with an [agent skill](skills/htmaniml/). You can also [install it manually](skills/htmaniml/README.md#install-the-skill).

Choose **Prompt** under an example in the [gallery](https://hwanhuh.github.io/HTManimL/#examples) to try it with your agent. Start with [a hummingbird drawn with Fourier series](https://hwanhuh.github.io/HTManimL/#prompt-fourier-drawing) or [the angle of a rainbow](https://hwanhuh.github.io/HTManimL/#prompt-rainbow). Choose **View code** for the exact implementation.

## From a single equation to 50,000 points

[Turn a wave made of 50,000 points](https://hwanhuh.github.io/HTManimL/wave-field.html?replay=1#scene=1&step=2) and watch 2,000 arrows tilt with the surface. On the next click the panel slides across the screen. The player reuses the rendered image until the camera or the geometry changes.

For a smaller example, [follow two copies of *x* into a single term](https://hwanhuh.github.io/HTManimL/recipes/derivation.html?replay=1#scene=1&step=2). The [authoring studies](GUIDE.md#keep-a-diagram-accurate-between-clicks) pair each animation with the source you can give your agent.

## One source, three formats

Click a prompt in the [live gallery](https://hwanhuh.github.io/HTManimL/#examples) to copy it for your agent. Each row follows one editable talk into an article and a video. Use **↓ HTML** in the [gallery](https://hwanhuh.github.io/HTManimL/#examples) to save a talk for offline use.

| Ask your agent | Slides | Interactive article | Video |
| --- | --- | --- | --- |
| [`$htmaniml` Show me why a rainbow is a circle.](examples/rainbow.mjs) | [Trace a ray](https://hwanhuh.github.io/HTManimL/rainbow.html) | [Rotate the line of sight](https://hwanhuh.github.io/HTManimL/docs/rainbow.html) | [MP4 ↗](https://hwanhuh.github.io/HTManimL/docs/rainbow.mp4) |
| [`$htmaniml` Show how kernel fusion cuts memory traffic.](examples/fusion-story.mjs) | [Follow the data](https://hwanhuh.github.io/HTManimL/fusion-story.html#scene=2&step=4) | [Fuse three kernels](https://hwanhuh.github.io/HTManimL/docs/fusion.html) | [MP4 ↗](https://hwanhuh.github.io/HTManimL/docs/fusion.mp4) |
| [`$htmaniml` Let me hear how jazz borrows a chord from C minor.](examples/jazz-modes.mjs) | [Follow the top note](https://hwanhuh.github.io/HTManimL/jazz-modes.html#scene=6&step=3) | [Listen with and without the chords](https://hwanhuh.github.io/HTManimL/docs/jazz.html) | [MP4 ↗](https://hwanhuh.github.io/HTManimL/docs/jazz.mp4) |

## Share the motion

> `$htmaniml` Export the last scene of the rainbow talk as a 60 fps MP4. Keep the interactive HTML too.

With Playwright Chromium and FFmpeg installed, render the same sequence as the article.

```sh
npm run render -- examples/rainbow.mjs rainbow.mp4 --from 5.1 --to 5.4 --hold 650 --theme dark --lang en --fps 60 --size 1080p --crf 16
```

Want to show how you rotate a model or pause on an equation? Press **T → Record**, choose the presentation tab, then press **V** to save. [Set up video export, trim a clip or render in 4K](skills/htmaniml/references/video.md).

## What moves, and why?

| [Quad remeshing](https://hwanhuh.github.io/HTManimL/quad-remesh.html) | [FlashAttention](https://hwanhuh.github.io/HTManimL/flash-attention.html) | [Flow matching](https://hwanhuh.github.io/HTManimL/flow-matching.html) |
| :--- | :--- | :--- |
| <picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/quad-remesh-dark.png"><img src="docs/readme/quad-remesh-light.png" width="320" alt="A patch of quad faces on the Armadillo's arm"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/flash-attention-dark.png"><img src="docs/readme/flash-attention-light.png" width="320" alt="A highlighted tile shared by two attention matrices"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/flow-matching-dark.png"><img src="docs/readme/flow-matching-light.png" width="320" alt="A single path highlighted in a moving probability distribution"></picture> |
| Follow a direction across a seam and see where rounding breaks the loop. | Lift a tile out of the score matrix. Watch the correction factor move outside the sum. | A training pair goes from 2 to 1. Why does the learned path from 2 end at 3? |

How do [spinning arrows draw a hummingbird](https://hwanhuh.github.io/HTManimL/fourier-drawing.html)? Why does [light leaving a raindrop bunch up near 42°](https://hwanhuh.github.io/HTManimL/rainbow.html)?

What changes when the chord moves but the top note stays put? In [Modal interchange in jazz](https://hwanhuh.github.io/HTManimL/jazz-modes.html#scene=6&step=3), try **Top voice only** in scene 6, step 3. Listen for A♭, A♭, G. Then switch to **All voices** and listen again.

[Browse the source files](examples/) or [build the gallery locally](GUIDE.md#refresh-the-examples). You can also open a slide directly from [the published files](https://github.com/hwanhuh/HTManimL/tree/gh-pages) using **Download raw file**.

**← / →** step through a talk &nbsp; · &nbsp; **R** replay &nbsp; · &nbsp; **T** scrub the timeline &nbsp; · &nbsp; **L** language &nbsp; · &nbsp; **D** theme

### Where it started

[3Blue1Brown](https://www.3blue1brown.com/about/) was my biggest inspiration when I made [*Faster Inference, Fewer Bytes*](https://hwanhuh.github.io/HTManimL/showcase/faster-inference-fewer-bytes.html). I wanted the audience to see why a GPU program could run faster while doing exactly the same arithmetic.

[Watch the three kernels fuse](https://hwanhuh.github.io/HTManimL/fusion-story.html). Each intermediate result used to go out to global memory and come right back. Now both stay inside the kernel. You can count the two missing round trips in the picture before you read the equation.

The second half asks how to store fewer bits while recovering every weight exactly. In [BF16 packing and Triton decode](https://hwanhuh.github.io/HTManimL/bf16-triton.html), follow two uncommon bytes into a separate stream. How does a GPU block find its own bytes without waiting for the blocks before it?

That talk won **first prize at the 2026 NC AI Dev Conference**. I built HTManimL to bring that way of explaining things to other talks. [Edit the fusion example](examples/fusion-story.mjs) or [the compression example](examples/bf16-triton.mjs).

## Build a talk yourself

The [quick start](skills/htmaniml/references/quickstart.md) takes you from a [single editable file](skills/htmaniml/references/recipes/first.mjs) to a checked animation. Double the radius of a circle and watch two measurements change together. Then [predict which edge collapses](skills/htmaniml/references/quickstart.md#predict-zoom-and-compare) and follow its midpoint from the full mesh to a single error term and back.

With Node.js 20 or newer, the bundled compiler can build a talk directly from this checkout.

```sh
node skills/htmaniml/scripts/deck.mjs build skills/htmaniml/examples/dolly.mjs dolly.html
```

Open `dolly.html` and advance one step. Drag the scene to orbit, then double-click to restore the shot.

- [Animate LaTeX terms](skills/htmaniml/references/terms.md) and keep a wire attached when two identical symbols swap places.
- [Direct a 3D scene](skills/htmaniml/references/science.md) with Three.js geometry, a moving camera and live measurements.
- [Follow player events](skills/htmaniml/references/events.md) to keep a simulation or a sound cue in sync with each click.
- [Check a claim on screen](skills/htmaniml/references/review.md) in either language or theme. [See two browser captures](https://hwanhuh.github.io/HTManimL/#review) that show when a radius finishes drawing and when its angle appears.

[Contribute](CONTRIBUTING.md) · [Build and test the gallery](GUIDE.md#verify) · [Prepare GitHub Pages](docs/pages.md) · [Licenses and credits](GUIDE.md#license)

The engine, skill and original example code use the [MIT license](LICENSE). The conference talk, artwork, fonts and bundled libraries retain their own terms.
