/**
 * Domain error taxonomy. Services throw these; the single error-handling middleware
 * maps them to consistent HTTP responses. Never leak stack traces to clients.
 */
export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'EVENT_NOT_FOUND'
  | 'BOOKING_NOT_FOUND'
  | 'CONFLICT'
  | 'EVENT_CODE_EXISTS'
  | 'EVENT_ARCHIVED'
  | 'CAPACITY_BELOW_BOOKED'
  | 'CAPACITY_CHANGED'
  | 'EMAIL_ALREADY_EXISTS'
  | 'EVENT_ALREADY_STARTED'
  | 'SOLD_OUT'
  | 'ALREADY_CANCELLED'
  | 'INVALID_CREDENTIALS'
  | 'INVALID_JSON'
  | 'RATE_LIMITED'
  | 'SERVICE_UNAVAILABLE'
  | 'ROUTE_NOT_FOUND'
  | 'INTERNAL_ERROR';

export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown
  ) {
    super(message);
    this.name = new.target.name;
  }
}

/** 422 — request is syntactically fine but fails validation (field details attached). */
export class ValidationError extends AppError {
  constructor(message = 'Invalid request', details?: unknown) {
    super(422, 'VALIDATION_ERROR', message, details);
  }
}

/** 401 — missing/invalid credentials. */
export class UnauthorizedError extends AppError {
  constructor(message = 'Missing or invalid authentication token') {
    super(401, 'UNAUTHORIZED', message);
  }
}

/** 403 — authenticated but not allowed (e.g. non-admin on an admin route). */
export class ForbiddenError extends AppError {
  constructor(message = 'You do not have permission to perform this action') {
    super(403, 'FORBIDDEN', message);
  }
}

/** 404 — resource does not exist. */
export class NotFoundError extends AppError {
  constructor(message = 'Resource not found', code: ErrorCode = 'NOT_FOUND') {
    super(404, code, message);
  }
}

/** 409 — the request conflicts with current state or a uniqueness rule. */
export class ConflictError extends AppError {
  constructor(message = 'Conflict', code: ErrorCode = 'CONFLICT', details?: unknown) {
    super(409, code, message, details);
  }
}

/** 409 — an archived event remains in history but cannot be changed or booked. */
export function archivedEventError(): ConflictError {
  return new ConflictError('Archived events cannot be changed or booked', 'EVENT_ARCHIVED');
}

/** 503 — a required external service is not configured or temporarily unavailable. */
export class ServiceUnavailableError extends AppError {
  constructor(message = 'This service is temporarily unavailable') {
    super(503, 'SERVICE_UNAVAILABLE', message);
  }
}
