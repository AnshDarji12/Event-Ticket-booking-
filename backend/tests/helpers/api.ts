/**
 * Test helpers: DB reset between files and API helpers for auth flows.
 */
import { prisma } from '../../src/lib/prisma';
import type { Express } from 'express';
import request from 'supertest';

/** Wipes all tables (respecting FK order) so test files start clean. */
export async function resetDb(): Promise<void> {
  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();
}

export async function disconnectDb(): Promise<void> {
  await prisma.$disconnect();
}

export async function registerUser(
  app: Express,
  overrides: Partial<{ name: string; email: string; password: string }> = {}
): Promise<{ id: string; email: string; token: string }> {
  const payload = {
    name: 'Ada Lovelace',
    email: `user-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@test.dev`,
    password: 'Passw0rd!123',
    ...overrides
  };
  const res = await request(app).post('/api/auth/register').send(payload);
  if (res.status !== 201) {
    throw new Error(`registerUser failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return {
    id: res.body.data.user.id,
    email: payload.email as string,
    token: res.body.data.token
  };
}

export async function loginUser(
  app: Express,
  email: string,
  password: string
): Promise<string> {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  if (res.status !== 200) {
    throw new Error(`loginUser failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return res.body.data.token as string;
}

export async function registerAdmin(): Promise<{ id: string; email: string; password: string }> {
  const email = `admin-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@test.dev`;
  const password = 'Admin@12345';
  const { hash } = await import('bcryptjs');
  const user = await prisma.user.create({
    data: {
      name: 'Event Admin',
      email,
      passwordHash: await hash(password, 4),
      role: 'ADMIN'
    }
  });
  return { id: user.id, email, password };
}

export interface EventFixture {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: string;
  startAt?: Date;
  price?: number;
  seatsTotal?: number;
}

/** Creates an event through the API as an admin and returns its JSON representation. */
export async function createEventViaApi(
  app: Express,
  adminToken: string,
  overrides: EventFixture = {}
): Promise<Record<string, unknown> & { id: string }> {
  const payload = {
    eventCode: `EVT-${Math.random().toString(36).slice(2, 10).toUpperCase()}`,
    name: 'Test Event',
    venue: 'Test Venue',
    category: 'CONCERT',
    startAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    price: 49.99,
    seatsTotal: 100,
    ...overrides
  };
  const res = await request(app)
    .post('/api/events')
    .set('Authorization', `Bearer ${adminToken}`)
    .send(payload);
  if (res.status !== 201) {
    throw new Error(`createEventViaApi failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return res.body.data.event;
}
