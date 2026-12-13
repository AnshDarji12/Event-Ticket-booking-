/**
 * Prisma implementation of the EventRepository port.
 *
 * Search is case-insensitive via the normalized nameLower/venueLower columns, which
 * uses normalized lowercase fields so name and venue searches remain case-insensitive.
 */
import type { Event as DbEvent } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { archivedEventError, ConflictError, NotFoundError } from '../domain/errors';
import type {
  CreateEventData,
  Event,
  EventCategory,
  EventRepository,
  EventSearchCriteria,
  ListUpcomingOptions,
  PagedEvents,
  UpdateEventData
} from '../domain/ports';

function toDomain(row: DbEvent): Event {
  return {
    id: row.id,
    eventCode: row.eventCode,
    name: row.name,
    venue: row.venue,
    category: row.category as EventCategory,
    startAt: row.startAt,
    priceCents: row.priceCents,
    seatsTotal: row.seatsTotal,
    seatsAvailable: row.seatsAvailable,
    archivedAt: row.archivedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
}

export class PrismaEventRepository implements EventRepository {
  async create(data: CreateEventData): Promise<Event> {
    const row = await prisma.event.create({
      data: {
        ...data,
        seatsAvailable: data.seatsTotal,
        nameLower: data.name.toLowerCase(),
        venueLower: data.venue.toLowerCase()
      }
    });
    return toDomain(row);
  }

  async findById(id: string): Promise<Event | null> {
    const row = await prisma.event.findUnique({ where: { id } });
    return row ? toDomain(row) : null;
  }

  async findByCode(eventCode: string): Promise<Event | null> {
    const row = await prisma.event.findUnique({ where: { eventCode } });
    return row ? toDomain(row) : null;
  }

  async update(id: string, data: UpdateEventData): Promise<Event> {
    return prisma.$transaction(async (tx) => {
      const current = await tx.event.findUnique({ where: { id } });
      if (!current) throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
      if (current.archivedAt) throw archivedEventError();

      const where: { id: string; archivedAt: null; seatsTotal?: number; seatsAvailable?: number } =
        {
          id,
          archivedAt: null
        };
      const updateData = {
        ...data,
        ...(data.name ? { nameLower: data.name.toLowerCase() } : {}),
        ...(data.venue ? { venueLower: data.venue.toLowerCase() } : {})
      };
      if (data.seatsTotal !== undefined) {
        const bookedTickets = current.seatsTotal - current.seatsAvailable;
        if (data.seatsTotal < bookedTickets) {
          throw new ConflictError(
            `Capacity cannot be lower than the ${bookedTickets} already-booked ticket(s)`,
            'CAPACITY_BELOW_BOOKED'
          );
        }
        where.seatsTotal = current.seatsTotal;
        where.seatsAvailable = current.seatsAvailable;
        Object.assign(updateData, { seatsAvailable: data.seatsTotal - bookedTickets });
      }

      const updated = await tx.event.updateMany({ where, data: updateData });
      if (updated.count !== 1) {
        const latest = await tx.event.findUnique({ where: { id } });
        if (!latest) throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
        if (latest.archivedAt) throw archivedEventError();
        throw new ConflictError(
          'Event inventory changed during the update; retry the request',
          'CAPACITY_CHANGED'
        );
      }

      const row = await tx.event.findUniqueOrThrow({ where: { id } });
      return toDomain(row);
    });
  }

  async archive(id: string): Promise<void> {
    const archived = await prisma.event.updateMany({
      where: { id, archivedAt: null },
      data: { archivedAt: new Date() }
    });
    if (archived.count === 1) return;
    const event = await prisma.event.findUnique({ where: { id }, select: { id: true } });
    if (!event) throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
  }

  async listUpcoming({ now, page, limit }: ListUpcomingOptions): Promise<PagedEvents> {
    const where = { startAt: { gt: now }, archivedAt: null };
    const [rows, total] = await prisma.$transaction([
      prisma.event.findMany({
        where,
        orderBy: { startAt: 'asc' },
        skip: (page - 1) * limit,
        take: limit
      }),
      prisma.event.count({ where })
    ]);
    return { items: rows.map(toDomain), total, page, limit };
  }

  async search(
    criteria: EventSearchCriteria,
    { now, page, limit }: ListUpcomingOptions
  ): Promise<PagedEvents> {
    const startAt: Record<string, unknown> = { gt: now };
    if (criteria.from) startAt.gte = criteria.from;
    if (criteria.to) startAt.lte = criteria.to;

    const priceCents: Record<string, unknown> = {};
    if (criteria.minPriceCents !== undefined) priceCents.gte = criteria.minPriceCents;
    if (criteria.maxPriceCents !== undefined) priceCents.lte = criteria.maxPriceCents;

    const where = {
      startAt,
      archivedAt: null,
      ...(criteria.name ? { nameLower: { contains: criteria.name.toLowerCase() } } : {}),
      ...(criteria.venue ? { venueLower: { contains: criteria.venue.toLowerCase() } } : {}),
      ...(criteria.category ? { category: criteria.category } : {}),
      ...(Object.keys(priceCents).length > 0 ? { priceCents } : {})
    };

    const [rows, total] = await prisma.$transaction([
      prisma.event.findMany({
        where,
        orderBy: { startAt: 'asc' },
        skip: (page - 1) * limit,
        take: limit
      }),
      prisma.event.count({ where })
    ]);
    return { items: rows.map(toDomain), total, page, limit };
  }

  async addSeats(id: string, seats: number): Promise<Event> {
    const updated = await prisma.event.updateMany({
      where: { id, archivedAt: null },
      data: {
        seatsTotal: { increment: seats },
        seatsAvailable: { increment: seats }
      }
    });
    if (updated.count !== 1) {
      const event = await prisma.event.findUnique({ where: { id } });
      if (!event) throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
      throw archivedEventError();
    }
    return toDomain(await prisma.event.findUniqueOrThrow({ where: { id } }));
  }
}
