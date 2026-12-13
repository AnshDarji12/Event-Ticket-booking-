import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import request from 'supertest';
import { buildApp } from '../../src/app';
import { disconnectDb, registerUser, resetDb } from '../helpers/api';

let app: Express;
let token: string;

beforeAll(async () => {
  app = buildApp();
  await resetDb();
  token = (await registerUser(app)).token;
});

afterAll(disconnectDb);

describe('POST /api/assistant/chat', () => {
  it('requires authentication', async () => {
    const response = await request(app)
      .post('/api/assistant/chat')
      .send({ messages: [{ role: 'user', content: 'Find live music' }] });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('returns an explicit service-unavailable error when Gemini is not configured', async () => {
    const response = await request(app)
      .post('/api/assistant/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({ messages: [{ role: 'user', content: 'Find live music' }] });

    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe('SERVICE_UNAVAILABLE');
    expect(response.body.error.message).toContain('GEMINI_API_KEY');
  });

  it('rejects invalid chat histories before calling the assistant', async () => {
    const response = await request(app)
      .post('/api/assistant/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({ messages: [{ role: 'assistant', content: 'Try asking me about events.' }] });

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});
