/**
 * Unit tests — BookingService business rules. These mirror the assessment rules one
 * to one; each test documents the rule it protects (TDD red-green-refactor targets).
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { BookingService } from '../../src/services/booking.service';
import { ForbiddenError, NotFoundError, ValidationError } from '../../src/domain/errors';
import { InMemoryBookingRepository, InMemoryEventRepository } from '../fakes/in-memory-repos';
import type { Event } from '../../src/domain/ports';

let events: InMemoryEventRepository;
let bookings: InMemoryBookingRepository;
let service: BookingService;
let futureEvent: Event;

beforeEach(() => {
  events = new InMemoryEventRepository();
  bookings = new InMemoryBookingRepository(events);
  service = new BookingService(events, bookings);
  futureEvent = {
    id: 'event-1',
    eventCode: 'EVT-001',
    name: 'Summer Rock Concert',
    venue: 'City Arena',
    category: 'CONCERT',
    startAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    priceCents: 2550, // 25.50
    seatsTotal: 10,
    seatsAvailable: 10,
    archivedAt: null,
    createdAt: new Date(),
    updatedAt: new Date()
  };
  events.seed(futureEvent);
});

describe('BookingService.book — happy path', () => {
  it('confirms tickets, snapshots the total price and decrements seats', async () => {
    const { booking, event } = await service.book('user-1', 'event-1', { tickets: 3 });

    expect(booking.tickets).toBe(3);
    expect(booking.totalPriceCents).toBe(2550 * 3); // price at booking time * tickets
    expect(booking.status).toBe('CONFIRMED');
    expect(booking.userId).toBe('user-1');
    expect(booking.eventId).toBe('event-1');
    expect(event.seatsAvailable).toBe(7);
  });
});

describe('BookingService.book — ticket count rule', () => {
  it('rejects 0, negative and non-integer ticket counts and leaves seats unchanged', async () => {
    for (const tickets of [0, -2, 2.5]) {
      await expect(service.book('user-1', 'event-1', { tickets })).rejects.toBeInstanceOf(
        ValidationError
      );
    }
    expect((await events.findById('event-1'))?.seatsAvailable).toBe(10);
  });

  it('rejects booking more tickets than seats available (rule: ticket count) without changing seats', async () => {
    await expect(service.book('user-1', 'event-1', { tickets: 11 })).rejects.toMatchObject({
      code: 'SOLD_OUT',
      statusCode: 409
    });
    expect((await events.findById('event-1'))?.seatsAvailable).toBe(10);
  });
});

describe('BookingService.book — no past events rule', () => {
  it('rejects booking an archived event', async () => {
    events.seed({ ...futureEvent, archivedAt: new Date() });
    await expect(service.book('user-1', 'event-1', { tickets: 1 })).rejects.toMatchObject({
      code: 'EVENT_ARCHIVED',
      statusCode: 409
    });
    expect((await events.findById('event-1'))?.seatsAvailable).toBe(10);
  });

  it('rejects booking an event whose date/time has already passed', async () => {
    events.seed({ ...futureEvent, id: 'event-past', startAt: new Date(Date.now() - 5000) });
    await expect(service.book('user-1', 'event-past', { tickets: 2 })).rejects.toMatchObject({
      code: 'EVENT_ALREADY_STARTED',
      statusCode: 409
    });
    expect((await events.findById('event-past'))?.seatsAvailable).toBe(10);
  });

  it('rejects booking an unknown event with EVENT_NOT_FOUND', async () => {
    await expect(service.book('user-1', 'no-such-event', { tickets: 2 })).rejects.toBeInstanceOf(
      NotFoundError
    );
  });
});

describe('BookingService.cancel', () => {
  it('lets the owner cancel before the event starts and returns the tickets (rule: cancellation)', async () => {
    const { booking } = await service.book('user-1', 'event-1', { tickets: 4 });
    const result = await service.cancel('user-1', booking.id);

    expect(result.booking.status).toBe('CANCELLED');
    expect(result.booking.cancelledAt).toBeTruthy();
    expect(result.event.seatsAvailable).toBe(10);
  });

  it('forbids cancelling somebody else’s booking', async () => {
    const { booking } = await service.book('user-1', 'event-1', { tickets: 2 });
    await expect(service.cancel('user-2', booking.id)).rejects.toBeInstanceOf(ForbiddenError);
    expect((await events.findById('event-1'))?.seatsAvailable).toBe(8);
  });

  it('refuses to cancel the same booking twice (rule: cannot be cancelled twice)', async () => {
    const { booking } = await service.book('user-1', 'event-1', { tickets: 2 });
    await service.cancel('user-1', booking.id);
    await expect(service.cancel('user-1', booking.id)).rejects.toMatchObject({
      code: 'ALREADY_CANCELLED',
      statusCode: 409
    });
    expect((await events.findById('event-1'))?.seatsAvailable).toBe(10);
  });

  it('refuses cancellation once the event has started (rule: only before the event starts)', async () => {
    const { booking } = await service.book('user-1', 'event-1', { tickets: 2 });
    events.seed({ ...futureEvent, startAt: new Date(Date.now() - 1000) });
    await expect(service.cancel('user-1', booking.id)).rejects.toMatchObject({
      code: 'EVENT_ALREADY_STARTED'
    });
  });

  it('fails with BOOKING_NOT_FOUND for an unknown booking', async () => {
    await expect(service.cancel('user-1', 'missing-booking')).rejects.toMatchObject({
      code: 'BOOKING_NOT_FOUND'
    });
  });
});

describe('BookingService.myBookings', () => {
  it('lists only the logged-in user’s bookings, with the event attached', async () => {
    await service.book('user-1', 'event-1', { tickets: 2 });
    await service.book('user-1', 'event-1', { tickets: 1 });
    await service.book('user-2', 'event-1', { tickets: 3 });

    const mine = await service.myBookings('user-1');
    expect(mine).toHaveLength(2);
    expect(mine.every((b) => b.userId === 'user-1')).toBe(true);
    expect(mine[0]?.event.eventCode).toBe('EVT-001');
  });
});
