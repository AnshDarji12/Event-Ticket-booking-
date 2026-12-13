/**
 * Express application factory (no listen here — server.ts owns the lifecycle and
 * integration tests import the app directly).
 *
 * Middleware order: security headers -> CORS -> rate limit -> JSON body parsing ->
 * request logging -> /api routes -> 404 -> error handler.
 */
import express, { type Express } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import { env } from './config/env';
import { logger } from './lib/logger';
import { buildApiRouter } from './api/routes';
import { errorHandler, notFoundHandler } from './api/middlewares/error-handlers';

function requestLogger(req: express.Request, res: express.Response, next: express.NextFunction): void {
  const start = Date.now();
  res.on('finish', () => {
    logger.info(
      { method: req.method, url: req.originalUrl, status: res.statusCode, durationMs: Date.now() - start },
      'request'
    );
  });
  next();
}

export function buildApp(): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN === '*' ? true : env.CORS_ORIGIN.split(',').map((o) => o.trim())
    })
  );
  app.use(
    rateLimit({
      windowMs: env.RATE_LIMIT_WINDOW_MINUTES * 60_000,
      limit: env.RATE_LIMIT_MAX,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        success: false,
        error: { code: 'RATE_LIMITED', message: 'Too many requests — please try again later' }
      }
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(requestLogger);

  app.use('/api', buildApiRouter());

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
