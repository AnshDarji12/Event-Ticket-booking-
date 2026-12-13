/**
 * authenticate — verifies the Bearer JWT and attaches the claims to req.user.
 * authorize(...roles) — role-based access control (e.g. admin-only event mutations).
 */
import type { NextFunction, Request, Response } from 'express';
import { verifyToken } from '../../lib/jwt';
import { ForbiddenError, UnauthorizedError } from '../../domain/errors';
import type { UserRole } from '../../domain/ports';

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    next(new UnauthorizedError('Missing Authorization header — send "Bearer <token>"'));
    return;
  }
  try {
    req.user = verifyToken(header.slice('Bearer '.length).trim());
  } catch {
    next(new UnauthorizedError('Invalid or expired token'));
    return;
  }
  next();
}

export function authorize(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError());
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(new ForbiddenError(`This action requires role: ${allowedRoles.join(' or ')}`));
      return;
    }
    next();
  };
}

/** Typed accessor for handlers that require an authenticated user. */
export function getAuthUser(req: Request): NonNullable<Request['user']> {
  if (!req.user) throw new UnauthorizedError();
  return req.user;
}
