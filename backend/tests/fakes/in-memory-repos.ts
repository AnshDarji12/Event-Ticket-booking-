/**
 * In-memory fakes implementing the domain ports — used by unit tests so the business
 * rules run with zero I/O. The booking/cancel fakes mirror the Prisma repository's
 * atomic semantics (conditional decrement / conditional status flip).
 */
import { randomUUID } from 'node:crypto';
import { archivedEventError, ConflictError, NotFoundError } from '../../src/domain/errors';
import type {
  Booking,
  BookingRepository,
  BookingWithEvent,
  CreateEventData,
  Event,
  EventRepository,
  EventSearchCriteria,
  ListUpcomingOptions,
  PasswordHasher,
  PagedEvents,
  TokenIssuer,
  UpdateEventData,
  User,
  UserRepository
} from '../../src/domain/ports';

export class InMemoryUserRepository implements UserRepository {
  private users = new Map<string, User>();

  async findByEmail(email: string): Promise<User | null> {
    return [...this.users.values()].find((u) => u.email === email.toLowerCase()) ?? null;
  }

  async findById(id: string): Promise<User | null> {
    return this.users.get(id) ?? null;
  }

  async create(data: {
    name: string;
    email: string;
    passwordHash: string;
    role: User['role'];
  }): Promise<User> {
    const now = new Date();
    const user: User = { id: randomUUID(), createdAt: now, updatedAt: now, ...data };
    this.users.set(user.id, user);
    return user;
  }
}

export class InMemoryEventRepository implements EventRepository {
  readonly store = new Map<string, Event>();

  async create(data: CreateEventData): Promise<Event> {
    const now = new Date();
    const event: Event = {
      id: randomUUID(),
      seatsAvailable: data.seatsTotal,
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
      ...data
    };
    this.store.set(event.id, event);
    return event;
  }

  async findById(id: string): Promise<Event | null> {
    return this.store.get(id) ?? null;
  }

  async findByCode(eventCode: string): Promise<Event | null> {
    return [...this.store.values()].find((e) => e.eventCode === eventCode) ?? null;
  }

  async update(id: string, data: UpdateEventData): Promise<Event> {
    const event = this.store.get(id);
    if (!event) throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    if (event.archivedAt) throw archivedEventError();
    const bookedTickets = event.seatsTotal - event.seatsAvailable;
    if (data.seatsTotal !== undefined && data.seatsTotal < bookedTickets) {
      throw new ConflictError(
        `Capacity cannot be lower than the ${bookedTickets} already-booked ticket(s)`,
        'CAPACITY_BELOW_BOOKED'
      );
    }
    const updated: Event = {
      ...event,
      ...data,
      ...(data.seatsTotal !== undefined ? { seatsAvailable: data.seatsTotal - bookedTickets } : {}),
      updatedAt: new Date()
    };
    this.store.set(id, updated);
    return updated;
  }

  async archive(id: string): Promise<void> {
    const event = this.store.get(id);
    if (!event) throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    if (!event.archivedAt) this.store.set(id, { ...event, archivedAt: new Date() });
  }

  async listUpcoming({ now, page, limit }: ListUpcomingOptions): Promise<PagedEvents> {
    const items = [...this.store.values()]
      .filter((e) => e.startAt.getTime() > now.getTime())
      .filter((e) => !e.archivedAt)
      .sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
    return {
      items: items.slice((page - 1) * limit, page * limit),
      total: items.length,
      page,
      limit
    };
  }

