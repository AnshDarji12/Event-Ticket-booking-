/**
 * Prisma implementation of the BookingRepository port.
 *
 * Booking/cancellation state changes and seat counts are written transactionally so
 * concurrent requests cannot oversell tickets or return seats more than once.
 */
import type { Booking as DbBooking, Event as DbEvent } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { archivedEventError, ConflictError, NotFoundError } from '../domain/errors';
import type { Booking, BookingRepository, BookingWithEvent, Event } from '../domain/ports';
import { toDomainBooking, toDomainEvent } from './mappers';

function toBookingWithEvent(bookingRow: DbBooking, eventRow: DbEvent): BookingWithEvent {
  return { ...toDomainBooking(bookingRow), event: toDomainEvent(eventRow) };
}

export class PrismaBookingRepository implements BookingRepository {
  async bookWithSeatDecrement(command: {
    eventId: string;
    userId: string;
    tickets: number;
  }): Promise<{ booking: Booking; event: Event }> {
    return prisma.$transaction(async (tx) => {
      const row = await tx.event.findUnique({ where: { id: command.eventId } });
      if (!row) throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
      if (row.archivedAt) throw archivedEventError();
      if (row.startAt.getTime() <= Date.now()) {
        throw new ConflictError(
          'This event has already started and can no longer be booked',
          'EVENT_ALREADY_STARTED'
        );
      }
      if (row.seatsAvailable < command.tickets) {
        throw new ConflictError(
          `Only ${row.seatsAvailable} seat(s) available, but ${command.tickets} were requested`,
          'SOLD_OUT'
        );
      }

      const decremented = await tx.event.updateMany({
        where: {
          id: command.eventId,
          archivedAt: null,
          seatsAvailable: { gte: command.tickets },
          startAt: { gt: new Date() }
        },
        data: { seatsAvailable: { decrement: command.tickets } }
      });
      if (decremented.count !== 1) {
        const latest = await tx.event.findUnique({
          where: { id: command.eventId },
          select: { archivedAt: true }
        });
        if (latest?.archivedAt) throw archivedEventError();
        throw new ConflictError('Seats changed while booking — please retry', 'SOLD_OUT');
      }

      const bookingRow = await tx.booking.create({
        data: {
          eventId: command.eventId,
          userId: command.userId,
          tickets: command.tickets,
          totalPriceCents: row.priceCents * command.tickets,
          status: 'CONFIRMED'
        }
      });

      return {
        booking: toDomainBooking(bookingRow),
        event: { ...toDomainEvent(row), seatsAvailable: row.seatsAvailable - command.tickets }
      };
    });
  }

  async findById(id: string): Promise<BookingWithEvent | null> {
    const row = await prisma.booking.findUnique({ where: { id }, include: { event: true } });
    return row ? toBookingWithEvent(row, row.event) : null;
  }

  async listByUser(userId: string): Promise<BookingWithEvent[]> {
    const rows = await prisma.booking.findMany({
      where: { userId },
      orderBy: { bookedAt: 'desc' },
      include: { event: true }
    });
    return rows.map((row) => toBookingWithEvent(row, row.event));
  }

  async cancel(bookingId: string): Promise<{ booking: Booking; event: Event }> {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { event: true }
      });
      if (!existing) throw new NotFoundError('Booking not found', 'BOOKING_NOT_FOUND');

      const flipped = await tx.booking.updateMany({
        where: { id: bookingId, status: 'CONFIRMED' },
        data: { status: 'CANCELLED', cancelledAt: new Date() }
      });
      if (flipped.count !== 1) {
        throw new ConflictError(
          'This booking has already been cancelled or is not confirmed',
          'ALREADY_CANCELLED'
        );
      }

      await tx.event.update({
        where: { id: existing.eventId },
        data: { seatsAvailable: { increment: existing.tickets } }
      });

      const bookingRow = await tx.booking.findUniqueOrThrow({
        where: { id: bookingId },
        include: { event: true }
      });
      return { booking: toDomainBooking(bookingRow), event: toDomainEvent(bookingRow.event) };
    });
  }
}
