/**
 * API integration tests — auth endpoints (register / login / protected access).
 * Runs against the real Express app + PostgreSQL test database via supertest.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import request from 'supertest';
import { buildApp } from '../../src/app';
import { disconnectDb, registerUser, resetDb } from '../helpers/api';

let app: Express;

beforeAll(async () => {
  app = buildApp();
  await resetDb();
});

afterAll(disconnectDb);

describe('POST /api/auth/register', () => {
  it('creates an account and returns 201 with user + token', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ada Lovelace', email: 'ada@test.dev', password: 'Passw0rd!123' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user).toMatchObject({ name: 'Ada Lovelace', email: 'ada@test.dev', role: 'USER' });
    expect(res.body.data.user).not.toHaveProperty('passwordHash');
    expect(typeof res.body.data.token).toBe('string');
  });

  it('rejects a duplicate email with 409 EMAIL_ALREADY_EXISTS', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Impostor', email: 'ada@test.dev', password: 'OtherPass1' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
  });

  it('rejects an invalid payload with 422 and field details (clear error)', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'not-an-email', password: 'short' });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    const fields = res.body.error.details.map((d: { field: string }) => d.field);
    expect(fields).toContain('name');
    expect(fields).toContain('email');
    expect(fields).toContain('password');
  });
});

describe('POST /api/auth/login', () => {
  it('returns 200 with user + token for valid credentials', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ada@test.dev', password: 'Passw0rd!123' });

    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe('ada@test.dev');
    expect(typeof res.body.data.token).toBe('string');
  });

  it('returns 401 for a wrong password', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ada@test.dev', password: 'WrongPass1' });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
    expect(res.body.error.message).toBe('Invalid email or password');
  });

  it('returns 401 for an unknown email', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@test.dev', password: 'Whatever1' });

    expect(res.status).toBe(401);
  });
});

describe('protected routes', () => {
  it('rejects requests without a token (401)', async () => {
    const res = await request(app).get('/api/events');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects malformed tokens (401)', async () => {
    const res = await request(app).get('/api/events').set('Authorization', 'Bearer garbage.token.here');
    expect(res.status).toBe(401);
  });

  it('accepts a valid token obtained from register', async () => {
    const { token } = await registerUser(app, { email: 'fresh@test.dev' });
    const res = await request(app).get('/api/events').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('exposes GET /api/health without auth', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ok');
  });
});
