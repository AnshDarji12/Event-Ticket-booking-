/**
 * Vitest global setup: recreates the test PostgreSQL database schema once per run.
 */
import { execSync } from 'node:child_process';
import { TEST_ENV } from './test-env';

export default function globalSetup(): void {
  Object.assign(process.env, TEST_ENV);

  execSync('npx prisma db push --force-reset --skip-generate', {
    stdio: 'inherit',
    env: process.env
  });
}
