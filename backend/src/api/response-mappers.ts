/**
 * Response mappers — the single place where domain objects are shaped into API JSON.
 * Money leaves the domain as decimal numbers (cents / 100); hashes never leave.
 */
import type { Booking, BookingWithEvent, Event, PublicUser } from '../domain/ports';

/** The service layer already strips the hash — responses take PublicUser as-is. */
export function toUserResponse(user: PublicUser): PublicUser {
  return user;
}

export function toEventResponse(event: Event): Record<string, unknown> {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startAt: event.startAt.toISOString(),
    price: event.priceCents / 100,
    seatsTotal: event.seatsTotal,
    seatsAvailable: event.seatsAvailable,
    isSoldOut: event.seatsAvailable <= 0,
    isPast: event.startAt.getTime() <= Date.now()
  };
}

export function toBookingResponse(booking: Booking): Record<string, unknown> {
  return {
    id: booking.id,
    userId: booking.userId,
    eventId: booking.eventId,
    tickets: booking.tickets,
    totalPrice: booking.totalPriceCents / 100,
    status: booking.status,
    bookedAt: booking.bookedAt.toISOString(),
    cancelledAt: booking.cancelledAt ? booking.cancelledAt.toISOString() : null
  };
}

export function toBookingWithEventResponse(booking: BookingWithEvent): Record<string, unknown> {
  return { ...toBookingResponse(booking), event: toEventResponse(booking.event) };
}
