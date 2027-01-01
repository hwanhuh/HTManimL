# Verify the rendered evidence

Start with the claim a viewer can test. Decide which observation would contradict it. Compare that observation with an independently derived number or a known small case. A calculation in author code can pass while the wrong value reaches the screen.

## Review the handoff

Start at the last presenter stop before the change. Play through the first action after it at normal speed with the captions covered. Name the last highlighted mark, the path the eye took and what became readable at the destination. A linked ID can still disappear visually if the camera, contrast or paint order changes.

Then seek to the release, midpoint and landing in both directions. For a split, find the frame where the copy and source coincide. For a routed item, check address, order and destination. For a change of units, find a frame where the old numbers are gone and the new frame is legible before its values arrive. Use `--only` and `--compare` to compare the same click before and after an edit. If you add or remove clicks, align the story beats manually.

## Scanning moving labels

If two labels might meet between the usual samples, run `node "$SKILL/scripts/deck.mjs" review talk.html review/labels --only 2.1 --midpoints --scan-labels --strict`. The scan samples visible text, inline math and equation boxes about every 40 ms, up to 240 intervals per click. It also checks whether a later SVG line covers the center of a character, such as a clock hand obscuring a numeral. It saves a representative frame for each overlap observed for at least 140 ms. See `labelSpans` in `report.json` for the pair and the sampled start, end and capture fractions.

With this option a shorter crossing on a moving frame appears in `notes` if captured. The start, authored beats and final resting frame still count as reading stops. This is a sampled layout check. Inspect the screenshots for intended overlays, low contrast and near misses, especially on long transitions.

## Quick run

