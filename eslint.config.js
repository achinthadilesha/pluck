import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig([
  globalIgnores(['dist', 'release', 'design', 'coverage', 'playwright-report', 'test-results']),
  js.configs.recommended,
  tseslint.configs.strict,
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  {
    files: ['scripts/**/*.mjs', 'tests/**/*.mjs'],
    languageOptions: {
      globals: {
        console: 'readonly',
        process: 'readonly',
        URL: 'readonly',
        setTimeout: 'readonly',
        Buffer: 'readonly',
        // Used inside page.evaluate() in scripts/fixtures.mjs.
        OffscreenCanvas: 'readonly',
        btoa: 'readonly',
        // Used inside page.evaluate() in scripts/store-assets.mjs.
        document: 'readonly',
        chrome: 'readonly',
      },
    },
  },
]);
