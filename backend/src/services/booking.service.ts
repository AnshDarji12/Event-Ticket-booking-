/**
 * BookingService — booking business rules (TDD target). Spec rules enforced here:
 *  - Ticket count must be a whole number >= 1 (re-checked beyond the Zod schema).
 *  - Seats available must not change on an invalid request (atomic transaction in repo).
 *  - No past events: an event whose date/time has passed cannot be booked.
 *  - Booking record stores user, event, tickets, total price snapshot, timestamp, status.
 *  - Cancellation: only the owner, only before the event starts, never twice;
 *    cancelling returns the tickets to seats available.
 */
import {
  archivedEventError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError
} from '../domain/errors';
import type {
  Booking,
  BookingRepository,
  BookingWithEvent,
  Event,
  EventRepository
} from '../domain/ports';

export interface BookTicketsInput {
  tickets: number;
}

export interface BookResult {
  booking: Booking;
  event: Event;
}

export class BookingService {
  constructor(
    private readonly events: EventRepository,
    private readonly bookings: BookingRepository
  ) {}

  async book(userId: string, eventId: string, input: BookTicketsInput): Promise<BookResult> {
    // Domain invariant (defense in depth — the Zod schema already validates the shape).
    if (!Number.isInteger(input.tickets) || input.tickets < 1) {
      throw new ValidationError('The number of tickets must be a whole number of at least 1', [
        { field: 'tickets', message: 'must be a whole number of at least 1' }
      ]);
    }

    // Friendly pre-checks with precise error codes; the repository re-verifies them
    // atomically inside the booking transaction to survive concurrent requests.
    const event = await this.events.findById(eventId);
    if (!event) throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    if (event.archivedAt) throw archivedEventError();
    if (event.startAt.getTime() <= Date.now()) {
      throw new ConflictError(
        'This event has already started and can no longer be booked',
        'EVENT_ALREADY_STARTED'
      );
    }
    if (event.seatsAvailable < input.tickets) {
      throw new ConflictError(
        `Only ${event.seatsAvailable} seat(s) available, but ${input.tickets} were requested`,
        'SOLD_OUT'
      );
    }

    return this.bookings.bookWithSeatDecrement({
      eventId,
      userId,
      tickets: input.tickets
    });
  }

  async myBookings(userId: string): Promise<BookingWithEvent[]> {
    return this.bookings.listByUser(userId);
  }

  async cancel(userId: string, bookingId: string): Promise<BookResult> {
    const booking = await this.bookings.findById(bookingId);
    if (!booking) throw new NotFoundError('Booking not found', 'BOOKING_NOT_FOUND');
    if (booking.userId !== userId) {
      throw new ForbiddenError('You can only cancel your own bookings');
    }
    if (booking.status !== 'CONFIRMED') {
      throw new ConflictError(
        booking.status === 'CANCELLED'
          ? 'This booking has already been cancelled'
          : 'Only a confirmed booking can be cancelled',
        'ALREADY_CANCELLED'
      );
    }
    if (booking.event.startAt.getTime() <= Date.now()) {
      throw new ConflictError(
        'Bookings can only be cancelled before the event starts',
        'EVENT_ALREADY_STARTED'
      );
    }

    return this.bookings.cancel(bookingId);
  }
}
