# Directing time

Start with the event the viewer must catch. For instance, one part of a surface can stop just before a hole closes while the camera moves far enough to show daylight through it. Use a named cue for this event. Time nearby labels and other motion from that cue. Leave a click stop for substantial reading. See the [working geometry example](../examples/morph.mjs).

## Moving text

Follow the shared word at presentation speed. For a heading that moves across a line, try 900–1,050 ms with one eased track. Let the surrounding words fade as the shared phrase travels. The renderer uses your track progress directly. A second short move inside that track can make the word dart across the screen. Allow a brief crossing when it keeps the motion readable. If the eye loses the subject, change the path or give the phrase more time.

With `--midpoints`, review rechecks word and term crossings up to 140 ms on either side, within the current segment. A crossing absent at both samples appears in the frame’s `notes` in `report.json`. An overlap at a stop or repeated at a nearby sample still triggers strict review.

## Timeline

Attach a `timeline` to the arriving step or to a beat. A track changes the progress of an existing transition. It uses the same endpoint IDs, units and authored geometry. The global click duration remains in milliseconds. **Each timeline is local to the incoming segment.** With a 2,400 ms step and a beat at .25 the beat has 600 ms and the final pose has 1,800 ms. The step timeline applies to the final segment. A beat without a timeline keeps the usual easing. The inspector reports the combined click clock.

```js
const timing = {
  duration: 3000,
  timeline: {
    cues: { startShape: 260, hold: 1050, resume: 'hold+450', read: 2400 },
    tracks: [
      {target:'model', channel:'camera', label:'View',
       from:0, to:'read+200', ease:[.3,0,.62,1]},
      {target:'model', channel:'morph', label:'Surface',
       from:'startShape', to:'read',
       keys:[['hold',.42,'out'], ['resume',.42,'linear']], ease:'in'},
      {target:['termA','termB'], from:'read-120', to:'end-160',
       stagger:140, label:'Explanation'}
    ]
  }
};
```

The sample assumes that `model` is a 3D view with a changing mesh and `termA` and `termB` are actual node IDs. Spread `...timing` into a step with its own `nodes`. Keep a stationary reference while another track moves. For a continuous physical trajectory, compute positions at real times instead of interpolating a few unrelated stills.

- Times are milliseconds, `start`, `end`, a cue name or a cue and signed offset such as `'read-120'`. Cue names use letters, digits, periods and underscores, starting with a letter or underscore. The compiler catches cycles, out-of-range windows, unknown targets and duplicate channels.
- Set `duration` on a track to reuse a fixed length from different cues. For example, `{target:'label',from:'read+80',duration:360}` ends 440 ms after `read`. Choose either `duration` or `to`. Internal keys still use the segment clock. A stagger shifts the whole track, including its keys.
- `target` is a node ID, an ordered array, a group such as `'$labels'`, `'@camera'` for the whole stage or `'@eyebrow'`, `'@title'`, `'@subtitle'` and `'@caption'` for generated text. Reference only headers present at either endpoint. `bare:true` suppresses them. Group membership is resolved from the endpoint drawings. Use an explicit array if order matters. A stagger shifts the entire window and its keys by the given milliseconds per selected item. Leave room after the last shift.
- `channel` defaults to `'all'` for the node's whole tween. Narrow it to `'opacity'`, `'draw'` on polylines and links, or `'camera'`, `'objects'` or `'morph'` on a viewport. Object tracks animate position, scale, rotation, grid and tint. The morph channel controls interpolation of vertex data or fields. Use `objects:['first','second']` to select 3D object IDs on an objects or morph track. Omit it to affect the whole view. Give pieces sharing an edge identical morph progress to avoid cracks.
- On a formula, use `channel:'terms'` with `terms:'a'` or `terms:['a','b']` to time named groups. See [bringing numerators into one fraction](terms.md#bring-numerators-into-one-fraction) for paths and copies across formulas.
- Specific tracks override broader timing. A per-object channel beats its view-wide channel. Unscheduled properties inherit `all` or their original node timing. An entering node can still be invisible while its drawing is traced. Set its opacity track separately or keep it present with `draw:0` in the prior pose.
- Each track goes from progress 0 to 1. Its optional `keys` are `[time,progress,ease?]`. Progress must stay in [0,1] and may revisit earlier values. Equal consecutive values create a hold. An ease belongs to the interval ending at that key. The track ease supplies the default, then the pose ease. Use `linear` for uniform motion, `smooth` for a stop, `in` or `out` for joining a linear portion, or four cubic Bézier controls in [0,1]. Check velocity on both sides of a hold and ease back in.
- Use `T` or `?timeline=1` for the inspector. Drag on the colored rows, click a cue or use `[` and `]` to move between named cues and beats. Stripes indicate a hold. The speed button cycles 1×, ½× and ¼×. `R` replays the current transition. `?replay=1` requests playback on direct entry and respects reduced motion. Combine query parameters before the hash, for example `morph.html?timeline=1&replay=1#scene=2&step=2`.
- For validation, `motionDeck.score` returns a copy of the authored score or null. Use `motionDeck.timeline(true)`, `prevCue()`, `nextCue()`, `rate` (0 < rate ≤ 4) and `seek(fraction)`. Each score row includes the target `id`, `channel` and an optional 3D `object` or formula `term`. Hover a row to distinguish targets sharing one label. A gap notice in the inspector prompts you to check long stretches without scheduled movement. Its tooltip and `score.gaps` provide start and end times in milliseconds. The score describes explicit tracks. Nodes without tracks retain default timing. Review with `--midpoints` includes cue times, authored internal keys and the middle of each changing key interval. When a stagger generates more than 32 distinct midpoints per click, it samples 32 across the range. Inspect at normal speed and in reverse as well.


## Hold back the conclusion

A beat normally inherits the destination headers. `captionAt` is a fraction of the **entire incoming click**. For example `{duration:2400,captionAt:.8,caption:'Only one read remains.',beats:[{at:.5,nodes:folded}],nodes:done}` clears the previous line early, shows the fold at 1200 ms, then fades in the answer at 1920–2400 ms. When you use `captionAt`, omit all beat captions (including `caption:''`) and any `@caption` tracks for that click.

For a single segment, put `{target:['@title','@caption'],from:'arrive',to:'end'}` alongside the motion tracks. This holds the previous wording until `arrive`. Keep a question or a valid baseline visible. If the previous number has stopped being true, use a moving readout or `captionAt`.

## Test when the conclusion appears

For a result that enters before the caption, add `expect:[{target:'@caption',after:'result'}]` on the arriving step. The [review command](review.md) observes the first sampled appearance of the final content. For a shared ID already visible on entry, check the actual reading at a known time instead. Keep a result on its own ID when the rest of a derivation must stay visible.
