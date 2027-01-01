# Authoring API

For one complete source file with 2D drawing, TeX, click timing and on-screen checks, start with the [circle example](recipes/first.mjs) and [quick start](quickstart.md).

Create a UTF-8 `talk.mjs`. Export a default function receiving the helpers. The CLI loads that function at build time and bundles only plain scene data with the local renderer and player. No paths or imports to the skill are needed in the source. Use this small syntax example as a starting point for an original composition.

```js
export default ({rect, text, circle, link}) => {
  const lane = (id, x, name) => [
    rect(id, x, 365, 350, 158, {rx: 12, stroke: '$line'}),
    text(id+'-name', x+175, 444, name, {size: 38, align: 'middle'})
  ];
  const state = delivered => [
    lane('left', 120, 'Sender'), lane('right', 1130, 'Receiver'),
    link('channel', 'left', 'right', {arrow:true, gap:30, stroke:'$line',draw:delivered?1:0}),
    circle('packet',0,0,21,{follow:'channel',fill:'$accent'}),
    text('label',0,0,'42',{follow:'channel',offset:[0,-55],align:'middle',font:'mono'})
  ];
  return {
    title:'Delivery', lang:'en', appearance:'auto',
    scenes:[{id:'route',eyebrow:'01  /  TRANSPORT',title:'Which data arrived?',
      steps:[{nodes:state(false)}, {duration:1450,nodes:state(true),captionAt:.76,timeline:{tracks:[{target:'channel',channel:'draw',to:1050}]},caption:'The same packet reached the receiver.'}]}]
  };
};
```

## Light and dark presentations

Set `appearance:'auto'` to give the base theme a light and a dark palette, an offline Manrope face for Latin text, and a D shortcut. The browser setting applies until a viewer chooses a theme. An explicit `?theme=light` or `?theme=dark` overrides the saved preference. Press D at any time, or use `motionDeck.setTheme('dark')`. Read `motionDeck.theme` to check the active mode. Theme changes keep the same stop and transition time.

For custom colors, supply an object instead of `'auto'`. The built-in theme roles still apply. Bind a theme token or an authored six-digit hex color to a role or to a pair of six-digit values in light, dark order.

```js
appearance: {
  '$accent': 'blue',
  '#df7541': ['#a84a20', '#ffa567']
}
```

The built-in paint tokens are `$bg`, `$ink`, `$muted`, `$surface`, `$line`, `$accent` and `$accent2`. For example, bind `'$accent': 'blue'` under `appearance`, then use `fill:'$accent'`. A token such as `$blue` requires its own `theme.blue` value. The available palette roles are `bg`, `ink`, `muted`, `surface`, `line`, `accent`, `accent2`, `blue`, `violet` and `rose`. Color identity is shared between diagram strokes and fills, compiled math and 3D material tints. Give two objects different source colors if they need different treatments. Unlisted custom colors, per-vertex colors and raster images keep their original colors. Verify both backgrounds. Use `typography:'custom'` if the deck already provides its own Latin fonts. Omit `appearance` to retain a fixed author palette.

## Scene contract

