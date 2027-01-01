# Reuse frames between MP4 exports

Give repeated [video renders](video.md) the same local cache directory. A first pass saves lossless PNG captures. Later passes can skip browser drawing for unchanged frames, even when exporting a shorter range.

```sh
node "$SKILL/scripts/deck.mjs" render talk.mjs draft.mp4 --cache .htmaniml-frames
node "$SKILL/scripts/deck.mjs" render talk.mjs clip.mp4 --cache .htmaniml-frames --from 2.1 --to 3.2
node "$SKILL/scripts/deck.mjs" render talk.mjs final.mp4 --cache .htmaniml-frames --narration cues.json
```

**Read the counts.** Each hit reuses one capture. Each miss draws one. A held endpoint counts once, regardless of how many times it appears in the movie. A step counts as reused when every requested capture was available. Even one missing frame puts the step in the rendered count.

**Edit one pose.** Changing the equation at 1.2 also affects the transition out of 1.2, including a transition into a new scene. Other steps can still hit even if the compiler renumbered the equations. The renderer checks the preceding pose, incoming step and beats, their bindings, formulas, images and 3D resources. Changes to the embedded player, palette, fonts, selected language or theme, frame size, fps or Chromium version can invalidate the whole run.

**Adjust the timing.** The schedule is rebuilt on every export. A retimed move can reuse matching progress samples. Changing a hold can also change sample counts through frame rounding. FFmpeg always encodes the requested sequence again and applies the current audio and captions. You can change `--crf` and `--jobs` without clearing frames.

**Manage storage.** Use a private, writable directory on the rendering machine. The cache contains the visible slides. Entries have checksums and are committed individually, so a later render can reuse completed work after an interruption. Disk use grows with resolution and the number of distinct frames. There is no automatic eviction. Delete the cache directory between runs to reclaim space or after changing system fonts or graphics drivers. Omit `--cache` to bypass the cache entirely. Chromium and FFmpeg are still required on a fully cached run.
