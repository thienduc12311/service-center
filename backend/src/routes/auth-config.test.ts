import { beforeAll, describe, expect, it, vi } from 'vitest';
import express, { type Express } from 'express';
import request from 'supertest';

/** Social sign-in rollout (docs/specs/social-login.md): the public auth config. */

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.SUPABASE_URL ||= 'http://127.0.0.1:54321';
  process.env.SUPABASE_ANON_KEY ||= 'test-anon-key-that-is-long-enough';
  process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'test-service-role-key-long-enough';
  process.env.AUTH_SOCIAL_PROVIDERS = ' Google, apple ,google';
});

let app: Express;

beforeAll(async () => {
  const { authConfigRouter } = await import('./auth-config.js');
  app = express();
  app.use('/api/v1/auth-config', authConfigRouter);
});

describe('GET /api/v1/auth-config', () => {
  it('lists each switched-on provider once', async () => {
    const res = await request(app).get('/api/v1/auth-config');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ social_providers: ['google', 'apple'] });
  });

  it('is public and briefly cacheable', async () => {
    const res = await request(app).get('/api/v1/auth-config');
    expect(res.headers['cache-control']).toBe('public, max-age=60');
  });
});
