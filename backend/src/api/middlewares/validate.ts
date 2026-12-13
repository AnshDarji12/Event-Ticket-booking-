/**
 * validate — boundary validation with Zod. Parses body/params/query once per route and
 * stores the parsed values on req.validated, so handlers work with clean, typed data.
 * Failures become a 422 VALIDATION_ERROR with per-field details ("a clear error").
 */
import type { NextFunction, Request, Response } from 'express';
import { ZodError, type ZodType } from 'zod';
import { ValidationError } from '../../domain/errors';

export interface ValidationSchemas {
  body?: ZodType;
  params?: ZodType;
  query?: ZodType;
}

export function validate(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const validated: NonNullable<Request['validated']> = {};
      if (schemas.body) validated.body = schemas.body.parse(req.body);
      if (schemas.params) validated.params = schemas.params.parse(req.params);
      if (schemas.query) validated.query = schemas.query.parse(req.query);
      req.validated = validated;
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        next(
          new ValidationError(
            'Request validation failed',
            err.issues.map((issue) => ({
              field: issue.path.join('.') || '(root)',
              message: issue.message
            }))
          )
        );
        return;
      }
      next(err);
    }
  };
}

/** Typed accessor for validated request parts (defaults to an empty object). */
export function getValidated<T>(req: Request, part: 'body' | 'params' | 'query'): T {
  return ((req.validated?.[part] ?? {}) as T) ?? ({} as T);
}
