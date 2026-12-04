import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import request from 'supertest';
import type { EffectiveAccess } from '@service-center/shared';
import type { Db } from '../lib/supabase.js';

// Hoisted above the imports: the route module loads the environment config.
vi.hoisted(() => {
  process.env.NODE_ENV ||= 'test';
  process.env.SUPABASE_URL ||= 'http://127.0.0.1:54321';
  process.env.SUPABASE_ANON_KEY ||= 'test-anon-key-that-is-long-enough';
  process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'test-service-role-key-long-enough';
  process.env.CRON_SECRET ||= 'test-worker-secret-long-enough';
});

/**
 * Wave 11 guards on `/service-types`:
 *  - W11-TPL-D4 `DELETE /:id` refuses while plans or templates still point at it.
 *  - W11-TPL-D6 `PUT /:id/teams` checks the new teams exist before it removes
 *    the old links, so a bad id cannot leave the type with no teams at all.
 */

const ORG = '00000000-0000-4000-8000-000000000001';
const TYPE = '00000000-0000-4000-8000-0000000000a1';
const BAND = '00000000-0000-4000-8000-0000000000e1';
const HOSTS = '00000000-0000-4000-8000-0000000000e2';
const UNKNOWN = '00000000-0000-4000-8000-0000000000e9';

interface FakeResult {
  data: unknown;
  error: { code: string; message: string; hint?: string } | null;
  count?: number;
}

/** One `.from(table)` call: what it did, so a test can assert the order. */
interface RecordedQuery {
  table: string;
  kind: 'select' | 'delete' | 'insert';
  filters: Array<[string, unknown]>;
  inValues?: readonly unknown[];
  inserted?: ReadonlyArray<Record<string, unknown>>;
  head?: boolean;
}

interface FakeState {
  /** Rows counted by the delete guard, per table. */
  counts: { plans: number; plan_templates: number };
  /** Teams the type is linked to now. */
  currentTeams: string[];
  /** Team ids that exist in the organization. */
  knownTeams: string[];
  queries: RecordedQuery[];
}

const state: FakeState = { counts: { plans: 0, plan_templates: 0 }, currentTeams: [], knownTeams: [], queries: [] };

const fakeDb = (): Db => ({
  from: (table: string) => {
    const recorded: RecordedQuery = { table, kind: 'select', filters: [] };
    state.queries.push(recorded);
    const result = (): FakeResult => {
      if (recorded.kind === 'delete') return { data: [{ id: TYPE }], error: null };
      if (recorded.kind === 'insert') return { data: recorded.inserted ?? [], error: null };
      if (recorded.head) {
        const counted = table === 'plans' ? state.counts.plans : state.counts.plan_templates;
        return { data: null, error: null, count: counted };
      }
      if (table === 'service_type_teams') return { data: state.currentTeams.map((team_id) => ({ team_id })), error: null };
      if (table === 'teams') {
        const wanted = recorded.inValues ?? [];
        return { data: state.knownTeams.filter((id) => wanted.includes(id)).map((id) => ({ id })), error: null };
      }
      return { data: null, error: null };
    };
    const chain = {
      select: (_columns?: string, options?: { count?: string; head?: boolean }) => {
        if (options?.head) recorded.head = true;
        return chain;
      },
      delete: () => {
        recorded.kind = 'delete';
        return chain;
      },
      insert: (rows: ReadonlyArray<Record<string, unknown>>) => {
        recorded.kind = 'insert';
        recorded.inserted = rows;
        return chain;
      },
      eq: (column: string, value: unknown) => {
        recorded.filters.push([column, value]);
        return chain;
      },
      in: (_column: string, values: readonly unknown[]) => {
        recorded.inValues = values;
        return chain;
      },
      maybeSingle: () => Promise.resolve(result()),
      single: () => Promise.resolve(result()),
      then: (resolve: (value: FakeResult) => unknown) => resolve(result()),
    };
    return chain;
  },
  rpc: () => Promise.resolve({ data: null, error: null }),
}) as unknown as Db;

const editor: EffectiveAccess = {
  organization_id: ORG,
  user_id: 'user-1',
  role: 'member',
  access_mode: 'scoped',
  can_administer_access: false,
  entries: [{ capability: 'plans.edit', scope_type: 'organization', scope_id: null, source: 'role:admin', grant_id: null }],
};

