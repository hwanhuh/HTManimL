# Contributor checks

Use Node.js 22.24.0 to match CI. Run these commands at the repository root.
The checks use development dependencies. Building an offline deck with the installed skill still requires only Node.js.

```sh
npm ci
npm run check
npm test
```

- `npm run lint` checks the CLI, compiler, player, gallery scripts, and tests with ESLint. Browser script fragments share names after bundling, so undefined-name checks apply to modules only.
- `npm run format` writes the files checked by `npm run format:check`. Prettier uses single quotes and a 110-column target. The `prettier` script in `package.json` lists the maintained files, including the compiler and renderer modules. Add new modules there as you adopt formatting. Keep unrelated reformatting out of functional changes.
- `npm run typecheck` runs TypeScript on JavaScript without emitting files. It checks the shared player modules and the browser, media, movie, and render-cache helpers listed in `tsconfig.json`. This is incremental coverage using inferred types.

## Browser and gallery tests

Install FFmpeg with the `libx264`, `aac`, and `mov_text` encoders on your PATH. On Ubuntu, install the browsers and their system dependencies with the first command below. On other platforms, omit `--with-deps` if unnecessary.

```sh
npx --no-install playwright install --with-deps chromium webkit
npm run test:browser
npm run test:webkit
npm run examples
node scripts/check-examples.mjs
npm run test:gallery
```

`npm run examples` builds the decks and generates the gallery files that the final two checks open. Rebuild after changing the player or examples. Keep generated output and vendored libraries out of formatting changes.
