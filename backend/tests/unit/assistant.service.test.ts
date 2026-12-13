import { beforeEach, describe, expect, it } from 'vitest';
import { AssistantService, type AssistantIntent, type AssistantPlanner } from '../../src/services/assistant.service';
import { EventService } from '../../src/services/event.service';
import type { AssistantChatInput } from '../../src/schemas/assistant.schema';
import { InMemoryEventRepository } from '../fakes/in-memory-repos';

const request: AssistantChatInput = {
  messages: [{ role: 'user', content: 'Book two tickets for the rock concert' }]
};

function intent(overrides: Partial<AssistantIntent> = {}): AssistantIntent {
  return {
    reply: 'I can help with that.',
    filters: {
      name: 'Rock',
      venue: null,
      category: 'CONCERT',
      from: null,
      to: null,
      minPrice: null,
      maxPrice: null
    },
    bookingRequest: true,
    tickets: 2,
    ...overrides
  };
}

class FakePlanner implements AssistantPlanner {
  constructor(public nextIntent: AssistantIntent) {}

  async plan(_messages: AssistantChatInput['messages']): Promise<AssistantIntent> {
    return this.nextIntent;
  }
}

describe('AssistantService.chat', () => {
  let repository: InMemoryEventRepository;
  let planner: FakePlanner;
  let assistant: AssistantService;

  beforeEach(async () => {
    repository = new InMemoryEventRepository();
    planner = new FakePlanner(intent());
    assistant = new AssistantService(new EventService(repository), planner);
    await new EventService(repository).create({
      eventCode: 'EVT-ROCK',
      name: 'Summer Rock Concert',
      venue: 'City Arena',
      category: 'CONCERT',
      startAt: new Date(Date.now() + 7 * 86_400_000),
      price: 25.5,
      seatsTotal: 10
    });
  });

  it('uses event search results as truth and proposes a price-snapshotted total for confirmation', async () => {
    const result = await assistant.chat(request);

    expect(result.events.map((event) => event.eventCode)).toEqual(['EVT-ROCK']);
    expect(result.bookingProposal).toEqual({
      eventId: result.events[0]?.id,
      eventName: 'Summer Rock Concert',
      tickets: 2,
      totalPrice: 51
    });
  });

  it('does not propose a booking when multiple matching events need the user to choose', async () => {
    await new EventService(repository).create({
      eventCode: 'EVT-ROCK-2',
      name: 'Rock After Dark',
      venue: 'River Hall',
      category: 'CONCERT',
      startAt: new Date(Date.now() + 9 * 86_400_000),
      price: 40,
      seatsTotal: 10
    });

    const result = await assistant.chat(request);
    expect(result.events).toHaveLength(2);
    expect(result.bookingProposal).toBeNull();
    expect(result.reply).toContain('Choose an event');
  });

  it('does not propose a booking when the requested ticket count exceeds available seats', async () => {
    planner.nextIntent = intent({ tickets: 11 });

    const result = await assistant.chat(request);
    expect(result.bookingProposal).toBeNull();
    expect(result.reply).toContain('quantity is unavailable');
  });

  it('asks for a ticket quantity instead of offering an incomplete booking', async () => {
    planner.nextIntent = intent({ tickets: null });

    const result = await assistant.chat(request);
    expect(result.bookingProposal).toBeNull();
    expect(result.reply).toContain('How many tickets');
  });

  it('keeps recommendations server-grounded when no events match', async () => {
    planner.nextIntent = intent({
      filters: {
        name: 'No such event',
        venue: null,
        category: null,
        from: null,
        to: null,
        minPrice: null,
        maxPrice: null
      }
    });

    const result = await assistant.chat(request);
    expect(result.events).toEqual([]);
    expect(result.bookingProposal).toBeNull();
    expect(result.reply).toContain('couldn’t find upcoming events');
  });
});
