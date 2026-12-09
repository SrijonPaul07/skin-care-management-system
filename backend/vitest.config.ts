import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // Tests share one database, so run files one at a time.
    fileParallelism: false,
    globalSetup: ['./tests/globalSetup.ts'],
    testTimeout: 20000,
    hookTimeout: 60000,
    env: { NODE_ENV: 'test', ASSISTANT_PROVIDER: 'builtin' },
  },
});
