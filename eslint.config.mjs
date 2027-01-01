import js from '@eslint/js';
import globals from 'globals';

const unused = { ignoreRestSiblings: true };
// Playwright callbacks run in pages that expose the player and test fixtures.
const pageGlobals = {
  'scripts/render-jazz.mjs': ['clipTools'],
  'tests/batches.browser.mjs': ['fields', 'paints', 'read'],
  'tests/events.browser.mjs': ['events'],
  'tests/gallery-recovery.browser.mjs': ['loss'],
  'tests/jazz-modes.browser.mjs': ['starts'],
  'tests/movie.browser.mjs': ['calls', 'track'],
};

export default [
  { ignores: ['**/vendor/**', 'dist/**', 'release/**', 'review/**'] },
  {
    files: ['**/*.mjs', 'skills/htmaniml/assets/*.js', 'scripts/gallery/*.js'],
    languageOptions: {
      globals: {
        ...globals.nodeBuiltin,
        ...globals.browser,
        motionDeck: 'readonly',
        motionDeckReady: 'readonly',
      },
    },
    rules: {
      ...js.configs.recommended.rules,
      'no-unused-vars': ['error', unused],
      'no-empty': ['error', { allowEmptyCatch: true }],
    },
  },
  ...Object.entries(pageGlobals).map(([file, names]) => ({
    files: [file],
    languageOptions: {
      globals: Object.fromEntries(names.map((name) => [name, name === 'paints' ? 'writable' : 'readonly'])),
    },
  })),
  {
    // These fragments share a lexical scope only after bundling.
    files: ['skills/htmaniml/assets/*.js', 'scripts/gallery/*.js'],
    languageOptions: { globals: globals.browser, sourceType: 'script' },
    rules: {
      'no-undef': 'off',
      'no-unused-vars': ['error', { ...unused, vars: 'local', varsIgnorePattern: '^opening$' }],
    },
  },
  {
    files: ['skills/htmaniml/scripts/lib/{math,narration}.mjs'],
    rules: { 'preserve-caught-error': 'off' },
  },
  {
    // The subtitle validator explicitly rejects control characters.
    files: ['skills/htmaniml/scripts/lib/narration.mjs'],
    rules: { 'no-control-regex': 'off' },
  },
  {
    // Deliberately malformed inputs for validators.
    files: ['tests/{camera2d,carry-params,lookup,texture}.test.mjs'],
    rules: { 'no-sparse-arrays': 'off' },
  },
];
