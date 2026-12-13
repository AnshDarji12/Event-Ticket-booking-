/**
 * Shared row -> domain mappers used by the Prisma repositories.
 * DB string enums are narrowed with assertions; every write path validates through
 * Zod first, so the assertion is safe.
 */
import type { Booking as DbBooking, Event as DbEvent } from '@prisma/client';
import { BOOKING_STATUSES, EVENT_CATEGORIES } from '../domain/ports';
import type { Booking, BookingStatus, Event, EventCategory } from '../domain/ports';

function asCategory(value: string): EventCategory {
  const category = EVENT_CATEGORIES.find((c) => c === value);
  if (!category) throw new Error(`Unknown event category in DB: ${value}`);
  return category;
}

function asBookingStatus(value: string): BookingStatus {
  const status = BOOKING_STATUSES.find((s) => s === value);
  if (!status) throw new Error(`Unknown booking status in DB: ${value}`);
  return status;
}

export function toDomainEvent(row: DbEvent): Event {
  return {
    id: row.id,
    eventCode: row.eventCode,
    name: row.name,
    venue: row.venue,
    category: asCategory(row.category),
    startAt: row.startAt,
    priceCents: row.priceCents,
    seatsTotal: row.seatsTotal,
    seatsAvailable: row.seatsAvailable,
    archivedAt: row.archivedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
}

export function toDomainBooking(row: DbBooking): Booking {
  return {
    id: row.id,
    userId: row.userId,
    eventId: row.eventId,
    tickets: row.tickets,
    totalPriceCents: row.totalPriceCents,
    status: asBookingStatus(row.status),
    bookedAt: row.bookedAt,
    cancelledAt: row.cancelledAt
  };
}
