/**
 * EventController — thin HTTP adapter for the event endpoints.
 * Handlers are arrow properties so they can be passed to the router without losing `this`.
 */
import type { Request, Response } from 'express';
import type { CreateEventInput, UpdateEventInput } from '../../services/event.service';
import { EventService } from '../../services/event.service';
import type { ListQuery, SearchQuery } from '../../schemas/event.schema';
import { getValidated } from '../middlewares/validate';
import { toEventResponse } from '../response-mappers';
import type { EventSearchCriteria } from '../../domain/ports';

export class EventController {
  constructor(private readonly events: EventService) {}

  /** POST /api/events (admin) -> 201 { event } */
  create = async (req: Request, res: Response): Promise<void> => {
    const input = getValidated<CreateEventInput>(req, 'body');
    const event = await this.events.create(input);
    res.status(201).json({ success: true, data: { event: toEventResponse(event) } });
  };

  /** GET /api/events -> 200 { items, page, limit, total } (upcoming only) */
  list = async (req: Request, res: Response): Promise<void> => {
    const query = getValidated<ListQuery>(req, 'query');
    const result = await this.events.listUpcoming(query.page, query.limit);
    res.status(200).json({
      success: true,
      data: { ...result, items: result.items.map(toEventResponse) }
    });
  };

  /** GET /api/events/search?name=&venue=&category=&from=&to=&minPrice=&maxPrice= */
  search = async (req: Request, res: Response): Promise<void> => {
    const query = getValidated<SearchQuery>(req, 'query');
    const criteria: EventSearchCriteria = {
      ...(query.name ? { name: query.name } : {}),
      ...(query.venue ? { venue: query.venue } : {}),
      ...(query.category ? { category: query.category } : {}),
      ...(query.from ? { from: query.from } : {}),
      ...(query.to ? { to: query.to } : {}),
      ...(query.minPrice !== undefined ? { minPriceCents: Math.round(query.minPrice * 100) } : {}),
      ...(query.maxPrice !== undefined ? { maxPriceCents: Math.round(query.maxPrice * 100) } : {})
    };
    const result = await this.events.search(criteria, query.page, query.limit);
    res.status(200).json({
      success: true,
      data: { ...result, items: result.items.map(toEventResponse) }
    });
  };

  /** PUT /api/events/:id (admin) -> 200 { event } */
  update = async (req: Request, res: Response): Promise<void> => {
    const { id } = getValidated<{ id: string }>(req, 'params');
    const input = getValidated<UpdateEventInput>(req, 'body');
    const event = await this.events.update(id, input);
    res.status(200).json({ success: true, data: { event: toEventResponse(event) } });
  };

  /** DELETE /api/events/:id (admin) -> 204 */
  remove = async (req: Request, res: Response): Promise<void> => {
    const { id } = getValidated<{ id: string }>(req, 'params');
    await this.events.delete(id);
    res.status(204).send();
  };

  /** POST /api/events/:id/add-seats (admin) -> 200 { event } */
  addSeats = async (req: Request, res: Response): Promise<void> => {
    const { id } = getValidated<{ id: string }>(req, 'params');
    const { seats } = getValidated<{ seats: number }>(req, 'body');
    const event = await this.events.addSeats(id, seats);
    res.status(200).json({ success: true, data: { event: toEventResponse(event) } });
  };
}