describe('service type delete and team guards', () => {
  let app: Express;

  beforeAll(async () => {
    const { serviceTypesRouter } = await import('./service-types.js');
    const { errorHandler } = await import('../middleware/error-handler.js');
    app = express();
    app.use(express.json());
    app.use((req: Request, _res: Response, next: NextFunction) => {
      req.auth = { userId: 'user-1', email: 'sam@example.test', accessToken: 'token' };
      req.db = fakeDb();
      req.orgId = ORG;
      req.access = editor;
      next();
    });
    app.use('/api/v1/service-types', serviceTypesRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    state.counts = { plans: 0, plan_templates: 0 };
    state.currentTeams = [BAND, HOSTS];
    state.knownTeams = [BAND, HOSTS];
    state.queries = [];
  });

  const deletes = () => state.queries.filter((query) => query.kind === 'delete');

  describe('DELETE /:id (W11-TPL-D4)', () => {
    it('refuses while plans still point at the type, and deletes nothing', async () => {
      state.counts = { plans: 75, plan_templates: 3 };

      const response = await request(app).delete(`/api/v1/service-types/${TYPE}`);

      expect(response.status).toBe(409);
      expect(response.body.code).toBe('service_type_in_use');
      expect(response.body.details).toEqual({ plans: 75, templates: 3 });
      expect(deletes()).toHaveLength(0);
    });

    it('refuses for templates alone, with the plan count at zero', async () => {
      state.counts = { plans: 0, plan_templates: 2 };

      const response = await request(app).delete(`/api/v1/service-types/${TYPE}`);

      expect(response.status).toBe(409);
      expect(response.body.details).toEqual({ plans: 0, templates: 2 });
      expect(deletes()).toHaveLength(0);
    });

    it('deletes a type nothing points at', async () => {
      const response = await request(app).delete(`/api/v1/service-types/${TYPE}`);

      expect(response.status).toBe(204);
      const removed = deletes();
      expect(removed).toHaveLength(1);
      expect(removed[0]?.table).toBe('service_types');
      expect(removed[0]?.filters).toEqual(expect.arrayContaining([['id', TYPE], ['organization_id', ORG]]));
    });

    it('counts only this organization rows', async () => {
      await request(app).delete(`/api/v1/service-types/${TYPE}`);

      for (const table of ['plans', 'plan_templates']) {
        const counted = state.queries.find((query) => query.table === table);
        expect(counted?.filters).toEqual(
          expect.arrayContaining([['service_type_id', TYPE], ['organization_id', ORG]]),
        );
      }
    });
  });

  describe('PUT /:id/teams (W11-TPL-D6)', () => {
    it('keeps the existing links when a new team id is unknown', async () => {
      const response = await request(app)
        .put(`/api/v1/service-types/${TYPE}/teams`)
        .send({ team_ids: [BAND, UNKNOWN] });

      expect(response.status).toBe(400);
      // The old HOSTS link would have been dropped before the insert failed.
      expect(deletes()).toHaveLength(0);
      expect(state.queries.some((query) => query.kind === 'insert')).toBe(false);
    });

    it('replaces the links when every new team exists', async () => {
      const OTHER = '00000000-0000-4000-8000-0000000000e3';
      state.knownTeams = [BAND, HOSTS, OTHER];

      const response = await request(app)
        .put(`/api/v1/service-types/${TYPE}/teams`)
        .send({ team_ids: [BAND, OTHER] });

      expect(response.status).toBe(200);
      const removed = deletes();
      expect(removed).toHaveLength(1);
      expect(removed[0]?.inValues).toEqual([HOSTS]);
      const added = state.queries.find((query) => query.kind === 'insert');
      expect(added?.inserted).toEqual([{ service_type_id: TYPE, team_id: OTHER, organization_id: ORG }]);
    });

    it('does not look teams up when nothing is being added', async () => {
      const response = await request(app)
        .put(`/api/v1/service-types/${TYPE}/teams`)
        .send({ team_ids: [BAND] });

      expect(response.status).toBe(200);
      expect(state.queries.some((query) => query.table === 'teams')).toBe(false);
      expect(deletes()).toHaveLength(1);
    });
  });
});
