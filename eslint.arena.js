// Shared ESLint flat config for the arena workspaces (packages/*, games/*).
// Each workspace's eslint.config.js calls arenaConfig(); ESLint 10 looks configs up per file.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';

const SIM_RULES = {
  // All sim randomness goes through the seeded rng in @arena/core/sim.
  'no-restricted-properties': ['error', { object: 'Math', property: 'random', message: 'Use the seeded rng from @arena/core (sim).' }],
  // The sim stays pure: no three.js, no DOM, no render/platform imports.
  'no-restricted-imports': [
    'error',
    {
      patterns: [
        { group: ['three', 'three/*'], message: 'Sim code must not import three.js.' },
        { group: ['**/render/**', '**/platform/**', '@arena/core/render', '@arena/core/platform'], message: 'Sim code must not import render or platform code.' },
      ],
    },
  ],
  'no-restricted-globals': ['error', 'window', 'document', 'performance', 'requestAnimationFrame', 'navigator', 'localStorage', 'indexedDB'],
};

export function arenaConfig() {
  return tseslint.config(
    { ignores: ['dist/', 'dev-dist/', 'node_modules/', 'test-results/', 'playwright-report/'] },
    js.configs.recommended,
    ...tseslint.configs.recommended,
    { files: ['*.config.*', 'tests/**', 'scripts/**'], languageOptions: { globals: globals.node } },
    { files: ['src/**'], languageOptions: { globals: globals.browser } },
    { files: ['src/sim/**/*.ts'], rules: SIM_RULES },
  );
}
