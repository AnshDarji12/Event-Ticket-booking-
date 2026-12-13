import { describe, expect, it } from 'vitest';
import { buildAdditionalSeedEvents } from '../../prisma/seed-events';

describe('buildAdditionalSeedEvents', () => {
  it('creates 82 distinct upcoming events to bring the existing 18-event seed to 100', () => {
    const now = new Date('2026-12-13T12:00:00.000Z');
    const events = buildAdditionalSeedEvents(now);

    expect(events).toHaveLength(82);
    expect(new Set(events.map((event) => event.eventCode)).size).toBe(82);
    expect(events[0].eventCode.endsWith('-019')).toBe(true);
    expect(events[81].eventCode.endsWith('-100')).toBe(true);
    expect(events.every((event) => event.startAt > now)).toBe(true);
    expect(events.every((event) => event.seatsAvailable === event.seatsTotal)).toBe(true);
    expect(new Set(events.map((event) => event.category))).toEqual(
      new Set(['CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE'])
    );
  });
});
