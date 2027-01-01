# HTManimL authoring skill

Agent-native HTML animation for technical explanations. Present a self-contained HTML file, embed a scene in an article or render a video. This folder contains the complete `htmaniml` skill for HTManimL. Its compiler, player, examples and guides work together without a package install.

## Install the skill

Run the [skills.sh CLI](https://skills.sh/docs/cli) in the project where you want to create a presentation.

```sh
npx skills add hwanhuh/HTManimL
```

The repository provides one skill, `htmaniml`. To select a specific agent, add `-a codex` or `-a claude-code`. Add `-g` for a user-wide installation. The current skills CLI requires Node.js 22.20 or later. The HTManimL compiler itself runs on Node.js 20 or later.

Start a new session and ask “Use htmaniml to explain the dolly zoom. Show me what happens to the doorway when the camera moves back.”

### Manual installation

Copy the entire `skills/htmaniml/` folder into your agent’s skills directory. For Codex, run the following from the repository root. If a copy already exists, the commands leave it in place.

```sh
skills_dir="${CODEX_HOME:-$HOME/.codex}/skills"
mkdir -p "$skills_dir"
test ! -e "$skills_dir/htmaniml" && cp -R skills/htmaniml "$skills_dir/"
```

Start a new session to load the skill.

## Try it directly

Start with the [single-file circle example](references/recipes/first.mjs). The [quick start](references/quickstart.md) walks through the click, the caption timing rules and the Playwright and Chromium setup for verifying it. Use the [QEM study](references/recipes/qem.mjs) to practice a prediction, a close-up and a return to the whole mesh.

With Node.js 20 or newer, run these commands inside this folder.

```sh
node scripts/deck.mjs --version
node scripts/deck.mjs check examples/dolly.mjs --strict
node scripts/deck.mjs build examples/dolly.mjs dolly.html
```

Open `dolly.html` in your browser. Use the arrow keys to advance, R to replay, T for the timeline, D for the palette and L for the language. On a phone, landscape gives the diagrams more room.

Edit a copy of an example or read the [authoring guide](references/authoring.md). Keep your source alongside the exported HTML. Only check or build trusted modules because Node executes their JavaScript. Read [SKILL.md](SKILL.md) for the review workflow. Automated review additionally needs Playwright and Chromium.

## Export video

For an MP4, run `node scripts/deck.mjs render dolly.html dolly.mp4` with Playwright Chromium and FFmpeg installed. Add `--narration cues.json` to [sync a recording and captions](references/video.md#sync-a-local-recording). Use `--cache .htmaniml-frames` to [reuse unchanged frames](references/render-cache.md). For a silent live take, press **T** and select **Record** in a browser with tab capture. See [video export](references/video.md) for setup, clips and quality settings.

## License

HTManimL is available under the [MIT License](LICENSE). The build includes [MathJax](scripts/vendor/MathJax-LICENSE), [Three.js core](scripts/vendor/Three-LICENSE) and the [Manrope font](assets/manrope-OFL.txt) under their respective licenses. The player notice in exported HTML applies to the player. Your slide content retains its own terms.
