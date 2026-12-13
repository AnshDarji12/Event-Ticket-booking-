/**
 * BookingController — thin HTTP adapter for the booking endpoints.
 * Handlers are arrow properties so they can be passed to the router without losing `this`.
 */
import type { Request, Response } from 'express';
import type { BookingService } from '../../services/booking.service';
import { getAuthUser } from '../middlewares/authenticate';
import { getValidated } from '../middlewares/validate';
import { toBookingResponse, toBookingWithEventResponse, toEventResponse } from '../response-mappers';

export class BookingController {
  constructor(private readonly bookings: BookingService) {}

  /** POST /api/events/:id/book -> 201 { booking, event } */
  book = async (req: Request, res: Response): Promise<void> => {
    const user = getAuthUser(req);
    const { id } = getValidated<{ id: string }>(req, 'params');
    const { tickets } = getValidated<{ tickets: number }>(req, 'body');
    const result = await this.bookings.book(user.sub, id, { tickets });
    res.status(201).json({
      success: true,
      data: {
        booking: toBookingResponse(result.booking),
        event: toEventResponse(result.event)
      }
    });
  };

  /** GET /api/bookings/me -> 200 { items } */
  myBookings = async (req: Request, res: Response): Promise<void> => {
    const user = getAuthUser(req);
    const items = await this.bookings.myBookings(user.sub);
    res.status(200).json({
      success: true,
      data: { items: items.map(toBookingWithEventResponse) }
    });
  };

  /** POST /api/bookings/:id/cancel -> 200 { booking, event } */
  cancel = async (req: Request, res: Response): Promise<void> => {
    const user = getAuthUser(req);
    const { id } = getValidated<{ id: string }>(req, 'params');
    const result = await this.bookings.cancel(user.sub, id);
    res.status(200).json({
      success: true,
      data: {
        booking: toBookingResponse(result.booking),
        event: toEventResponse(result.event)
      }
    });
  };
}
