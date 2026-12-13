/**
 * JWT issuing/verifying abstraction + the concrete jsonwebtoken implementation.
 * Tokens are stateless and carry { sub, email, role }; the role claim is what the
 * RBAC middleware reads. Trade-off (documented in ARCHITECTURE.md): role changes or
 * user deletion take effect when the token expires, not immediately.
 */
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import type { TokenIssuer, UserRole } from '../domain/ports';

export interface JwtClaims {
  sub: string;
  email: string;
  role: UserRole;
}

export class JwtTokenIssuer implements TokenIssuer {
  issue(user: { id: string; email: string; role: UserRole }): string {
    return jwt.sign({ email: user.email, role: user.role }, env.JWT_SECRET, {
      subject: user.id,
      expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
      issuer: 'event-ticket-booking'
    });
  }
}

export function verifyToken(token: string): JwtClaims {
  const payload = jwt.verify(token, env.JWT_SECRET, { issuer: 'event-ticket-booking' });
  if (
    typeof payload === 'string' ||
    !payload.sub ||
    typeof payload.email !== 'string' ||
    (payload.role !== 'USER' && payload.role !== 'ADMIN')
  ) {
    throw new jwt.JsonWebTokenError('malformed token payload');
  }
  return { sub: payload.sub, email: payload.email, role: payload.role };
}
