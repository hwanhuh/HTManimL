# Export an HTManimL movie

## Render a clean MP4

Use the deck’s clock when the user asks for a video of the animation. Each frame samples the same player that handles scrubbing in the HTML. A long draw can slow the export without skipping a frame. Playback controls stay outside the picture.

From the repository root, run `npm ci` and `npx playwright install chromium` once. With the installed skill alone, install `playwright` in the working project and run `npx playwright install chromium`. Supply FFmpeg with `libx264` on PATH or set `FFMPEG` to its executable. Run only trusted sources and presentations.

```sh
node "$SKILL/scripts/deck.mjs" render talk.html talk.mp4
node "$SKILL/scripts/deck.mjs" render talk.mjs clip.mp4 --from 2.1 --to 3.2 --theme dark --lang en --fps 60
```

`SKILL` is the path to this skill folder. From a checkout, `npm run render --` is shorthand for the same command. Both the editable source and compiled HTML work. An arbitrary web page or the original hand-authored conference talk has no HTManimL clock.

| Setting | Effect |
| --- | --- |
| `--from 2.1 --to 3.2` | Inclusive scene and step numbers starting at 1. The clip opens on the settled pose at 2.1. To include its arrival, start one step earlier. |
| `--hold 1200` | Extra reading time in milliseconds at every stop. Zero keeps the endpoint of each move and at least one frame per cut. |
| `--fps 30` | Integer frames per second from 1 to 120. Use 60 for fast camera moves. |
| `--size 1080p` | 16:9 output. Other heights are 360p, 540p, 720p, 1440p and 2160p. WebGL and bitmap detail depends on the source. |
| `--theme dark --lang ko` | Choose an available palette and language. By default the player uses its own language and the headless browser’s light preference. |
| `--crf 16` | H.264 quality from 0 to 51. Lower values keep more detail and usually increase file size. |
| `--jobs 2` | Parallel browser pages from 1 to 16. The default uses up to six. Reduce this for large meshes or limited memory. |

The renderer streams lossless PNG frames into FFmpeg and reuses each settled pose during its hold. It replaces the destination after a successful encode. Inspect the decoded movie at a fast move, a formula handoff, a scene boundary and the last pose. For timing changes, edit the source or the hold length and render again. Keep the editable files alongside the movie.

## Record a live take

Use a live recording to show a hand-controlled orbit, a pause or an improvised sequence of clicks. Open a newly built HTML talk in a desktop browser with tab capture. Press **T**, click **Record** and choose the current presentation tab. The controls disappear during recording. Press **V** or stop sharing in the browser to save. Use **Save again** if the browser blocks the first download.

The browser controls frame rate, size and codec. The player prefers MP4 and falls back to WebM. The recording stays in memory until you finish. Keep takes short. If the button is missing, use the MP4 renderer above or open the presentation in a desktop browser with tab capture. Both workflows produce silent video.
