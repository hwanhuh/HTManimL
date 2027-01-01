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
| [`--narration cues.json`](#sync-a-local-recording) | Use the selected language’s recording, motion cues, holds and optional captions. Omit `--hold`. |
| [`--cache DIR`](render-cache.md) | Save lossless frames for repeat renders. Each export applies the current holds and narration. |
| `--fps 30` | Integer frames per second from 1 to 120. Use 60 for fast camera moves. |
| `--size 1080p` | 16:9 output. Other heights are 360p, 540p, 720p, 1440p and 2160p. WebGL and bitmap detail depends on the source. |
| `--theme dark --lang ko` | Choose an available palette and language. By default the player uses its own language and the headless browser’s light preference. |
| `--crf 16` | H.264 quality from 0 to 51. Lower values keep more detail and usually increase file size. |
| `--jobs 2` | Parallel browser pages from 1 to 16. The default uses up to six. Reduce this for large meshes or limited memory. |

The renderer streams lossless PNG frames into FFmpeg and reuses each settled pose during its hold. It replaces the destination after a successful encode. Inspect the decoded movie at a fast move, a formula handoff, a scene boundary and the last pose. For timing changes, edit the source or the hold length and render again. Keep the editable files alongside the movie.

## Sync a local recording

Supply your own audio. HTManimL aligns the visuals and captions to the recording you select. The exporter does not synthesize speech.

For each language, record the entire talk in a single local file. Save a UTF-8 `cues.json` beside the recordings. This example fits a two-step deck with English and Korean text. Only the selected recording needs to be present.

```json
{
  "en": {
    "audio": "voice-en.wav",
    "duration": 5300,
    "cues": [
      {"step": "1.1", "at": 0},
      {"step": "1.2", "at": 2050, "duration": 800}
    ],
    "captions": [
      {"start": 0, "end": 1800, "text": "Follow the point."},
      {"start": 2050, "end": 5100, "text": "The tangent gets steeper."}
    ]
  },
  "ko": {
    "audio": "voice-ko.wav",
    "duration": 6200,
    "cues": [
      {"step": "1.1", "at": 0},
      {"step": "1.2", "at": 2600, "duration": 1100}
    ],
    "captions": [
      {"start": 0, "end": 2300, "text": "점을 따라가 보세요."},
      {"start": 2600, "end": 6000, "text": "접선의 기울기가 점점 커집니다."}
    ]
  }
}
```

```sh
node "$SKILL/scripts/deck.mjs" render talk.html en.mp4 --narration cues.json --lang en
node "$SKILL/scripts/deck.mjs" render talk.mjs ko.mp4 --narration cues.json --lang ko
node "$SKILL/scripts/deck.mjs" render talk.html detail.mp4 --narration cues.json --lang ko --from 1.2 --to 1.2
```

- `--lang` selects both deck text and a matching top-level key. Omit it to use the deck’s default language. Use a relative path from the JSON file to a local recording such as WAV, FLAC, M4A or MP3. Remote URLs and playlists are unsupported.
- Use whole milliseconds from the start of the recording. The language’s `duration` sets the end of the final hold. Trim extra speech or leave a quiet tail by changing this value. The renderer pads short recordings with silence. The recording must contain audio at the start of the selected clip.
- Give every step exactly one cue in deck order, including scene changes. Start at zero. Each `at` starts a move or cut on the first video frame at or after that time. Align a highlight with a spoken word by putting its cut there, or begin its move one motion duration earlier. Increase `--fps` if two cues would share a frame.
- A cue’s optional `duration` retimes the whole incoming move. It must fit before the next cue or the end of the recording window. Omit it to keep the authored duration, shortened as needed to fit. Use zero for a cut. A step authored as a cut has no motion to retime. The pose holds for the rest of its window. The first selected step always starts settled.
- `captions` is optional. Supply ordered, non-overlapping intervals within the language’s duration. Captions can cross step boundaries. Keep each entry brief and use `\n` for a line break. The player’s on-stage caption remains independent.

A clip starts at the `--from` cue and ends just before the cue after `--to`, or at the language’s duration. The renderer trims and shifts audio and overlapping captions together. In the example, `detail.mp4` opens on step 1.2 with the second Korean subtitle at zero and holds for 3.6 seconds.

Use FFmpeg with the AAC and `mov_text` encoders. The final mux copies the encoded H.264 track and embeds selectable subtitles if any overlap the clip. Check the first word, a visual cue and the tail in a player with subtitles enabled. To inspect the timed text separately, run `ffmpeg -i detail.mp4 -map 0:s:0 detail.srt`. The JSON, recording and subtitles stay out of the interactive HTML. Without `--narration`, MP4 export stays silent.

## Record a live take

Use a live recording to show a hand-controlled orbit, a pause or an improvised sequence of clicks. Open a newly built HTML talk in a desktop browser with tab capture. Press **T**, click **Record** and choose the current presentation tab. The controls disappear during recording. Press **V** or stop sharing in the browser to save. Use **Save again** if the browser blocks the first download.

The browser controls frame rate, size and codec. The player prefers MP4 and falls back to WebM. The recording stays in memory until you finish. Keep takes short. If the button is missing, use the MP4 renderer above or open the presentation in a desktop browser with tab capture. Live recordings are silent. Use the MP4 renderer with `--narration` for a voiced export.
