# The gallery on GitHub Pages

[HTManimL](../README.md) keeps the authoring project and the hosted gallery on separate branches.

| Branch | Contents |
| --- | --- |
| `main` | Engine, agent skill, editable examples, gallery templates, tests, documentation and the separate conference talk |
| `gh-pages` | Ready-to-serve static site at the branch root, including `index.html`, local assets, talks, authoring studies and `.nojekyll` |

The two branches have independent histories. A commit on `main` never publishes a site. Use [the gallery](https://hwanhuh.github.io/HTManimL/#examples) to download individual HTML files or run [the local build](../GUIDE.md#refresh-the-examples) to create the whole collection.

## Prepare an update

Use a clean checkout of `main` with Node.js 20+, Python 3.9+, Git and npm. Commit your source changes after running the [contributor checks](../CONTRIBUTING.md). The local copies of the talks, the offline gallery and its generated posters stay outside Git. In a fresh clone with an existing remote `gh-pages` branch, run `git branch --track gh-pages origin/gh-pages` once. Keep this branch out of the active worktree.

```sh
npm ci
npx playwright install chromium
npm run pages:prepare -- --include-showcase
```

This builds the full gallery with all engine demos and Hwan Heo’s original 37-slide conference talk. The talk runs its own bilingual player and retains its own terms. To build the engine demos alone, run `npm run pages:prepare` without the flag.

The task builds the committed tree in a temporary directory. It ignores stale files in `dist/`. It checks the standalone examples, fonts, project-relative links, example launch, install prompt and direct slide links in Chromium before updating the local `gh-pages` ref. It does not push. If you use a remote other than GitHub, set `GITHUB_REPOSITORY=owner/repository` to specify the install URL.

```sh
git log -1 --oneline gh-pages
git ls-tree -r --name-only gh-pages
git push origin gh-pages
```

A normal push refuses divergent histories. If that happens, fetch the latest branch, fast-forward the local copy and rebuild. Keep site commits off `main`.

## Link previews

The Pages build adds Open Graph and X card tags to the beginning of each hosted HTML file. The gallery uses two frames rendered from the opening animation. The centered version keeps the name visible in square previews. The wide version at `share/htmaniml-wide.png` also fits GitHub’s repository social preview. Each talk uses its own poster. Share the talk’s HTML URL for that image. A fragment such as `#scene=3` controls playback in the browser and shares the same card as the rest of the talk.

When adding a talk, include a short description in [scripts/share.mjs](../scripts/share.mjs). The build checks that every page has a card and that the image URLs, dimensions and file contents agree. The offline examples keep their original HTML.

## Hosting is a separate choice

On a personal account a Pages site can be public even if its source repository is private. Check [Pages availability and plans](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) and [site visibility](https://docs.github.com/en/pages/getting-started-with-github-pages/changing-the-visibility-of-your-github-pages-site) first. The install prompt points to the source repository, so a visitor must have access to it.

When ready to publish, open **Settings → Pages → Build and deployment**, choose **Deploy from a branch**, select **`gh-pages`** and **`/ (root)`**, then save. See [GitHub's publishing source guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site). Once enabled, future pushes to that branch update the site.

## Refresh the README animation

After `npm run gallery`, run `npm run docs:hero` with FFmpeg available on the command line. Set `FFMPEG` to use an alternate binary. The capture script samples the existing gallery on a wide canvas, then encodes a looping GIF. Its first frame doubles as the reduced-motion still.
