import { defineConfig } from 'vitest/config';
import { TEST_ENV } from './tests/test-env';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    globalSetup: ['tests/global-setup.ts'],
    setupFiles: ['tests/setup.ts'],
    env: { ...TEST_ENV },
    // All test files share one PostgreSQL database — run them sequentially.
    fileParallelism: false,
    testTimeout: 20000,
    hookTimeout: 30000,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      include: ['src/**'],
      exclude: ['src/server.ts', 'src/types/**']
    }
  }
});
