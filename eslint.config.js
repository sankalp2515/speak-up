// ESLint flat config. Enforces the Clean Architecture boundaries described in
// docs/ARCHITECTURE.md (ADR-2) in the editor and CI, in addition to the
// architecture fitness test in packages/core/test/architecture.test.ts.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';

const PRIVACY_MESSAGE =
  'Conversation content never leaves the device: core must stay platform-free (ADR-2, SECURITY.md #1).';

export default tseslint.config(
  { ignores: ['**/dist/**', '**/node_modules/**', '**/coverage/**', 'hack/**', 'apps/**', 'functions/lib/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.ts'],
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-console': ['error', { allow: ['warn', 'error'] }],
      eqeqeq: ['error', 'always'],
    },
  },
  {
    // Domain + application: zero runtime dependencies, no platform, no browser globals.
    files: ['packages/core/src/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['firebase', 'firebase/*', '@firebase/*'], message: PRIVACY_MESSAGE },
            { group: ['@speakup/platform-web', '@speakup/platform-web/*', '**/platform-web/**'], message: 'core must not depend on adapters (dependency rule).' },
            { group: ['react', 'react-*', 'node:*'], message: 'core is framework- and runtime-agnostic.' },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        ...['window', 'document', 'navigator', 'localStorage', 'indexedDB', 'fetch', 'XMLHttpRequest', 'location'].map((name) => ({
          name,
          message: 'Access the platform through a port (packages/core/src/ports).',
        })),
      ],
    },
  },
  {
    // Domain layer must not depend on application layer.
    files: ['packages/core/src/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: ['**/application/**', '**/ports/**'], message: 'domain is the innermost layer.' }] },
      ],
    },
  },
  {
    files: ['packages/platform-web/src/**/*.ts'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['**/test/**/*.ts', 'firebase/tests/**/*.ts'],
    languageOptions: { globals: globals.node },
    rules: { '@typescript-eslint/no-non-null-assertion': 'off', '@typescript-eslint/no-explicit-any': 'off' },
  },
);
