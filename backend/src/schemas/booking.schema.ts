/**
 * Zod DTOs for booking endpoints.
 * The ticket-count business rule ("whole number of at least 1") is enforced here AND
 * re-checked in the booking service — validation at the boundary plus a domain invariant.
 */
import { z } from 'zod';

export const idParamSchema = z.object({
  id: z.string().uuid('id must be a valid UUID')
});

export const bookTicketsSchema = z.object({
  tickets: z
    .number({ error: 'tickets must be a number' })
    .int('tickets must be a whole number')
    .min(1, 'tickets must be at least 1')
    .max(1_000_000)
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
