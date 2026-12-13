/**
 * API root: mounts the domain routers under /api and exposes a health probe.
 */
import { Router } from 'express';
import { buildControllers } from '../../container';
import { buildAuthRoutes } from './auth.routes';
import { buildEventRoutes } from './event.routes';
import { buildBookingRoutes } from './booking.routes';
import { buildAssistantRoutes } from './assistant.routes';

export function buildApiRouter(): Router {
  const controllers = buildControllers();
  const api = Router();

  api.get('/health', (_req, res) => {
    res.status(200).json({ success: true, data: { status: 'ok', uptimeSeconds: process.uptime() } });
  });

  api.use('/auth', buildAuthRoutes(controllers.auth));
  api.use('/events', buildEventRoutes(controllers.event, controllers.booking));
  api.use('/bookings', buildBookingRoutes(controllers.booking));
  api.use('/assistant', buildAssistantRoutes(controllers.assistant));
  return api;
}
