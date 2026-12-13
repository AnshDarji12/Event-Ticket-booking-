import type { Event, EventCategory } from '../domain/ports';
import { EventService } from './event.service';
import { ServiceUnavailableError } from '../domain/errors';
import type { AssistantChatInput } from '../schemas/assistant.schema';

export interface AssistantIntent {
  reply: string;
  filters: {
    name: string | null;
    venue: string | null;
    category: EventCategory | null;
    from: string | null;
    to: string | null;
    minPrice: number | null;
    maxPrice: number | null;
  };
  bookingRequest: boolean;
  tickets: number | null;
}

export interface AssistantPlanner {
  plan(messages: AssistantChatInput['messages']): Promise<AssistantIntent>;
}

export interface AssistantBookingProposal {
  eventId: string;
  eventName: string;
  tickets: number;
  totalPrice: number;
}

export interface AssistantChatResult {
  reply: string;
  events: Event[];
  bookingProposal: AssistantBookingProposal | null;
}

function dateFilter(value: string | null): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) {
    throw new ServiceUnavailableError('The assistant could not interpret that date. Please try a clearer date.');
  }
  return date;
}

export class AssistantService {
  constructor(
    private readonly events: EventService,
    private readonly planner: AssistantPlanner
  ) {}

  async chat(input: AssistantChatInput): Promise<AssistantChatResult> {
    const intent = await this.planner.plan(input.messages);
    const { filters } = intent;
    if (
      filters.minPrice !== null &&
      filters.maxPrice !== null &&
      filters.minPrice > filters.maxPrice
    ) {
      throw new ServiceUnavailableError('The assistant could not interpret that price range. Please try again.');
    }
    const from = dateFilter(filters.from);
    const to = dateFilter(filters.to);

    const result = await this.events.search(
      {
        ...(filters.name ? { name: filters.name } : {}),
        ...(filters.venue ? { venue: filters.venue } : {}),
        ...(filters.category ? { category: filters.category } : {}),
        ...(from ? { from } : {}),
        ...(to ? { to } : {}),
        ...(filters.minPrice !== null ? { minPriceCents: Math.round(filters.minPrice * 100) } : {}),
        ...(filters.maxPrice !== null ? { maxPriceCents: Math.round(filters.maxPrice * 100) } : {})
      },
      1,
      8
    );

    let bookingProposal: AssistantBookingProposal | null = null;
    if (
      intent.bookingRequest &&
      intent.tickets !== null &&
      result.items.length === 1 &&
      result.items[0].seatsAvailable >= intent.tickets
    ) {
      const event = result.items[0];
      bookingProposal = {
        eventId: event.id,
        eventName: event.name,
        tickets: intent.tickets,
        totalPrice: (event.priceCents * intent.tickets) / 100
      };
    }

    let reply = intent.reply;
    if (result.items.length === 0) {
      reply = 'I couldn’t find upcoming events matching that yet. Try another date, venue, category, or budget.';
    } else if (intent.bookingRequest && result.items.length > 1) {
      reply = 'I found a few possible matches. Choose an event from the results before booking.';
    } else if (intent.bookingRequest && intent.tickets === null) {
      reply = 'I found a match. How many tickets would you like to book?';
    } else if (intent.bookingRequest && !bookingProposal) {
      reply = 'I found a match, but the requested ticket quantity is unavailable. You can check the current seats below.';
    }

    return { reply, events: result.items, bookingProposal };
  }
}
