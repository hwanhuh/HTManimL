# Make and check your first animation

[Open the source](recipes/first.mjs). One file draws a circle, typesets the area formula, animates a click and checks what the viewer sees. It has no imports or extra assets. Edit a copy in your own project.

## Build offline

Use Node.js 20 or later. From the repository root, set `SKILL="$PWD/skills/htmaniml"`. For a project install, use `SKILL="$PWD/.agents/skills/htmaniml"` or the absolute path of the folder containing `SKILL.md`. Run trusted sources only.

```sh
cp "$SKILL/references/recipes/first.mjs" first.mjs
node "$SKILL/scripts/deck.mjs" build first.mjs first.html --strict
```

Open `first.html`. Press **→** to double the radius, **R** to replay, **T** to scrub and **D** to switch themes. Share just the HTML. Keep the source for editing.

## Time one click

The second step owns the 2,000 ms transition. Its track doubles `r` in 1,600 ms. The disk, line and two numbers read the same input. At 800 ms the radius is 1.5 times its original value and the area ratio is 2.25. Open `first.html#scene=1&step=2&at=.4` to inspect that frame.

Choose one caption schedule per click.

| What should happen | What to write |
| --- | --- |
| Wait for the final result | Put `caption` and `captionAt:.8` on the arriving step. Leave captions off its intermediate beats. |
| Change the wording partway through | Put `caption` on the relevant beat and on the final step. Omit `captionAt`. |
| Set a custom fade or hold | Use an `@caption` timeline track. Omit `captionAt`. |

`captionAt` is a fraction of the entire click, including beats. It must be at least 0 and less than 1. In this example the conclusion starts to appear after 1,600 ms. Even `caption:''` on a beat counts as a caption.

To try a beat, replace the `timeline` line in the example with these two lines. The beat lands at 800 ms. The track then runs for another 800 ms, leaving 400 ms for the conclusion. The same checks still pass.

```js
beats:[{at:.4, params:{r:1.5}, nodes, ease:'linear'}],
timeline:{tracks:[{target:'@param.r', to:800, ease:'linear'}]},
```

## Predict, zoom and compare

[Open the QEM source](recipes/qem.mjs). This short study uses one mesh, two clicks and three resting views. It compares the two edges at their midpoints, with unit face normals and no boundary penalties. A different placement rule can change the ordering.

```sh
cp "$SKILL/references/recipes/qem.mjs" qem.mjs
node "$SKILL/scripts/deck.mjs" build qem.mjs qem.html --strict
```

1. Leave the first frame up while the audience picks an edge. A is half as long as B. Which collapse will cost less?
2. Press **→** once. Follow A into the mesh. The plane and candidate come first, then the perpendicular, its square and the sum. Pause with the diagram and its calculation together.
3. Press **→** again. The camera returns to the same edges. B costs **0.06** compared with **0.54** for A. Scrub back to find the six nonzero contributions.

To reuse the pattern, swap in your own familiar view, one selected detail and a comparison the audience can make after zooming back out.

## Check the rendered frames

The build checks structure. Automated review also opens the result and measures the drawing. Run the following in your working project. The first command tests a real screenshot and installs nothing.

```sh
node "$SKILL/scripts/deck.mjs" doctor
```

If Playwright is missing, run `npm install -D playwright` in that project. From a fresh repository checkout, `npm ci` installs the pinned version instead. If its matching Chromium is missing, run `npx playwright install chromium` in the same directory. Repeat `doctor` after setup.

A Playwright installation with full Chromium but no headless shell also works. To use a compatible local Chrome or Chromium, set `export HTMANIML_CHROMIUM="/absolute/path/to/chromium"` and repeat `doctor`. The setting applies to `review` and `render` too. It does not install a browser or replace Playwright.

```sh
node "$SKILL/scripts/deck.mjs" review first.html review/light --theme light --midpoints --strict
node "$SKILL/scripts/deck.mjs" review first.html review/dark --theme dark --midpoints --strict
node "$SKILL/scripts/deck.mjs" review first.html review/phone --viewport 390x844 --midpoints --strict
```

Expect three passing checks per run. Inspect `sheet-1.png` for layout and `report.json` for measured values. Try changing the midpoint expectation to 3, rebuilding and reviewing. The failed check should point to the frame at 40%.

For the mesh study, run `node "$SKILL/scripts/deck.mjs" review qem.html review/qem --midpoints --strict`. Use `--only 1.2` to inspect the close-up.

Use `numberText` with `precision` for live numbers. For a static vector label, format each component before joining, for example `values.map(x => Number(x.toFixed(3)))`. This keeps `[3, 1]` legible without rounding the geometry.
