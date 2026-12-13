/**
 * Zod DTOs for event endpoints (create / update / list / search / add-seats).
 * Query strings arrive as strings, so numeric/date fields use coercion.
 */
import { z } from 'zod';

export const CATEGORIES = ['CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE'] as const;

/** Accepts case-insensitive category input, e.g. "concert" -> "CONCERT". */
const categorySchema = z.preprocess(
  (v) => (typeof v === 'string' ? v.trim().toUpperCase() : v),
  z.enum(CATEGORIES)
);

/** Treats empty query params as "not provided". */
const optionalText = z.preprocess(
  (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
  z.string().trim().min(1).optional()
);

const optionalCategory = z.preprocess(
  (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
  z
    .preprocess((v) => (typeof v === 'string' ? v.trim().toUpperCase() : v), z.enum(CATEGORIES))
    .optional()
);

const optionalDate = z.preprocess(
  (v) => (v === '' || v === undefined || v === null ? undefined : v),
  z.coerce.date().optional()
);

const optionalPrice = z.preprocess(
  (v) => (v === '' || v === undefined || v === null ? undefined : v),
  z.coerce
    .number()
    .nonnegative('price must be zero or positive')
    .max(1_000_000)
    .refine(twoDecimals, 'price must have at most 2 decimal places')
    .optional()
);

/** Money arrives as a decimal number (e.g. 49.99) and is converted to cents by services. */
export function twoDecimals(value: number): boolean {
  return Number.isFinite(value) && Math.abs(Math.round(value * 100) - value * 100) < 1e-6;
}

const priceSchema = z
  .number({ error: 'price must be a number' })
  .nonnegative('price must be zero or positive')
  .max(1_000_000)
  .refine(twoDecimals, 'price must have at most 2 decimal places');

export const createEventSchema = z.object({
  eventCode: z
    .string()
    .trim()
    .min(3, 'eventCode must be at least 3 characters')
    .max(20)
    .regex(/^[A-Za-z0-9_-]+$/, 'eventCode may only contain letters, digits, hyphen and underscore'),
  name: z.string().trim().min(3, 'name must be at least 3 characters').max(120),
  venue: z.string().trim().min(3, 'venue must be at least 3 characters').max(120),
  category: categorySchema,
  startAt: z.coerce.date(),
  price: priceSchema,
  seatsTotal: z
    .number({ error: 'seatsTotal must be a number' })
    .int('seatsTotal must be a whole number')
    .min(1, 'seatsTotal must be at least 1')
    .max(1_000_000)
});

export const updateEventSchema = createEventSchema.partial();

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});

export const searchQuerySchema = listQuerySchema.extend({
  name: optionalText,
  venue: optionalText,
  category: optionalCategory,
  from: optionalDate,
  to: optionalDate,
  minPrice: optionalPrice,
  maxPrice: optionalPrice
}).refine(
  (query) =>
    query.minPrice === undefined || query.maxPrice === undefined || query.minPrice <= query.maxPrice,
  {
    path: ['maxPrice'],
    message: 'maxPrice must be greater than or equal to minPrice'
  }
);

export const addSeatsSchema = z.object({
  seats: z
    .number({ error: 'seats must be a number' })
    .int('seats must be a whole number')
    .min(1, 'seats must be at least 1')
    .max(1_000_000)
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type SearchQuery = z.infer<typeof searchQuerySchema>;
export type ListQuery = z.infer<typeof listQuerySchema>;
