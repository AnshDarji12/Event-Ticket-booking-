/**
 * Single source of truth for test environment values.
 * Applied in vitest.config.ts (test.env), global-setup.ts (for prisma db push)
 * and setup.ts (before any module import reads env.ts).
 */
export const TEST_ENV = {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://event:event@localhost:5432/event_ticket_booking_test',
  JWT_SECRET: 'test-jwt-secret-0123456789abcdef0123456789abcdef',
  JWT_EXPIRES_IN: '1h',
  BCRYPT_ROUNDS: '4',
  CORS_ORIGIN: '*',
  LOG_LEVEL: 'error',
  GEMINI_API_KEY: '',
  GEMINI_MODEL: 'gemini-3.8-flash',
  RATE_LIMIT_WINDOW_MINUTES: '15',
  RATE_LIMIT_MAX: '100000'
} as const;
