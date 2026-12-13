/**
 * Route factories. Each route declares its middleware chain explicitly, e.g.
 *   authenticate -> authorize('ADMIN') -> validate(schema) -> controller
 * so the access policy of every endpoint is visible at a glance.
 */
import { Router } from 'express';
import type { AuthController } from '../controllers/auth.controller';
import { registerSchema, loginSchema } from '../../schemas/auth.schema';
import { validate } from '../middlewares/validate';

export function buildAuthRoutes(controller: AuthController): Router {
  const router = Router();
  router.post('/register', validate({ body: registerSchema }), controller.register);
  router.post('/login', validate({ body: loginSchema }), controller.login);
  return router;
}
