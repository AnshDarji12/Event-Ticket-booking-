/**
 * Single shared Prisma client instance (one connection pool per process).
 */
import { PrismaClient } from '@prisma/client';
import { env } from '../config/env';

export const prisma = new PrismaClient({
  log: env.NODE_ENV === 'production' ? ['error'] : ['error', 'warn']
});
