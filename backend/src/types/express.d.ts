/**
 * Global request augmentation so middlewares can attach the authenticated user
 * and the Zod-validated request parts. Typed access goes through the helpers in
 * authenticate.ts / validate.ts.
 */
import type { JwtClaims } from '../lib/jwt';

declare global {
  namespace Express {
    interface Request {
      user?: JwtClaims;
      validated?: {
        body?: unknown;
        params?: unknown;
        query?: unknown;
      };
    }
  }
}

export {};
