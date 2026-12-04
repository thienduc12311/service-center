import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Db } from '../lib/supabase.js';

// Hoisted above the imports: the service module loads the environment config.
vi.hoisted(() => {
  process.env.NODE_ENV ||= 'test';
  process.env.SUPABASE_URL ||= 'http://127.0.0.1:54321';
  process.env.SUPABASE_ANON_KEY ||= 'test-anon-key-that-is-long-enough';
  process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'test-service-role-key-long-enough';
  process.env.CRON_SECRET ||= 'test-worker-secret-long-enough';
});

/**
 * W11-ORDER-D1: the schedule read dropped `service_segment`, and timing reads a
 * missing segment as `service` (`planOrder`'s `segmentOf`), so every before- and
 * after-service item was timed inside the service — the run sheet
 * (`publication.ts`) and `GET /plans/:id/schedule` disagreed about the same plan.
 */

const ORG = '00000000-0000-4000-8000-000000000001';
const PLAN = '00000000-0000-4000-8000-0000000000b1';
const TIME = '00000000-0000-4000-8000-0000000000c1';

let selected = '';

const planRow = () => ({
  id: PLAN,
  content_revision: 4,
  times: [
    {
      id: TIME,
      kind: 'service',
      name: 'Morning',
      starts_at: '2026-12-06T15:00:00Z',
      ends_at: '2026-12-06T16:30:00Z',
    },
  ],
  items: [
    { id: 'i1', item_type: 'other', title: 'Call time', sort_order: 1, length_seconds: 600, song_id: null, arrangement_id: null, service_segment: 'pre', arrangement: null, item_times: [] },
    { id: 'i2', item_type: 'other', title: 'Welcome', sort_order: 2, length_seconds: 300, song_id: null, arrangement_id: null, service_segment: 'service', arrangement: null, item_times: [] },
    { id: 'i3', item_type: 'other', title: 'Tear down', sort_order: 3, length_seconds: 900, song_id: null, arrangement_id: null, service_segment: 'post', arrangement: null, item_times: [] },
  ],
});

/**
 * Answers like PostgREST: a column the select does not name does not come back.
 * That is what makes these regression tests — drop `service_segment` from
 * `PLAN_SCHEDULE_SELECT` again and all three fail.
 */
const rowForSelect = () => {
  const row = planRow();
  if (selected.includes('service_segment')) return row;
  return { ...row, items: row.items.map(({ service_segment: _dropped, ...item }) => item) };
};

const fakeDb = (): Db => ({
  from: () => {
    const chain = {
      select: (columns: string) => {
        selected = columns;
        return chain;
      },
      eq: () => chain,
      in: () => chain,
      maybeSingle: () => Promise.resolve({ data: rowForSelect(), error: null }),
      single: () => Promise.resolve({ data: rowForSelect(), error: null }),
      then: (resolve: (value: { data: unknown; error: null }) => unknown) => resolve({ data: [], error: null }),
    };
    return chain;
  },
  rpc: () => Promise.resolve({ data: null, error: null }),
}) as unknown as Db;

describe('plan schedule read (W11-ORDER-D1)', () => {
  beforeEach(() => {
    selected = '';
  });

  it('asks the database for each item’s service segment', async () => {
    const { fetchPlanForSchedule } = await import('./plans.js');

    await fetchPlanForSchedule(fakeDb(), ORG, PLAN);

    expect(selected).toContain('service_segment');
  });

  it('keeps the segment on the items it returns, so timing can place them', async () => {
    const { fetchPlanForSchedule } = await import('./plans.js');

    const plan = await fetchPlanForSchedule(fakeDb(), ORG, PLAN);

    expect(plan.items.map((item) => item.service_segment)).toEqual(['pre', 'service', 'post']);
  });

  it('times a before-service item ahead of the service, not inside it', async () => {
    const { fetchPlanForSchedule } = await import('./plans.js');
    const { planScheduleFor } = await import('./plan-items.js');

    const plan = await fetchPlanForSchedule(fakeDb(), ORG, PLAN);
    const { selected: schedule } = planScheduleFor(plan, TIME);
    const at = (id: string) => schedule.items.find((item) => item.item_id === id)?.starts_at;

    // Call time runs before 15:00; the welcome opens the service itself.
    expect(at('i1') && Date.parse(at('i1') as string)).toBeLessThan(Date.parse('2026-12-06T15:00:00Z'));
    expect(at('i2')).toBe('2026-12-06T15:00:00.000Z');
    // Tear down follows the service rather than sharing its window.
    expect(at('i3') && Date.parse(at('i3') as string)).toBeGreaterThanOrEqual(Date.parse('2026-12-06T15:05:00Z'));
    // The segment totals are kept apart rather than all counted as service.
    expect(schedule.pre_seconds).toBe(600);
    expect(schedule.service_seconds).toBe(300);
    expect(schedule.post_seconds).toBe(900);
  });
});
