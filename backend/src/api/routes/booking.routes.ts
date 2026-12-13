/**
 * Booking routes mounted at /api/bookings:
 *   GET  /api/bookings/me            view the logged-in user's bookings
 *   POST /api/bookings/:id/cancel    cancel a booking (owner only)
 */
import { Router } from 'express';
import type { BookingController } from '../controllers/booking.controller';
import { idParamSchema } from '../../schemas/booking.schema';
import { authenticate } from '../middlewares/authenticate';
import { validate } from '../middlewares/validate';

export function buildBookingRoutes(controller: BookingController): Router {
  const router = Router();
  router.get('/me', authenticate, controller.myBookings);
  router.post('/:id/cancel', authenticate, validate({ params: idParamSchema }), controller.cancel);
  return router;
}