  async search(
    criteria: EventSearchCriteria,
    { now, page, limit }: ListUpcomingOptions
  ): Promise<PagedEvents> {
    const from = criteria.from?.getTime();
    const to = criteria.to?.getTime();
    const items = [...this.store.values()]
      .filter((e) => e.startAt.getTime() > now.getTime())
      .filter((e) => !e.archivedAt)
      .filter((e) =>
        criteria.name ? e.name.toLowerCase().includes(criteria.name.toLowerCase()) : true
      )
      .filter((e) =>
        criteria.venue ? e.venue.toLowerCase().includes(criteria.venue.toLowerCase()) : true
      )
      .filter((e) => (criteria.category ? e.category === criteria.category : true))
      .filter((e) => (from !== undefined ? e.startAt.getTime() >= from : true))
      .filter((e) => (to !== undefined ? e.startAt.getTime() <= to : true))
      .filter((e) =>
        criteria.minPriceCents !== undefined ? e.priceCents >= criteria.minPriceCents : true
      )
      .filter((e) =>
        criteria.maxPriceCents !== undefined ? e.priceCents <= criteria.maxPriceCents : true
      )
      .sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
    return {
      items: items.slice((page - 1) * limit, page * limit),
      total: items.length,
      page,
      limit
    };
  }

  async addSeats(id: string, seats: number): Promise<Event> {
    const event = this.store.get(id);
    if (!event) throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    const updated: Event = {
      ...event,
      seatsTotal: event.seatsTotal + seats,
      seatsAvailable: event.seatsAvailable + seats,
      updatedAt: new Date()
    };
    this.store.set(id, updated);
    return updated;
  }

  /** Test helper: pre-seed an event with exact values. */
  seed(event: Event): void {
    this.store.set(event.id, event);
  }
}

export class InMemoryBookingRepository implements BookingRepository {
  private bookings = new Map<string, Booking>();

  constructor(private readonly events: InMemoryEventRepository) {}

  async bookWithSeatDecrement(command: {
    eventId: string;
    userId: string;
    tickets: number;
  }): Promise<{ booking: Booking; event: Event }> {
    const event = this.events.store.get(command.eventId);
    if (!event) throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    if (event.archivedAt) throw archivedEventError();
    if (event.startAt.getTime() <= Date.now()) {
      throw new ConflictError('Event already started', 'EVENT_ALREADY_STARTED');
    }
    if (event.seatsAvailable < command.tickets) {
      throw new ConflictError('Not enough seats', 'SOLD_OUT');
    }
    // Mirror the Prisma conditional decrement: single atomic mutation.
    event.seatsAvailable -= command.tickets;
    const booking: Booking = {
      id: randomUUID(),
      userId: command.userId,
      eventId: command.eventId,
      tickets: command.tickets,
      totalPriceCents: event.priceCents * command.tickets,
      status: 'CONFIRMED',
      bookedAt: new Date(),
      cancelledAt: null
    };
    this.bookings.set(booking.id, booking);
    return { booking, event };
  }

  async findById(id: string): Promise<BookingWithEvent | null> {
    const booking = this.bookings.get(id);
    if (!booking) return null;
    const event = this.events.store.get(booking.eventId);
    if (!event) return null;
    return { ...booking, event };
  }

  async listByUser(userId: string): Promise<BookingWithEvent[]> {
    const result: BookingWithEvent[] = [];
    for (const booking of this.bookings.values()) {
      if (booking.userId !== userId) continue;
      const event = this.events.store.get(booking.eventId);
      if (event) result.push({ ...booking, event });
    }
    return result.sort((a, b) => b.bookedAt.getTime() - a.bookedAt.getTime());
  }

  async cancel(bookingId: string): Promise<{ booking: Booking; event: Event }> {
    const booking = this.bookings.get(bookingId);
    if (!booking) throw new NotFoundError('Booking not found', 'BOOKING_NOT_FOUND');
    if (booking.status !== 'CONFIRMED') {
      throw new ConflictError('Already cancelled', 'ALREADY_CANCELLED');
    }
    booking.status = 'CANCELLED';
    booking.cancelledAt = new Date();
    const event = this.events.store.get(booking.eventId);
    if (event) event.seatsAvailable += booking.tickets;
    return { booking, event: event as Event };
  }
}

export class FakePasswordHasher implements PasswordHasher {
  async hash(plain: string): Promise<string> {
    return `hashed:${plain}`;
  }

  async compare(plain: string, passwordHash: string): Promise<boolean> {
    return passwordHash === `hashed:${plain}`;
  }
}

export class FakeTokenIssuer implements TokenIssuer {
  issue(user: { id: string; email: string; role: User['role'] }): string {
    return `token:${user.id}:${user.role}`;
  }
}
