/**
 * EventService — event lifecycle business rules (TDD target).
 * Enforces the "unique event code" rule for create AND update, and translates
 * decimal prices to integer cents once, at the boundary.
 */
import { archivedEventError, ConflictError, NotFoundError } from '../domain/errors';
import type {
  Event,
  EventRepository,
  EventSearchCriteria,
  PagedEvents,
  UpdateEventData
} from '../domain/ports';

export interface CreateEventInput {
  eventCode: string;
  name: string;
  venue: string;
  category: Event['category'];
  startAt: Date;
  price: number; // decimal, e.g. 49.99
  seatsTotal: number;
}

export interface UpdateEventInput {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: Event['category'];
  startAt?: Date;
  price?: number;
  seatsTotal?: number;
}

export function toCents(price: number): number {
  return Math.round(price * 100);
}

export class EventService {
  constructor(private readonly events: EventRepository) {}

  async create(input: CreateEventInput): Promise<Event> {
    const eventCode = input.eventCode.trim().toUpperCase();
    const existing = await this.events.findByCode(eventCode);
    if (existing) {
      throw new ConflictError(
        `Event code "${eventCode}" is already used by another event`,
        'EVENT_CODE_EXISTS'
      );
    }
    return this.events.create({
      eventCode,
      name: input.name,
      venue: input.venue,
      category: input.category,
      startAt: input.startAt,
      priceCents: toCents(input.price),
      seatsTotal: input.seatsTotal
    });
  }

  async update(id: string, input: UpdateEventInput): Promise<Event> {
    const event = await this.events.findById(id);
    if (!event) throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    if (event.archivedAt) throw archivedEventError();

    const { price, ...rest } = input;
    const data: UpdateEventData = { ...rest };
    if (input.eventCode) {
      const eventCode = input.eventCode.trim().toUpperCase();
      if (eventCode !== event.eventCode) {
        const clash = await this.events.findByCode(eventCode);
        if (clash) {
          throw new ConflictError(
            `Event code "${eventCode}" is already used by another event`,
            'EVENT_CODE_EXISTS'
          );
        }
      }
      data.eventCode = eventCode;
    }
    if (price !== undefined) data.priceCents = toCents(price);

    return this.events.update(id, data);
  }

  async delete(id: string): Promise<void> {
    const event = await this.events.findById(id);
    if (!event) throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    if (event.archivedAt) return;
    await this.events.archive(id);
  }

  /** Only upcoming events are listed (the public dashboard view). */
  async listUpcoming(page: number, limit: number): Promise<PagedEvents> {
    return this.events.listUpcoming({ now: new Date(), page, limit });
  }

  /** Search always operates on upcoming events (browsing context), with the given filters. */
  async search(criteria: EventSearchCriteria, page: number, limit: number): Promise<PagedEvents> {
    return this.events.search(criteria, { now: new Date(), page, limit });
  }

  async addSeats(id: string, seats: number): Promise<Event> {
    const event = await this.events.findById(id);
    if (!event) throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    if (event.archivedAt) throw archivedEventError();
    return this.events.addSeats(id, seats);
  }
}
