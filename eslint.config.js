import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';

export default tseslint.config(
  { ignores: ['packages/', 'games/', 'tools/', 'eslint.arena.js', 'dist/', 'dev-dist/', 'node_modules/', 'test-results/', 'playwright-report/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { files: ['scripts/**', '*.config.*', 'tests/**'], languageOptions: { globals: globals.node } },
  { files: ['src/**', 'prototypes/**'], languageOptions: { globals: globals.browser } },
  {
    files: ['src/sim/**/*.ts'],
    rules: {
      // PRD §2.2: all sim randomness goes through src/sim/rng.ts
      'no-restricted-properties': ['error', { object: 'Math', property: 'random', message: 'Use src/sim/rng.ts (seeded) in the sim.' }],
      // The sim must stay pure: no DOM, no three.js
      'no-restricted-imports': ['error', { patterns: ['three', 'three/*', '../render/*', '../input/*', '../audio/*', '../ui/*', '../save/*'] }],
      'no-restricted-globals': ['error', 'window', 'document', 'performance', 'requestAnimationFrame'],
    },
  },
);
