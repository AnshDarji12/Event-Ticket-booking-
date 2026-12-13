import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import type { AssistantController } from '../controllers/assistant.controller';
import { authenticate } from '../middlewares/authenticate';
import { validate } from '../middlewares/validate';
import { assistantChatSchema } from '../../schemas/assistant.schema';

export function buildAssistantRoutes(controller: AssistantController): Router {
  const router = Router();
  router.post(
    '/chat',
    authenticate,
    rateLimit({
      windowMs: 60_000,
      limit: 12,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        success: false,
        error: { code: 'RATE_LIMITED', message: 'Too many assistant requests — please try again shortly' }
      }
    }),
    validate({ body: assistantChatSchema }),
    controller.chat
  );
  return router;
}
