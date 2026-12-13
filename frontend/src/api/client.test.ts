import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from './client';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('event API client', () => {
  it('sends authenticated capacity updates as JSON', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ success: true, data: { event: { id: 'event-1' } } }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    await api.updateEvent('session-token', 'event-1', {
      eventCode: 'EVT-1',
      name: 'Live show',
      venue: 'City Hall',
      category: 'CONCERT',
      startAt: '2027-01-01T20:00:00.000Z',
      price: 25,
      seatsTotal: 12,
    });

    const [url, options] = fetchMock.mock.calls[0]!;
    const headers = new Headers(options?.headers);
    expect(url).toBe('/api/events/event-1');
    expect(options?.method).toBe('PUT');
    expect(headers.get('Authorization')).toBe('Bearer session-token');
    expect(headers.get('Content-Type')).toBe('application/json');
    expect(JSON.parse(String(options?.body))).toMatchObject({ seatsTotal: 12 });
  });

  it('preserves the server error code for archived-event conflicts', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: false,
            error: {
              code: 'EVENT_ARCHIVED',
              message: 'Archived events cannot be changed or booked',
            },
          }),
          { status: 409, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );

    await expect(
      api.updateEvent('session-token', 'event-1', {
        eventCode: 'EVT-1',
        name: 'Live show',
        venue: 'City Hall',
        category: 'CONCERT',
        startAt: '2027-01-01T20:00:00.000Z',
        price: 25,
        seatsTotal: 12,
      }),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 409,
      code: 'EVENT_ARCHIVED',
    });
  });
});
