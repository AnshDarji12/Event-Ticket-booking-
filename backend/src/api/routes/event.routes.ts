/**
 * Event + booking routes mounted on the event path (exact paths from the assessment):
 *   POST   /api/events                (admin)  add event
 *   GET    /api/events                         list upcoming events
 *   GET    /api/events/search                  search events
 *   PUT    /api/events/:id            (admin)  update event
 *   DELETE /api/events/:id            (admin)  delete event
 *   POST   /api/events/:id/add-seats  (admin)  add seats
 *   POST   /api/events/:id/book                book tickets
 */
import { Router } from 'express';
import type { EventController } from '../controllers/event.controller';
import type { BookingController } from '../controllers/booking.controller';
import { createEventSchema, updateEventSchema, listQuerySchema, searchQuerySchema, addSeatsSchema } from '../../schemas/event.schema';
import { idParamSchema, bookTicketsSchema } from '../../schemas/booking.schema';
import { authenticate, authorize } from '../middlewares/authenticate';
import { validate } from '../middlewares/validate';

export function buildEventRoutes(
  eventController: EventController,
  bookingController: BookingController
): Router {
  const router = Router();

  router.post(
    '/',
    authenticate,
    authorize('ADMIN'),
    validate({ body: createEventSchema }),
    eventController.create
  );

  router.get('/', authenticate, validate({ query: listQuerySchema }), eventController.list);

  // /search must be registered before any /:id route would shadow it.
  router.get('/search', authenticate, validate({ query: searchQuerySchema }), eventController.search);

  router.put(
    '/:id',
    authenticate,
    authorize('ADMIN'),
    validate({ params: idParamSchema, body: updateEventSchema }),
    eventController.update
  );

  router.delete(
    '/:id',
    authenticate,
    authorize('ADMIN'),
    validate({ params: idParamSchema }),
    eventController.remove
  );

  router.post(
    '/:id/add-seats',
    authenticate,
    authorize('ADMIN'),
    validate({ params: idParamSchema, body: addSeatsSchema }),
    eventController.addSeats
  );

  router.post(
    '/:id/book',
    authenticate,
    validate({ params: idParamSchema, body: bookTicketsSchema }),
    bookingController.book
  );

  return router;
}
