/**
 * Per-file setup: applies the test environment BEFORE any app module is imported
 * (config/env.ts parses process.env at import time).
 */
import { TEST_ENV } from './test-env';

Object.assign(process.env, TEST_ENV);
