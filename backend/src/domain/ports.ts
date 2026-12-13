/**
 * Domain model + repository "ports" (hexagonal style).
 *
 * Services depend ONLY on these interfaces — never on Prisma. That keeps the business
 * rules unit-testable with plain in-memory fakes (DIP in SOLID) and lets the persistence
 * engine change without touching the service layer.
 *
 * Money: prices are integer cents everywhere in the domain (priceCents / totalPriceCents).
 */

export type UserRole = 'USER' | 'ADMIN';
export type EventCategory = 'CONCERT' | 'CONFERENCE' | 'SPORTS' | 'THEATRE';
export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export const EVENT_CATEGORIES: readonly EventCategory[] = [
  'CONCERT',
  'CONFERENCE',
  'SPORTS',
  'THEATRE'
];

export const BOOKING_STATUSES: readonly BookingStatus[] = ['CONFIRMED', 'CANCELLED'];

export interface User {
  id: string;
  name: string;
  email: string;
  /** bcrypt hash — never serialized to API responses (see toPublicUser). */
  passwordHash: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface Event {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  startAt: Date;
  priceCents: number;
  seatsTotal: number;
  seatsAvailable: number;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Booking {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPriceCents: number;
  status: BookingStatus;
  bookedAt: Date;
  cancelledAt: Date | null;
}

export interface BookingWithEvent extends Booking {
  event: Event;
}

// ---------------------------------------------------------------------------
// Ports (driven adapters)
// ---------------------------------------------------------------------------

export interface UserRepository {
  findByEmail(email: string): Promise<User | null>;
  findById(id: string): Promise<User | null>;
  create(data: {
    name: string;
    email: string;
    passwordHash: string;
    role: UserRole;
  }): Promise<User>;
}

export interface CreateEventData {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  startAt: Date;
  priceCents: number;
  seatsTotal: number;
}

export interface UpdateEventData {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: EventCategory;
  startAt?: Date;
  priceCents?: number;
  seatsTotal?: number;
}

export interface EventSearchCriteria {
  name?: string;
  venue?: string;
  category?: EventCategory;
  from?: Date;
  to?: Date;
  minPriceCents?: number;
  maxPriceCents?: number;
}

export interface ListUpcomingOptions {
  now: Date;
  page: number;
  limit: number;
}

export interface PagedEvents {
  items: Event[];
  total: number;
  page: number;
  limit: number;
}

export interface EventRepository {
  create(data: CreateEventData): Promise<Event>;
  findById(id: string): Promise<Event | null>;
  findByCode(eventCode: string): Promise<Event | null>;
  update(id: string, data: UpdateEventData): Promise<Event>;
  archive(id: string): Promise<void>;
  listUpcoming(options: ListUpcomingOptions): Promise<PagedEvents>;
  search(criteria: EventSearchCriteria, options: ListUpcomingOptions): Promise<PagedEvents>;
  /** Atomically adds seats to both seatsTotal and seatsAvailable. */
  addSeats(id: string, seats: number): Promise<Event>;
}

export interface BookSeatsCommand {
  eventId: string;
  userId: string;
  tickets: number;
}

export interface BookingRepository {
  /**
   * Atomically: conditional seat decrement + confirmed booking creation + totalPrice snapshot.
   * Throws the domain ConflictError/NotFoundError when the event is gone, already
   * started or sold out — the transaction guarantees "seats must not change" on failure.
   */
  bookWithSeatDecrement(command: BookSeatsCommand): Promise<{ booking: Booking; event: Event }>;
  findById(id: string): Promise<BookingWithEvent | null>;
  listByUser(userId: string): Promise<BookingWithEvent[]>;
  /**
   * Atomically marks a booking CANCELLED and returns its tickets to the event.
   * Throws ConflictError('ALREADY_CANCELLED') when racing a concurrent cancel.
   */
  cancel(bookingId: string): Promise<{ booking: Booking; event: Event }>;
}

// ---------------------------------------------------------------------------
// Security ports (driven adapters implemented in src/lib)
// ---------------------------------------------------------------------------

export interface PasswordHasher {
  hash(plain: string): Promise<string>;
  compare(plain: string, passwordHash: string): Promise<boolean>;
}

export interface TokenIssuer {
  issue(user: { id: string; email: string; role: UserRole }): string;
}

/** Maps a domain User to the shape that is safe to serialize to API clients. */
export function toPublicUser(user: User): PublicUser {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}
