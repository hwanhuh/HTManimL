# HTManimL authoring skill

Agent-native HTML animation for technical explanations. Present a self-contained HTML file, embed a scene in an article or render a video. This folder contains the complete `htmaniml` skill for HTManimL. Its compiler, player, examples and guides work together without a package install.

## Install the skill

Copy the entire `skills/htmaniml/` folder into your agent’s skills directory. For Codex, run the following from the repository root. If a copy already exists, the commands leave it in place.

```sh
skills_dir="${CODEX_HOME:-$HOME/.codex}/skills"
mkdir -p "$skills_dir"
test ! -e "$skills_dir/htmaniml" && cp -R skills/htmaniml "$skills_dir/"
```

Start a new session. Try asking “Use $htmaniml to show why a camera can pull back while an object keeps the same size. Let me change the lens and compare.”

## Try it directly

With Node.js 20 or newer, run these commands inside this folder.

```sh
node scripts/deck.mjs --version
node scripts/deck.mjs check examples/dolly.mjs --strict
node scripts/deck.mjs build examples/dolly.mjs dolly.html
```

Open `dolly.html` in your browser. Use the arrow keys to advance, R to replay, T for the timeline, D for the palette and L for the language. On a phone, landscape gives the diagrams more room.

Edit a copy of an example or read the [authoring guide](references/authoring.md). Keep your source alongside the exported HTML. Only check or build trusted modules because Node executes their JavaScript. Read [SKILL.md](SKILL.md) for the review workflow. Automated review additionally needs Playwright and Chromium.

## Export video

For a silent MP4, run `node scripts/deck.mjs render dolly.html dolly.mp4` with Playwright Chromium and FFmpeg installed. For a live take, press **T** and select **Record** in a browser with tab capture. See [video export](references/video.md) for setup, clips and quality settings.

## License

HTManimL is available under the [MIT License](LICENSE). The build includes [MathJax](scripts/vendor/MathJax-LICENSE), [Three.js core](scripts/vendor/Three-LICENSE) and the [Manrope font](assets/manrope-OFL.txt) under their respective licenses. The player notice in exported HTML applies to the player. Your slide content retains its own terms.
