/**
 * API integration tests — event endpoints (admin CRUD, listing, search, add-seats).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import request from 'supertest';
import { buildApp } from '../../src/app';
import {
  createEventViaApi,
  disconnectDb,
  loginUser,
  registerAdmin,
  registerUser,
  resetDb
} from '../helpers/api';

let app: Express;
let adminToken: string;
let userToken: string;

beforeAll(async () => {
  app = buildApp();
  await resetDb();
  const admin = await registerAdmin();
  adminToken = await loginUser(app, admin.email, admin.password);
  const user = await registerUser(app);
  userToken = user.token;
});

afterAll(disconnectDb);

describe('POST /api/events (admin only)', () => {
  it('rejects anonymous requests (401) and non-admin users (403)', async () => {
    const anon = await request(app).post('/api/events').send({});
    expect(anon.status).toBe(401);

    const forbidden = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        eventCode: 'EVT-NOPE',
        name: 'Nope',
        venue: 'Nope Hall',
        category: 'CONCERT',
        startAt: new Date(Date.now() + 86_400_000).toISOString(),
        price: 10,
        seatsTotal: 10
      });
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN');
  });

  it('creates an event and returns 201 with the computed fields', async () => {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-ROCK-1',
        name: 'Summer Rock Concert',
        venue: 'City Arena',
        category: 'concert',
        startAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
        price: 49.99,
        seatsTotal: 500
      });

    expect(res.status).toBe(201);
    const event = res.body.data.event;
    expect(event).toMatchObject({
      eventCode: 'EVT-ROCK-1',
      category: 'CONCERT',
      price: 49.99,
      seatsTotal: 500,
      seatsAvailable: 500,
      isPast: false,
      isSoldOut: false
    });
  });

  it('rejects a duplicate event code with 409 EVENT_CODE_EXISTS', async () => {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-ROCK-1',
        name: 'Another Rock Concert',
        venue: 'Other Arena',
        category: 'CONCERT',
        startAt: new Date(Date.now() + 3 * 86_400_000).toISOString(),
        price: 20,
        seatsTotal: 50
      });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_CODE_EXISTS');
  });

  it('rejects invalid payloads with 422 (clear error)', async () => {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'BAD CODE!',
        name: 'x',
        venue: 'y',
        category: 'OPERA',
        price: 'free',
        seatsTotal: 0
      });

    expect(res.status).toBe(422);
    const fields = res.body.error.details.map((d: { field: string }) => d.field);
    expect(fields).toContain('eventCode');
    expect(fields).toContain('category');
    expect(fields).toContain('seatsTotal');
  });
});

describe('GET /api/events (upcoming only)', () => {
  it('lists upcoming events and excludes past ones', async () => {
    // A past event: admins may create it, but it must never appear in the public list.
    await createEventViaApi(app, adminToken, {
      eventCode: 'EVT-PAST-1',
      name: 'Yesterday Gig',
      startAt: new Date(Date.now() - 3_600_000)
    });

    const res = await request(app).get('/api/events').set('Authorization', `Bearer ${userToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.total).toBe(1);
    const codes = res.body.data.items.map((e: { eventCode: string }) => e.eventCode);
    expect(codes).toContain('EVT-ROCK-1');
    expect(codes).not.toContain('EVT-PAST-1');
  });
});

describe('GET /api/events/search', () => {
  beforeAll(async () => {
    await createEventViaApi(app, adminToken, {
      eventCode: 'EVT-CONF-1',
      name: 'AI & Engineering Conference',
      venue: 'Tech Convention Center',
      category: 'CONFERENCE',
      price: 150,
      startAt: new Date(Date.now() + 14 * 86_400_000)
    });
    await createEventViaApi(app, adminToken, {
      eventCode: 'EVT-JAZZ-1',
      name: 'Jazz Night',
      venue: 'Blue Note Club',
      category: 'THEATRE',
      price: 75.5,
      startAt: new Date(Date.now() + 3 * 86_400_000)
    });
  });

  it('searches by name case-insensitively', async () => {
    const res = await request(app)
      .get('/api/events/search')
      .query({ name: 'jazz' })
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.total).toBe(1);
    expect(res.body.data.items[0].eventCode).toBe('EVT-JAZZ-1');
  });

  it('searches by category and venue', async () => {
    const byCategory = await request(app)
      .get('/api/events/search')
      .query({ category: 'conference' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(byCategory.body.data.items.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'EVT-CONF-1'
    ]);

    const byVenue = await request(app)
      .get('/api/events/search')
      .query({ venue: 'Arena' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(byVenue.body.data.items.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'EVT-ROCK-1'
    ]);
  });

  it('searches by price range and date range', async () => {
    const byPrice = await request(app)
      .get('/api/events/search')
      .query({ minPrice: 60, maxPrice: 100 })
      .set('Authorization', `Bearer ${userToken}`);
    expect(byPrice.body.data.items.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'EVT-JAZZ-1'
    ]);

    const byDate = await request(app)
      .get('/api/events/search')
      .query({ from: new Date(Date.now() + 10 * 86_400_000).toISOString() })
      .set('Authorization', `Bearer ${userToken}`);
    expect(byDate.body.data.items.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'EVT-CONF-1'
    ]);
  });
});

describe('PUT /api/events/:id (admin only)', () => {
  it('updates event details', async () => {
    const event = await createEventViaApi(app, adminToken, { eventCode: 'EVT-UPD-1' });
    const res = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ venue: 'Renamed Arena', price: 60 });

    expect(res.status).toBe(200);
    expect(res.body.data.event).toMatchObject({
      venue: 'Renamed Arena',
      price: 60,
      eventCode: event.eventCode
    });
  });

  it('rejects a duplicate event code on update (409)', async () => {
    const event = await createEventViaApi(app, adminToken, { eventCode: 'EVT-UPD-2' });
    const res = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ eventCode: 'EVT-ROCK-1' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_CODE_EXISTS');
  });

  it('updates capacity while preserving booked seats and rejects over-reduction', async () => {
    const event = await createEventViaApi(app, adminToken, {
      eventCode: 'EVT-CAPACITY-1',
      seatsTotal: 10
    });
    const booked = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 4 });
    expect(booked.status).toBe(201);

    const reduced = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seatsTotal: 8 });
    expect(reduced.status).toBe(200);
    expect(reduced.body.data.event).toMatchObject({ seatsTotal: 8, seatsAvailable: 4 });

    const increased = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seatsTotal: 12 });
    expect(increased.status).toBe(200);
    expect(increased.body.data.event).toMatchObject({ seatsTotal: 12, seatsAvailable: 8 });

    const tooSmall = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seatsTotal: 3 });
    expect(tooSmall.status).toBe(409);
    expect(tooSmall.body.error.code).toBe('CAPACITY_BELOW_BOOKED');
  });

  it('returns 404 EVENT_NOT_FOUND for an unknown id', async () => {
    const res = await request(app)
      .put('/api/events/00000000-0000-4000-8000-000000000000')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Ghost' });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('EVENT_NOT_FOUND');
  });

  it('rejects non-admin updates (403)', async () => {
    const event = await createEventViaApi(app, adminToken, { eventCode: 'EVT-UPD-3' });
    const res = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Hacked' });
    expect(res.status).toBe(403);
  });
});

describe('DELETE /api/events/:id (admin only)', () => {
  it('archives an event (204) and removes it from the listing', async () => {
    const event = await createEventViaApi(app, adminToken, { eventCode: 'EVT-DEL-1' });
    const del = await request(app)
      .delete(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(del.status).toBe(204);

    const list = await request(app).get('/api/events').set('Authorization', `Bearer ${userToken}`);
    const codes = list.body.data.items.map((e: { eventCode: string }) => e.eventCode);
    expect(codes).not.toContain('EVT-DEL-1');
  });

  it('preserves booking history and prevents further bookings after archiving', async () => {
    const event = await createEventViaApi(app, adminToken, {
      eventCode: 'EVT-ARCHIVE-1',
      seatsTotal: 10
    });
    const booking = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    expect(booking.status).toBe(201);

    const archived = await request(app)
      .delete(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(archived.status).toBe(204);

    const history = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`);
    expect(history.status).toBe(200);
    expect(history.body.data.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ event: expect.objectContaining({ id: event.id }) })
      ])
    );

    const laterBooking = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(laterBooking.status).toBe(409);
    expect(laterBooking.body.error.code).toBe('EVENT_ARCHIVED');
  });

  it('returns 404 for an unknown id', async () => {
    const res = await request(app)
      .delete('/api/events/00000000-0000-4000-8000-000000000000')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(404);
  });
});

describe('POST /api/events/:id/add-seats (admin only)', () => {
  it('adds seats to seatsTotal AND seatsAvailable', async () => {
    const event = await createEventViaApi(app, adminToken, {
      eventCode: 'EVT-SEATS-1',
      seatsTotal: 100
    });
    const res = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 50 });

    expect(res.status).toBe(200);
    expect(res.body.data.event.seatsTotal).toBe(150);
    expect(res.body.data.event.seatsAvailable).toBe(150);
  });

  it('rejects invalid seat counts (422) and non-admin callers (403)', async () => {
    const event = await createEventViaApi(app, adminToken, { eventCode: 'EVT-SEATS-2' });

    const invalid = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 0 });
    expect(invalid.status).toBe(422);

    const forbidden = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ seats: 10 });
    expect(forbidden.status).toBe(403);
  });
});
