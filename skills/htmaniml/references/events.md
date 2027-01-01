# Follow playback with player events

Use `const off = window.motionDeck.on(type, callback)` in a browser module. Call `off()` to remove that subscription. Await `window.motionDeckReady` to allow for embedded fonts. Read the current position once on setup. Subscriptions receive future actions only.

## A reversible display and an optional pulse

Save this as `my-effects.js`. The meter follows the current transition in either direction, including while muted. On devices with vibration support, a forward click or explicit replay can give a short pulse after user activation.

```js
await window.motionDeckReady;
const deck = window.motionDeck;
const panel = document.createElement('div');
panel.style.cssText = 'position:fixed;top:8px;right:8px;z-index:10;' +
  'display:flex;align-items:center;gap:8px;font:600 13px var(--ui-font);' +
  'color:var(--ui-text);accent-color:var(--ui-accent)';
const label = document.createElement('label');
const mute = document.createElement('input');
mute.type = 'checkbox';
label.append(mute, ' Mute vibration ');
const meter = document.createElement('progress');
meter.setAttribute('aria-label', 'Transition progress');
panel.append(label, meter);
document.body.append(panel);
const paint = () => { meter.value = deck.progress; };
paint();
for (const type of ['stepenter','progress','stepcomplete','seek','scrub'])
  deck.on(type, paint);

let active = false;
function stop() {
  if (active) navigator.vibrate(0);
  active = false;
}
mute.onchange = stop;
for (const type of ['cancel','pause','seek','scrub','stepcomplete'])
  deck.on(type, stop);
deck.on('stepenter', event => {
  stop();
  if (event.silent || mute.checked || document.hidden) return;
  if (navigator.userActivation?.hasBeenActive)
    active = navigator.vibrate?.(40);
});
```

Build with one trusted, self-contained local `.js` or `.mjs` file. Its code runs in the viewer's browser and travels with the HTML. The builder rejects raw `</script` and `<!--` delimiters. For a video without the example controls, render the original talk source.

```sh
node "$SKILL/scripts/deck.mjs" build talk.mjs talk.html --extension my-effects.js
```

When sound carries evidence, synchronize it with the relevant step or beat. Unlock the audio context inside a trusted user gesture. Keep mute separate from the drawing. Stop old sources and cancel pending starts when playback changes. If several beats arrive in one frame, use the current playhead to discard expired effects.

## Event order

| Subscribe to | When it fires |
| --- | --- |
| `stepenter`, `stepcomplete` | Playback starts and reaches its endpoint. A second Next or Previous in the same direction skips to completion with `action:'skip'`. Instant cuts and reduced-motion jumps emit the pair without intermediate beats. |
| `beatenter`, `beatcomplete` | Playback enters and leaves an authored beat's incoming interval. Beats at .3 and .6 own 0–.3 and .3–.6. At .3 the first completes before the second enters. The final segment ends with `stepcomplete`. All crossed boundaries fire in order, including in reverse. |
| `progress` | Each changed playback sample, after its beat boundaries and before any step completion. Use this only for continuous updates. |
| `replay`, `cancel` | Replay precedes `stepenter`. Replacing an active run emits `cancel` first, with the interrupted position and the replacing action. The abandoned run gets no completion. |
| `pause`, `resume` | A pause, tab visibility change or contents dialog can suspend playback. Continuing the same run keeps its step and beat. Starting from a held seek or scrub emits `resume` then a silent `stepenter` at that position. |
| `seek`, `scrub` | `go`, `seek`, URL restoration, Home, End and contents selection emit `seek`. The slider, timing inspector and cue jumps emit `scrub`. Each reports the sampled position without playing intervening beats. |

The callback receives a frozen snapshot. Errors are logged and playback continues. Theme, language and size changes do not start a new run.

- `type`, zero-based `sceneIndex` and `stepIndex`, and zero-based `beatIndex` for beat events (`null` otherwise).
- `progress` is the incoming step fraction, using the exact boundary for a crossed beat. `duration` is the step length in ms at 1×. `rate` is the speed multiplier. `paused` includes temporary suspensions.
- `direction` is 1 forward, −1 backward or 0 for positioning. Reverse completion reports the transition's owning step at 0. Read the deck getters for the displayed previous stop at 1.
- `action` is `next`, `prev`, `replay`, `resume`, `pause`, `skip`, `seek` or `scrub`. `source` is `api`, `controls`, `keyboard`, `stage`, `timeline`, `hash`, `contents`, `visibility` or `reduced`.
- **`silent` means suppress new effects.** Only normal forward playback and explicit replay can have `silent:false`. User activation and mute still apply. Direct links, automatic `?replay=1`, reverse, jumps, skips and the sampling calls used by review and video export stay silent.
