import { defineConfig } from 'vitest/config';
import { TEST_ENV } from './tests/test-env';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
    env: { ...TEST_ENV },
    testTimeout: 20000
  }
});