Use `node "$SKILL/scripts/deck.mjs" doctor` to test an actual browser capture. The [quick start](quickstart.md#check-the-rendered-frames) includes setup instructions and a three-check example.

Use Node 20+ and a trusted author source. Set `SKILL` to the absolute path of the extracted skill. Build is offline. Review looks for Playwright and its Chromium browser in the working project or via `NODE_PATH`. If the project with Playwright is elsewhere, set `NODE_PATH=/absolute/path/to/project/node_modules` for the review command. Keep the output and captures in your working directory.

```sh
node "$SKILL/scripts/deck.mjs" build "$SKILL/references/recipes/bf16.mjs" bf16.html --strict
node "$SKILL/scripts/deck.mjs" review bf16.html review/en-light --lang en --theme light --midpoints --strict
node "$SKILL/scripts/deck.mjs" review bf16.html review/ko-dark-phone --lang ko --theme dark --viewport 390x844 --midpoints --strict
```

Use a different folder for each combination. A successful rerun replaces its previous captures there. The default viewport is 1280×820 CSS pixels. The PNG contains just the presentation stage. Inspect the full player separately for a small screen. A fixed-palette talk cannot switch to a different theme. Request only languages the deck provides.

## Check a worked example

Compare [both calculations at once](recipes/bf16-together.mjs) with [one at a time](recipes/bf16.mjs). Build each with the command above. Pause the last transition at 32%. Which equation uses 6/8? At the final frame the answers, layout and colors are identical. The intermediate frames show what the timing contributes.

In the [BF16 study](recipes/bf16.mjs), eight synthetic positive normal values yield six copies of exponent 126 and two of 127. The stored fractions are all different. The first pair is (126, 0) and the last is (127, 112). The author code reconstructs every input, counts the fields independently and checks the entropy. Compare the exponent terms with −0.75 log₂ 0.75 − 0.25 log₂ 0.25 ≈ 0.8113. Eight equally likely fractions have entropy 3. These are empirical marginal entropies in bits per symbol. A real codec has its own representation, joint statistics and overhead.

Follow three moments in the exported file.

1. In scene 2, click 1, the cells change height before moving horizontally. At 40% each label should still be centered on its cell and clear of its neighbors. If two values hide one another, change the path or order first.
2. In scene 3, click 2, the definition stays visible through both substitutions. Pause at the first cue. The exponent frequencies change color before the exponent result appears. At the second cue the fraction frequencies have caught up. The two calculations have their own IDs so the same definition can support both.
3. At the end, verify both numbers, the earlier of the two results and the last caption. Temporarily changing the displayed 0.81 to 8.10 in a *copy* should fail strict review even when the original computation still passes.

## Review one change

Keep the previous HTML before rebuilding. Compare the same numbered click in both files at the same fractions of its duration.

```sh
node "$SKILL/scripts/deck.mjs" review talk.html review/changed --only 3.1 --compare previous.html --midpoints --strict
```

`--only 3` selects a whole scene. `--only 3.1` includes the way into its first click, even across a scene boundary. In `compare-*.png`, the left frame is the previous version and the right is the current one. The previous file must support the selected clicks, language and theme. The checks and warnings apply to the current selection. Run a full review before handoff, especially after reordering clicks.

## Author expectations

Attach `expect` to a step. Use one check per observable fact. The compiler validates the declarations. The review command evaluates them against the live DOM after browser layout and reports the result under `checks`. Use `--strict` to fail on a violation. The following rules refer to the final click of the study.

```js
expect: [
  {target:'definition', at:.5, contains:'\\sum_v'},
  {target:'evalF', at:.32, visible:false},
  {target:'evalE', contains:'\\approx0.81'},
  {target:'evalF', contains:'=3', after:'evalE'},
  {target:'@caption', after:'evalF'}
]
```

| Field | What it checks |
| --- | --- |
| `target` | One exact node ID in the arriving step or its beats. Generated text such as `@caption` is eligible. Use the actual ID shown on the timeline. |
| `at` | One fraction or a nonempty array of fractions of the entire incoming click, including all beats. Defaults to 1. An initial frame or cut only allows 1. Each sample is captured even without `--midpoints`. |
| `visible` | Defaults to true. At least half opacity, a nonempty box and intersection with the stage and any camera viewport. Use false as a separate assertion to hold back a new node. A reused ID may still contain the old wording. |
| `equals` | Exact text or TeX, or a number for one printed numeric value. A number permits surrounding units with no additional digits. Use `tolerance` for a nonnegative absolute numeric error. For example, `{target:'mean',at:.27,equals:3.54,tolerance:.005}`. |
| `contains` | A literal substring of text or TeX. Both string checks also accept complete translation maps. For unambiguous numeric results include the neighboring operator or check the whole expression. |
| `minHeight` | Positive CSS pixels at the requested viewport, after scaling. This is a rendered box height. Inspect small indices, glyphs and fractions separately. Choose a threshold appropriate to the viewport. |
| `after` | ID whose final content must first become visible in an earlier sample than the target's final content. Give entering results distinct IDs. Order probes run every 2% plus captured samples and named cues. For a very short action, add explicit `at` samples. |
| `afterDraw` | A visible `polyline` or `link` must reach `draw:1` at an earlier sample than the result. For example, `{target:'total',afterDraw:'transfer'}`. Use a separate endpoint check if the destination also matters. Choose one of `after` and `afterDraw` per rule. |

For formulas, value checks use the settled TeX accessibility label and require drawn SVG elements. A moving formula cannot satisfy a value assertion until its transition settles. Ordinary text uses the rendered characters. Inline formula outlines do not add their TeX to text content. Use a separate `math` node when you need a check on the expression. For shapes with no text, `after` observes first visibility only. It cannot identify completion of a path, a color change, a correct equation or occlusion. Check geometry separately and inspect the pixels for color or occlusion.

## Measure moving geometry

Use a coordinate when you know where a mark should be. Use a distance when the important fact is that two moving parts stay together. The [parabola](recipes/parabola.mjs) moves at constant speed in x from 0 to 2. Its chart puts the origin at [310,680], with 300 stage units per x and 90 per y. At half time the point must be at [610,590] and the printed height must be 1.00. Check both independently.

```js
const at = [.17,.5,.83]
const expect = [
  {target:'point', at, equals:t=>[310+600*t, 680-360*t*t], tolerance:.5},
  {target:'height', at, equals:t=>4*t*t, tolerance:.005}
]
```

The compiler calls `equals(t)` once per listed fraction and stores the answers as JSON. Derive them independently of the drawing code. A sidecar takes literal answers only. Use a separate rule for each different answer. A distance can share one literal across times.

| Observation | Rule |
| --- | --- |
| A marker stays on a drawn path tip | `{target:'trace',anchor:'end',at:[.2,.57,.87],distanceTo:'pen',equals:0}` |
| A connector starts at the bottom of a named term | `{target:'edge',anchor:'start',at:.4,distanceTo:{target:'eq',term:'q',anchor:'bottom'},equals:0}` |
| A 3D object's origin projects to the stage center | `{target:'world',object:'ball',at:.6,equals:[800,450]}` |

- The camera viewport clips the boxes used for visibility, height, overlap and edge checks. A clipped-away mark is hidden. Geometry checks still use the original point or edge and fail if that anchor is outside the clip. A bounding box can intersect a viewport even when a curved path misses it. Inspect the pixels for those cases.
- Positions are measured after transforms in 1600 × 900 stage units. The origin is at top left, with y increasing downward. Position error is Euclidean distance. Distance error is the absolute difference from the requested gap. Both default to `tolerance:.5`. Printed numbers default to zero tolerance.
- `anchor` defaults to `'center'`. Use `'left'`, `'right'`, `'top'` or `'bottom'` for the midpoint of a side of the screen-aligned box. A `term` selects a unique visible named ink group within a formula, including during motion. A hidden, missing or ambiguous group fails the check.
- `'start'` and `'end'` read the actual SVG geometry of a line, polyline, path or link, including a partial trace. They exclude arrowheads and stroke thickness. Account for link ports and gaps.
- `object` uses the live camera and the measured viewport to project the object's origin. This checks framing. Inspect the rendered pixels for occlusion, clipping of the silhouette or an off-center mesh. Keep tested objects addressable by embedding the rule before building a large instanced scene.

To test the test, move only the marker down two stage units in a copy of the source. Strict review should flag the marker while the correct numeric reading still passes. Open the failed check's `url` to pause at that fraction, for example `#scene=1&step=2&at=0.5`. Rebuild at the same path and reopen the link to verify the repair. Press **T** in a deck with bindings and choose a mark to inspect its live values and relevant timing tracks. The list follows links, pins and path followers back to bound marks. Values describe the current arriving expression. A changing binding may also blend with its previous expression.

## Check an existing HTML

Add checks without recompiling by passing `--expect checks.json`. The JSON array uses one-based scene and step numbers like the player URL. Sidecar checks add to those embedded in the deck. Rebuild older exports for `object` projection and fractional replay links. They are convenient for viewport-specific thresholds. This example targets the study on a desktop.

```json
[
  {"scene":3,"step":2,"target":"evalE","contains":"0.81","minHeight":20},
  {"scene":3,"step":2,"target":"@caption","after":"evalF"}
]
```

```sh
node "$SKILL/scripts/deck.mjs" review bf16.html review/desktop --expect checks.json --viewport 1280x820 --midpoints --strict
```

## Read the evidence

- `report.json` records the language, theme, viewport, whether midpoints were enabled, `checks`, `risks`, runtime errors, boundaries and frame flags. An empty `checks` array means no claims were tested. Each check includes a replay `url` and click time `ms`. A failed order check points to the early appearance when available. Numeric and geometry checks include `measurement` with the actual value, expected value, units, tolerance and error. The top-level `measurements` list gives the sample count, maximum observed error and replay link for each measured relation in each click. Missing measurements fail and are excluded from maxima.
- `sheet-*.png` contains the numbered captures. `bridges-*.png` pairs each scene's actual departure with the middle and end of the arrival. `attention-*.png` appears for failed assertions or review risks, showing the nearest captured frames on each side where available. It includes within-scene clicks.
- With `--midpoints`, review captures quartiles of each segment, cues, interior keys and changing track midpoints. It samples up to 32 distinct track midpoints per click. It also samples the center of a long gap in explicitly scheduled motion. A gap of at least 850 ms and 15% of the click warrants a look. Unscheduled motion can still be taking place. Beats with no explicit timeline do not count as gaps.
- A moving formula with at least 12 pieces and fewer than 32% still visible merits a look. An intentional substitution or unchanged definition elsewhere may already provide enough context. Timing gaps and disappearing formula pieces are advisory. Inspect these before choosing to change the animation.
- Strict checks cover structural continuity, unexplained cuts, missing or clipped content, blank 3D views, several kinds of overlap, sampled position jumps and unmet assertions. Brief word or term crossings absent in both neighboring probes go into the frame’s `notes`. Reading stops stay strict. No finite sample set establishes the correctness of every transition. Verify the most important invariant independently at the shortest action, forward and back.