- Deck `{title,lang:'en',languages:['en'],theme:{...},scenes:[...]}`. Scene `{id,title,eyebrow?,subtitle?,caption?,bare?,steps:[...]}`. Step `{nodes:[...],beats?,duration?,ease?,title?,eyebrow?,subtitle?,caption?,bare?,expect?}`. Duration in ms defaults to 850. Ease is `smooth`, `linear`, `cubic`, `in` (rest to unit slope) or `out` (unit slope to rest). Duration/ease inherit from scene then deck. All transitions belong to the arriving step. A scene is a chapter stop in the index. A step is a click. The first state is immediately visible.
- Add [step expectations](review.md#author-expectations) for critical readings, visibility, size and order. For example, `expect:[{target:'answer',equals:42},{target:'@caption',after:'answer'}]` checks the displayed value and the first appearance of the conclusion.
- Use plain strings or translation objects `{en:'Read once',ko:'한 번 읽기'}` for titles, subtitles, eyebrows, captions and text values. Supply every listed language for localized strings. A plain string stays fixed. Keep all coordinates and IDs shared. Player controls include English and Korean. For other languages they fall back to English.
- SVG is 1600 × 900 with y increasing downwards. Automatic heading at x86, eyebrow y61, title y127, subtitle y187 and centered caption y837. Draw within x80–1520 and y225–780. Omit unused fields. Set `bare:true` for complete control, keeping a meaningful title for the index. A bare canvas works well for covers, comparisons and full-bleed views.
- Theme uses `bg,ink,muted,surface,line,accent,accent2`, optional extra colors, and system font stacks `font,mono`. Use hex `#rgb` or `#rrggbb` in theme, then use hex, `'none'` or `'$accent'` etc. on shapes. Default theme is dark. No external network requests. System glyphs vary, so allow extra space.

## Drawing

All helpers use a stable nonempty string ID first and an optional style object last. IDs starting with `@` are reserved. Never reuse an ID for a different shape type. Nested arrays in `nodes` are flattened. `null` and `false` are skipped. Later nodes paint above earlier ones. Style fields include `fill,stroke,strokeWidth,dash:'7 9',opacity` (0–1) and `angle` in degrees. Default angle pivot is the shape center for rectangles, circles and lines. For rotation around an explicit center set `pivot:[cx,cy]` on each participating shape throughout the move. A dot at (x,y−r) with `pivot:[x,y]` and `angle:360` makes a full orbit from 0°. Angles interpolate literally.

- `rect(id,x,y,w,h,{rx})` uses top left. `circle(id,x,y,r,opts)` uses center.
- `text(id,x,y,value,{size:28,weight:500,align:'start',font:'sans',tracking:0,lineHeight:34,maxWidth:420})`. The y coordinate is the vertical center of the whole block. `align` is `start`, `middle` or `end`. `font:'mono'` works well for indices and byte labels. Use `\n` for manual line breaks. `maxWidth` shrinks to fit. Check for excessive shrinkage. Use `math` for LaTeX. See [math and 3D](science.md) for the formula and WebGL APIs.
- `numberText('time',x,y,7.7,{precision:1,suffix:' min',align:'middle'})` uses ordinary text styling. Set `precision` to 0–10 decimal places. Localize `prefix` and `suffix` if needed. `increment:512` rounds intermediate values to whole blocks. Both endpoints must be multiples of 512. Keep formatting and units constant. Passing a number to `text` makes an ordinary label.
- A `numberText` prefix and suffix may each contain complete inline formulas. The numeric slot stays live between them. Use a [camera readout](science.md#read-a-live-camera-value) to follow a lens or projected height. Shared-word movement applies to plain single-line titles. Inline math titles use a phrase change. Stand-alone `math` nodes support symbol matching.
- `inlineMath:true` on a deck or text node enables paired `$...$` delimiters on one line, including headers. Use `tex` tagged templates to preserve backslashes. Leave it off for literal prices. Use a separate `math` node for term motion.
- `image('source',x,y,w,h,new URL('./diagram.png',import.meta.url),{alt:'Signal at the input'})` embeds a local PNG, JPEG or WebP once. The entire file ships in the HTML. Check permission and metadata before distribution and give visible credit where needed. No remote URLs or active SVG. Images fit without cropping.
- `line(id,x1,y1,x2,y2,opts)`, `polyline(id,[[x1,y1],[x2,y2],...],opts)`, `path(id,'M ... L ... Z',opts)`. Use `arrow:true` for a terminal arrowhead. Equal-length polylines match by index. Unequal polylines merge arc-length knots, preserving corners. Match the start point and direction yourself. SVG paths interpolate when commands match, including `A` or `a` arcs with unchanged large-arc and sweep flags. Incompatible paths switch at midpoint. See [curves](curves.md) for live points, tangents, traces and discontinuities.
- `link(id,sourceId,targetId,{sourceSide:'right',targetSide:'left',gap:6,bend:'straight',arrow:true})` follows current edges of two rect, image, text, math, view3d or circle nodes. Both endpoints must exist in each step containing the link. For a specific factor inside a formula see [term anchors](terms.md) and use `sourceTerm` or `targetTerm`. Sides also include `top,bottom,center`. `bend:'x'` or `'y'` uses an elbow. `sourceAt` and `targetAt` run from 0 to 1 down a vertical edge or across a horizontal edge. `bendAt` positions the elbow between the endpoints. All three default to .5. The path follows moving endpoints as it retargets. Set `draw:0` then `draw:1` on the same ID. A circle, text or formula with `follow:'link-id'` rides the tip. Keep anchors, route and follower in one camera space, avoid circular references and route around labels.

## Offline fonts

For a talk with licensed local fonts, pass `fonts:[{family:'Talk Sans',src:new URL('./talk.woff2',import.meta.url),weight:[100,900]}]` and `theme:{font:'"Talk Sans", sans-serif'}` on the deck. Supply a numeric weight per static face, or a range for a variable font. Supported containers are WOFF2, WOFF, TTF and OTF. `style` defaults to `normal` and can also be `italic`. Font bytes travel with the HTML. Embed only redistributable files and include any required notices. Inspect the needed languages. In custom automation, await `window.motionDeckReady` before accessing the player when faces are embedded.

## Motion

Use [timing.md](timing.md) for independent timing tracks on a step or beat. A timeline can hold a surface while the camera keeps moving. Unscheduled nodes use the rules below.

- Reuse the ID and shape type to interpolate position, dimensions, opacity, color, stroke, angle and typography. Automatic titles match single-line words in order, respecting case and spacing between words. Sentence punctuation such as the question mark in `mean?` fades separately when `mean` moves. An isolated article or connector may fade when it would otherwise travel far on its own. If no words match, the old title fades out before the new one appears. Use `matchWords:true` for a single-line label with recurring words. Other changed prose fades through its swap. Formulas with a shared ID use [automatic term matching](science.md) by default. An unrelated ID exits or enters. For a new rect, circle, text, line or polyline use `enterFrom:'old-id'` to grow from a prior node. For a disappearing node put `exitTo:'new-id'` on its source. Anchors should be rect, text, circle or line. This also works across scene boundaries.
- On an arriving node, `delay:0.2,span:0.6` schedules movement over 20–80% of the incoming transition. The default span is 1 minus delay. An unlinked exit fades early regardless of its entrance timing. A node merging with `exitTo` uses its own timing. Use `via:[x,y]` as a quadratic control point for rect centers, circles and text anchors, keeping a label on a corresponding path. Give explanatory pauses their own steps.
- Keep motion local. Keep unrelated items still. For a true permutation use data IDs rather than destination slot indices. For a derivation, let a label and its mark travel together. For standalone playback the URL `?lang=ko#scene=2&step=1` is one-based. Browser API `window.motionDeck.go(sceneIndex,stepIndex)` is zero-based. Call `seek(0.5)` after `go` for halfway into that step. `next(),prev(),replay(),pause(),resume(),setLanguage(lang)` are available.

## Several movements in one click

A destination step can supply `beats`, an ordered list of complete intermediate drawings. Each `at` is a fraction of the incoming step duration, strictly increasing between 0 and 1. Each pose inherits the destination's title, subtitle, caption and ease unless overridden. To delay a single conclusion, set `captionAt` on the arriving step and omit `caption` from every beat. Even `caption:''` counts as an override. For wording changes, set captions on individual beats and omit `captionAt`. Each local segment has its own easing, delays and spans. Use linear easing throughout for a constant-speed sample clock. Beats do not add clicks or navigation entries. The very first step has no incoming transition.

```js
const pose = (x,y) => [
  rect('obstacle',690,460,220,220,{rx:12}),
  circle('parcel',x,y,40,{fill:'$accent'})
];
const steps = [
  {nodes:pose(400,610)},
  {duration:1600, captionAt:.75, beats:[
    {at:.25,nodes:pose(400,320)},
    {at:.75,nodes:pose(1200,320)}
  ],nodes:pose(1200,610),caption:'The parcel cleared the obstacle.'}
];
```

Look at `../examples/hanoi.mjs` for a working example with multiple moves. Use successive beats to avoid crossing labels, show an actual path around an obstacle, or move from a projection to an unfolded coordinate system. Keep a separate click for a result that needs reading time.


## Scene boundaries, camera and drawing a line

See [the worked transition](continuity.md). The factory also receives these helpers.

- `group(name,nodes,style={})` flattens a selection and tags each mark with a group name. It returns ordinary nodes and preserves IDs. Nested groups retain each selection. Pass `{fixed:true}` for custom furniture. Automatic headings stay fixed.
- For local coordinates, nested rotation and scale, clipping, measured rows or grids, alignment and fitted outlines, see [2D layout](layout.md) and the [bilingual speed example](recipes/layout.mjs).
- `keep` in a bridge holds the pose without repeating the previous `via`, arrival delay, camera turns or keyframes. `take` plays an arrival once if the same mark is held through the next beats. Put an explicit mark in `nodes` to direct a fresh move.
- `bridge(previousStep,nextStep,{duration:1400,beats:[{at:.4,keep:['old-group'],take:['new-id'],nodes:[override]}]})` returns a replacement for the incoming step. Each beat selects IDs or groups from the two endpoints. Selections are independent for each beat. Destination nodes supersede source nodes, then explicit nodes supersede both. Unknown selectors fail the build. Supply each beat's `at` and optionally `ease`, `camera2d` and header fields. Override conflicting node styles explicitly. The final step is usable directly from the index.
- `camera2d:{center:[800,450],zoom:1,anchor:[800,450]}` on a step or beat maps a point to `anchor + zoom × (point − center)`. Zoom interpolates logarithmically. Both SVG and 3D panels move. A beat inherits its step's camera. Each new step defaults to the identity. Keep a mark's `fixed` setting consistent across frames. Use [camera bindings](bindings.md#follow-a-moving-point-with-a-2d-camera) to follow a live point, and `camera2d.viewport:[x,y,width,height]` to clip the world in stage coordinates.
- `polyline('curve',points,{draw:.4})` shows 40% of path length. A circle, text or equation can specify `{follow:'curve',offset:[0,-22]}` to track its current tip. Keep both in the same camera frame. Coordinates are local to the stage before any separate node rotation. To release it, retain the ID and author its destination coordinates without `follow`.
- With a completely new subject use `{duration:1250, transition:'dissolve', transitionReason:'Switch to a new mesh with independent axes.', nodes:[…]}`. Each side keeps its own camera, arrows, material and layer order. The two drawings blend over the duration and outgoing prose clears before new prose settles. Put a dissolve on the incoming step, after at least one click. Use a positive duration, no beats or timeline. Animate the new explanation on the next click. A dissolve is seekable and reversible. If a transition has neither a shared drawing nor directed timing, the player can also dissolve automatically. Still document independent chapter changes for strict review.
- Reserve a zero-duration cut for a deliberate instant change, such as `duration:0,cutReason:'Show the discontinuity at the reset pulse.'`. Changing datasets or units normally calls for a dissolve. A cut has no beats or seekable midpoint. `check --strict` and `build --strict` report unlinked changes of chapter and all unexplained cuts except the opening frame. `review --midpoints --strict` checks visibility too. The JSON records all steps, including within-chapter transitions, with shared IDs by segment. Short marks, prose and headers receive little or no weight. Review overlaps and the meaning of every correspondence manually.
