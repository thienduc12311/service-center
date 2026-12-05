import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import request from 'supertest';
import type { Db } from '../lib/supabase.js';

/**
 * `DELETE /people/:id` removes the roster record and, for a Person with a
 * login, their church membership. A login that was never confirmed and is in
 * no other church is deleted too, so the next invitation creates a fresh
 * account. The databases are fakes.
 */

interface Fixture {
  /** email_confirmed_at of the login (Auth admin API). */
  confirmedAt: string | null;
  /** Rows other churches / rosters still hold for the login. */
  otherMemberships: number;
  otherPeople: number;
  deletedUsers: string[];
}

const fixture = vi.hoisted((): Fixture => {
  process.env.NODE_ENV = 'test';
  process.env.SUPABASE_URL ||= 'http://127.0.0.1:54321';
  process.env.SUPABASE_ANON_KEY ||= 'test-anon-key-that-is-long-enough';
  process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'test-service-role-key-long-enough';
  return { confirmedAt: null, otherMemberships: 0, otherPeople: 0, deletedUsers: [] };
});

vi.mock('../lib/supabase.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/supabase.js')>();
  const rows = (table: string) =>
    Array.from({ length: table === 'organization_members' ? fixture.otherMemberships : fixture.otherPeople }, () => ({ id: 'x' }));
  const adminDb = {
    from: (table: string) => {
      const chain = {
        select: () => chain,
        eq: () => chain,
        limit: () => Promise.resolve({ data: rows(table), error: null }),
      };
      return chain;
    },
    auth: {
      admin: {
        getUserById: (id: string) =>
          Promise.resolve({ data: { user: { id, email_confirmed_at: fixture.confirmedAt } }, error: null }),
        deleteUser: (id: string) => {
          fixture.deletedUsers.push(id);
          return Promise.resolve({ error: null });
        },
      },
    },
  };
  return { ...actual, adminDb };
});

const ORG = '11111111-1111-4111-8111-111111111111';
const PERSON = '22222222-2222-4222-8222-222222222222';
const CALLER = 'caller-1';
const LOGIN = 'login-1';

interface CallerState {
  role: 'owner' | 'admin';
  profileId: string | null;
  memberRole: string | null;
  deleteError: { code: string; message: string } | null;
  ops: string[];
}

/** Records each `delete` on the caller's (RLS) client by table. */
const callerDb = (state: CallerState): Db => {
  const from = (table: string) => {
    const read = () => {
      const data = table === 'people' ? { id: PERSON, profile_id: state.profileId } : state.memberRole ? { role: state.memberRole } : null;
      const chain = { eq: () => chain, maybeSingle: () => Promise.resolve({ data, error: null }) };
      return chain;
    };
    const remove = () => {
      state.ops.push(`delete:${table}`);
      const result =
        table === 'people'
          ? { data: state.deleteError ? null : [{ id: PERSON }], error: state.deleteError }
          : { data: null, error: null };
      const chain: Record<string, unknown> = {
        eq: () => chain,
        select: () => chain,
        then: (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
          Promise.resolve(result).then(resolve, reject),
      };
      return chain;
    };
    return { select: read, delete: remove };
  };
  return { from } as unknown as Db;
};

describe('DELETE /people/:id', () => {
  let state: CallerState;
  let app: Express;

  beforeAll(async () => {
    const { peopleRouter } = await import('./people.js');
    const { errorHandler } = await import('../middleware/error-handler.js');
    app = express();
    app.use((req: Request, _res: Response, next: NextFunction) => {
      req.auth = { userId: CALLER, email: 'owner@example.test', accessToken: 'token' };
      req.db = callerDb(state);
      req.orgId = ORG;
      req.orgRole = state.role;
      next();
    });
    app.use('/people', peopleRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    state = { role: 'owner', profileId: LOGIN, memberRole: 'member', deleteError: null, ops: [] };
    fixture.confirmedAt = null;
    fixture.otherMemberships = 0;
    fixture.otherPeople = 0;
    fixture.deletedUsers = [];
  });

  it('removes the roster record, the membership and an unconfirmed login', async () => {
    const res = await request(app).delete(`/people/${PERSON}`);
    expect(res.status).toBe(204);
    expect(state.ops).toEqual(['delete:people', 'delete:organization_members']);
    expect(fixture.deletedUsers).toEqual([LOGIN]);
  });

  it('keeps a confirmed login', async () => {
    fixture.confirmedAt = '2026-01-01T00:00:00Z';
    const res = await request(app).delete(`/people/${PERSON}`);
    expect(res.status).toBe(204);
    expect(fixture.deletedUsers).toEqual([]);
  });

  it('keeps an unconfirmed login that is still in another church', async () => {
    fixture.otherMemberships = 1;
    const res = await request(app).delete(`/people/${PERSON}`);
    expect(res.status).toBe(204);
    expect(fixture.deletedUsers).toEqual([]);
  });

  it('deletes a person without a login without touching memberships', async () => {
    state.profileId = null;
    const res = await request(app).delete(`/people/${PERSON}`);
    expect(res.status).toBe(204);
    expect(state.ops).toEqual(['delete:people']);
    expect(fixture.deletedUsers).toEqual([]);
  });

  it('refuses an owner', async () => {
    state.memberRole = 'owner';
    const res = await request(app).delete(`/people/${PERSON}`);
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('person_is_owner');
    expect(state.ops).toEqual([]);
  });

  it('refuses the caller themselves', async () => {
    state.profileId = CALLER;
    const res = await request(app).delete(`/people/${PERSON}`);
    expect(res.status).toBe(400);
    expect(state.ops).toEqual([]);
  });

  it('lets only owners delete a person with a login', async () => {
    state.role = 'admin';
    const res = await request(app).delete(`/people/${PERSON}`);
    expect(res.status).toBe(403);
    expect(state.ops).toEqual([]);
  });

  it('keeps the membership when service history blocks the delete', async () => {
    state.deleteError = { code: '23503', message: 'fk' };
    const res = await request(app).delete(`/people/${PERSON}`);
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('person_has_history');
    expect(state.ops).toEqual(['delete:people']);
    expect(fixture.deletedUsers).toEqual([]);
  });
});
