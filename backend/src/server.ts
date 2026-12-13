/**
 * Process entrypoint: starts the HTTP server and shuts down gracefully
 * (stop accepting connections -> close Prisma -> exit).
 */
import { buildApp } from './app';
import { env } from './config/env';
import { logger } from './lib/logger';
import { prisma } from './lib/prisma';

function main(): void {
  const app = buildApp();
  const server = app.listen(env.PORT, () => {
    logger.info(`API listening on http://localhost:${env.PORT}/api (env=${env.NODE_ENV})`);
  });
  const shutdown = (signal: string): void => {
    logger.info(`${signal} received — shutting down`);
    server.close(() => {
      void prisma.$disconnect().then(() => process.exit(0));
    });
    // Hard exit if connections refuse to drain.
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main();
