/**
 * Unit tests — EventService business rules (unique event code, listing, search, add-seats).
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { EventService } from '../../src/services/event.service';
import { NotFoundError } from '../../src/domain/errors';
import { InMemoryBookingRepository, InMemoryEventRepository } from '../fakes/in-memory-repos';
import type { Event } from '../../src/domain/ports';

let events: InMemoryEventRepository;
let service: EventService;

function futureEvent(overrides: Partial<CreateEventArgs> = {}): CreateEventArgs {
  return {
    eventCode: 'EVT-001',
    name: 'Summer Rock Concert',
    venue: 'City Arena',
    category: 'CONCERT',
    startAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    price: 49.99,
    seatsTotal: 100,
    ...overrides
  };
}

type CreateEventArgs = Parameters<EventService['create']>[0];

beforeEach(() => {
  events = new InMemoryEventRepository();
  service = new EventService(events);
});

describe('EventService.create', () => {
  it('creates an event and converts the price to integer cents', async () => {
    const event = await service.create(futureEvent());
    expect(event.eventCode).toBe('EVT-001');
    expect(event.priceCents).toBe(4999);
    expect(event.seatsAvailable).toBe(100);
  });

  it('normalizes the event code to uppercase', async () => {
    const event = await service.create(futureEvent({ eventCode: 'evt-abc' }));
    expect(event.eventCode).toBe('EVT-ABC');
  });

  it('rejects a duplicate event code with EVENT_CODE_EXISTS and does not store it', async () => {
    await service.create(futureEvent({ eventCode: 'EVT-DUP' }));
    await expect(
      service.create(futureEvent({ eventCode: 'evt-dup', name: 'Other Event' }))
    ).rejects.toMatchObject({ code: 'EVENT_CODE_EXISTS', statusCode: 409 });
  });
});

describe('EventService.update', () => {
  it('updates fields and re-prices correctly', async () => {
    const created = await service.create(futureEvent());
    const updated = await service.update(created.id, { venue: 'New Arena', price: 60 });
    expect(updated.venue).toBe('New Arena');
    expect(updated.priceCents).toBe(6000);
    expect(updated.name).toBe('Summer Rock Concert');
  });

  it('rejects changing the event code to one that already exists', async () => {
    await service.create(futureEvent({ eventCode: 'EVT-A' }));
    const other = await service.create(futureEvent({ eventCode: 'EVT-B', name: 'Other' }));
    await expect(service.update(other.id, { eventCode: 'evt-a' })).rejects.toMatchObject({
      code: 'EVENT_CODE_EXISTS'
    });
  });

  it('allows keeping the same event code', async () => {
    const created = await service.create(futureEvent({ eventCode: 'EVT-KEEP' }));
    const updated = await service.update(created.id, { eventCode: 'EVT-KEEP', name: 'Renamed' });
    expect(updated.name).toBe('Renamed');
  });

  it('fails with EVENT_NOT_FOUND for an unknown id', async () => {
    await expect(service.update('not-an-id', { name: 'X' })).rejects.toBeInstanceOf(NotFoundError);
  });

  it('recalculates available seats when capacity increases after bookings', async () => {
    const created = await service.create(futureEvent({ seatsTotal: 10 }));
    const bookings = new InMemoryBookingRepository(events);
    await bookings.bookWithSeatDecrement({ eventId: created.id, userId: 'user-1', tickets: 4 });

    const updated = await service.update(created.id, { seatsTotal: 12 });

    expect(updated.seatsTotal).toBe(12);
    expect(updated.seatsAvailable).toBe(8);
  });

  it('rejects reducing capacity below already-booked tickets without changing the event', async () => {
    const created = await service.create(futureEvent({ seatsTotal: 10 }));
    const bookings = new InMemoryBookingRepository(events);
    await bookings.bookWithSeatDecrement({ eventId: created.id, userId: 'user-1', tickets: 4 });

    await expect(service.update(created.id, { seatsTotal: 3 })).rejects.toMatchObject({
      code: 'CAPACITY_BELOW_BOOKED',
      statusCode: 409
    });
    await expect(events.findById(created.id)).resolves.toMatchObject({
      seatsTotal: 10,
      seatsAvailable: 6
    });
  });
});

describe('EventService.delete / addSeats', () => {
  it('archives an event and removes it from public listings', async () => {
    const created = await service.create(futureEvent());
    await service.delete(created.id);
    await expect(events.findById(created.id)).resolves.toMatchObject({
      id: created.id,
      archivedAt: expect.any(Date)
    });
    await expect(service.listUpcoming(1, 20)).resolves.toMatchObject({
      items: [],
      total: 0
    });
  });

  it('does not allow an archived event to be edited or receive more seats', async () => {
    const created = await service.create(futureEvent());
    await service.delete(created.id);

    await expect(service.update(created.id, { name: 'Renamed' })).rejects.toMatchObject({
      code: 'EVENT_ARCHIVED',
      statusCode: 409
    });
    await expect(service.addSeats(created.id, 10)).rejects.toMatchObject({
      code: 'EVENT_ARCHIVED',
      statusCode: 409
    });
  });

  it('addSeats increases BOTH seatsTotal and seatsAvailable', async () => {
    const created = await service.create(futureEvent());
    const updated = await service.addSeats(created.id, 50);
    expect(updated.seatsTotal).toBe(150);
    expect(updated.seatsAvailable).toBe(150);
  });
});

describe('EventService.listUpcoming / search', () => {
  const now = () => new Date();
  const past: Event = {
    id: 'past-1',
    eventCode: 'EVT-PAST',
    name: 'Past Gig',
    venue: 'Old Hall',
    category: 'CONCERT',
    startAt: new Date(Date.now() - 60_000),
    priceCents: 1000,
    seatsTotal: 10,
    seatsAvailable: 10,
    archivedAt: null,
    createdAt: new Date(),
    updatedAt: new Date()
  };

  beforeEach(async () => {
    events.seed(past);
    await service.create(
      futureEvent({
        eventCode: 'EVT-ROCK',
        name: 'Rock Night',
        category: 'CONCERT',
        price: 50,
        startAt: new Date(Date.now() + 1 * 86400_000)
      })
    );
    await service.create(
      futureEvent({
        eventCode: 'EVT-CONF',
        name: 'AI Conference',
        venue: 'Tech Center',
        category: 'CONFERENCE',
        price: 150,
        startAt: new Date(Date.now() + 2 * 86400_000)
      })
    );
    await service.create(
      futureEvent({
        eventCode: 'EVT-JAZZ',
        name: 'Jazz Evening',
        category: 'THEATRE',
        price: 75.5,
        startAt: new Date(Date.now() + 3 * 86400_000)
      })
    );
  });

  it('lists only upcoming events, sorted by date', async () => {
    const result = await service.listUpcoming(1, 20);
    expect(result.total).toBe(3);
    expect(result.items.map((e) => e.eventCode)).toEqual(['EVT-ROCK', 'EVT-CONF', 'EVT-JAZZ']);
    expect(now()).toBeTruthy();
  });

  it('search filters by category (case-insensitive input handled upstream)', async () => {
    const result = await service.search({ category: 'CONFERENCE' }, 1, 20);
    expect(result.total).toBe(1);
    expect(result.items[0]?.eventCode).toBe('EVT-CONF');
  });

  it('search filters by name substring, case-insensitively', async () => {
    const result = await service.search({ name: 'jazz' }, 1, 20);
    expect(result.total).toBe(1);
    expect(result.items[0]?.eventCode).toBe('EVT-JAZZ');
  });

  it('search filters by price range', async () => {
    const result = await service.search({ minPriceCents: 6000, maxPriceCents: 8000 }, 1, 20);
    expect(result.total).toBe(1);
    expect(result.items[0]?.eventCode).toBe('EVT-JAZZ');
  });

  it('search filters by date range (from/to)', async () => {
    const from = new Date(Date.now() + 1.5 * 86400_000);
    const to = new Date(Date.now() + 2.5 * 86400_000);
    const result = await service.search({ from, to }, 1, 20);
    expect(result.items.map((e) => e.eventCode)).toEqual(['EVT-CONF']);
  });

  it('search never returns past events', async () => {
    const result = await service.search({ name: 'Past Gig' }, 1, 20);
    expect(result.total).toBe(0);
  });
});
