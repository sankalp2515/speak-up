import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/**/test/**/*.test.ts', 'functions/test/**/*.test.ts'],
    environment: 'node',
    benchmark: { include: ['packages/**/bench/**/*.bench.ts'] },
    coverage: {
      provider: 'v8',
      // The domain + application layer holds the product logic and must stay well tested.
      // Adapters are thin SDK wrappers; they're covered by adapter tests and the rules suite instead.
      include: ['packages/core/src/**'],
      exclude: ['**/*.d.ts', 'packages/core/src/index.ts'],
      reporter: ['text-summary', 'html', 'json-summary'],
      thresholds: { statements: 85, branches: 80, functions: 80, lines: 85 },
    },
  },
});
