/**
 * API integration tests — booking endpoints (book / my bookings / cancel / add-seats flow),
 * including the oversell (race) scenario.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import request from 'supertest';
import { buildApp } from '../../src/app';
import { prisma } from '../../src/lib/prisma';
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
let alice: { id: string; token: string };
let bob: { id: string; token: string };

async function book(
  token: string,
  eventId: string,
  tickets: number
): Promise<request.Response> {
  return request(app)
    .post(`/api/events/${eventId}/book`)
    .set('Authorization', `Bearer ${token}`)
    .send({ tickets });
}

beforeAll(async () => {
  app = buildApp();
  await resetDb();
  const admin = await registerAdmin();
  adminToken = await loginUser(app, admin.email, admin.password);
  alice = await registerUser(app, { name: 'Alice', email: 'alice@test.dev' });
  bob = await registerUser(app, { name: 'Bob', email: 'bob@test.dev' });
});

afterAll(disconnectDb);

describe('POST /api/events/:id/book — happy path', () => {
  it('confirms the booking immediately, snapshots pricing, and decreases seats', async () => {
    const event = await createEventViaApi(app, adminToken, {
      eventCode: 'EVT-BOOK-1',
      price: 25.5,
      seatsTotal: 10
    });

    const res = await book(alice.token, event.id, 3);
    expect(res.status).toBe(201);
    expect(res.body.data.booking).toMatchObject({
      tickets: 3,
      totalPrice: 76.5,
      status: 'CONFIRMED',
      userId: alice.id,
      eventId: event.id
    });
    expect(res.body.data.checkoutUrl).toBeUndefined();
    expect(res.body.data.event.seatsAvailable).toBe(7);

    const stored = await prisma.booking.findUniqueOrThrow({
      where: { id: res.body.data.booking.id }
    });
    expect(stored.status).toBe('CONFIRMED');
    expect(await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).toMatchObject({
      seatsAvailable: 7
    });
  });
});

describe('POST /api/events/:id/book — invalid requests never change seats', () => {
  let eventId: string;

  beforeAll(async () => {
    const event = await createEventViaApi(app, adminToken, {
      eventCode: 'EVT-BOOK-2',
      seatsTotal: 5
    });
    eventId = event.id;
  });

  it('rejects 0 / negative / fractional tickets with 422', async () => {
    for (const tickets of [0, -1, 1.5]) {
      const res = await book(alice.token, eventId, tickets);
      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
    const stored = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });
    expect(stored.seatsAvailable).toBe(5);
  });

  it('rejects more tickets than seats with 409 SOLD_OUT', async () => {
    const res = await book(alice.token, eventId, 6);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SOLD_OUT');
    expect(res.body.error.message).toContain('Only 5 seat(s) available');
  });

  it('rejects bookings for an unknown event with 404', async () => {
    const res = await book(alice.token, '00000000-0000-4000-8000-000000000000', 1);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('EVENT_NOT_FOUND');
  });

  it('rejects bookings for past events (rule: no past events)', async () => {
    const past = await createEventViaApi(app, adminToken, {
      eventCode: 'EVT-BOOK-PAST',
      startAt: new Date(Date.now() - 60_000)
    });
    const res = await book(alice.token, past.id, 1);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_ALREADY_STARTED');
  });
});

describe('booking race — never oversell', () => {
  it('allows only one of two concurrent bookings for the last seats', async () => {
    const event = await createEventViaApi(app, adminToken, {
      eventCode: 'EVT-RACE-1',
      seatsTotal: 2
    });

    const [first, second] = await Promise.all([
      book(alice.token, event.id, 2),
      book(bob.token, event.id, 2)
    ]);

    const statuses = [first.status, second.status].sort();
    expect(statuses).toEqual([201, 409]);
    const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(stored.seatsAvailable).toBe(0);
    const bookingCount = await prisma.booking.count({ where: { eventId: event.id } });
    expect(bookingCount).toBe(1);
  });
});

describe('GET /api/bookings/me', () => {
  it("returns only the logged-in user's bookings with the event summary", async () => {
    const event = await createEventViaApi(app, adminToken, { eventCode: 'EVT-ME-1' });
    await book(alice.token, event.id, 2);
    await book(bob.token, event.id, 1);

    const res = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${alice.token}`);

    expect(res.status).toBe(200);
    const mine = res.body.data.items.filter(
      (b: { event: { eventCode: string } }) => b.event.eventCode === 'EVT-ME-1'
    );
    expect(mine).toHaveLength(1);
    const item = mine[0];
    expect(item.userId).toBe(alice.id);
    expect(item.event.eventCode).toBe('EVT-ME-1');
  });
});

describe('POST /api/bookings/:id/cancel', () => {
  it('lets the owner cancel before the event starts; seats are returned', async () => {
    const event = await createEventViaApi(app, adminToken, {
      eventCode: 'EVT-CXL-1',
      seatsTotal: 10
    });
    const created = await book(alice.token, event.id, 4);
    const bookingId = created.body.data.booking.id;

    const res = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${alice.token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.booking.status).toBe('CANCELLED');
    expect(res.body.data.booking.cancelledAt).toBeTruthy();
    expect(res.body.data.event.seatsAvailable).toBe(10);
  });

  it('refuses a second cancellation with 409 ALREADY_CANCELLED', async () => {
    const event = await createEventViaApi(app, adminToken, { eventCode: 'EVT-CXL-2' });
    const created = await book(alice.token, event.id, 2);
    const bookingId = created.body.data.booking.id;
    await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${alice.token}`);

    const res = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${alice.token}`);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ALREADY_CANCELLED');
  });

  it('forbids cancelling somebody else’s booking with 403', async () => {
    const event = await createEventViaApi(app, adminToken, { eventCode: 'EVT-CXL-3' });
    const created = await book(alice.token, event.id, 2);
    const bookingId = created.body.data.booking.id;

    const res = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${bob.token}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('refuses cancellation after the event has started with 409', async () => {
    const event = await createEventViaApi(app, adminToken, {
      eventCode: 'EVT-CXL-4',
      startAt: new Date(Date.now() + 400) // starts almost immediately
    });
    const created = await book(alice.token, event.id, 1);
    const bookingId = created.body.data.booking.id;

    await new Promise((resolve) => setTimeout(resolve, 500)); // let it start

    const res = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${alice.token}`);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_ALREADY_STARTED');
  });
});
