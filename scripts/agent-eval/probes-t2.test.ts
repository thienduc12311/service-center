import { describe, expect, it } from 'vitest';
import { createPlanSchema, duplicatePlanSchema, listPlansQuerySchema, planTimeSchema, updatePlanSchema } from '../index.js';

const MESSAGE = 'Include a time and a UTC offset, for example 2040-08-04T10:00:00-05:00';
const messages = (r: { success: boolean; error?: { issues: { message: string }[] } }): string[] => r.error?.issues.map((i) => i.message) ?? [];

describe('hidden probe', () => {
  it('accepts offset forms', () => {
    for (const v of ['2040-08-04T10:00:00Z', '2040-08-04T10:00:00.000Z', '2040-08-04T10:00:00-05:00', '2040-08-04T10:00+0700', '2040-08-04 10:00:00+07:00']) {
      expect(createPlanSchema.safeParse({ title: 'x', service_date: v }).success, v).toBe(true);
    }
  });
  it('refuses offsetless forms with the message', () => {
    for (const v of ['2040-08-04', '2040-08-18T10:00:00', '2040-08-18T10:00', '2040-08-18 10:00:00']) {
      const r = createPlanSchema.safeParse({ title: 'x', service_date: v });
      expect(r.success, v).toBe(false);
      expect(messages(r), v).toContain(MESSAGE);
    }
  });
  it('applies to create, update, duplicate and every plan time', () => {
    expect(updatePlanSchema.safeParse({ service_date: '2040-08-18T10:00:00' }).success).toBe(false);
    expect(updatePlanSchema.safeParse({ service_date: '2040-08-18T10:00:00Z' }).success).toBe(true);
    expect(duplicatePlanSchema.safeParse({ service_date: '2040-08-04' }).success).toBe(false);
    expect(planTimeSchema.safeParse({ starts_at: '2040-08-18T10:00:00', ends_at: '2040-08-18T11:00:00Z' }).success).toBe(false);
    expect(planTimeSchema.safeParse({ starts_at: '2040-08-18T10:00:00Z', ends_at: '2040-08-18T11:00:00' }).success).toBe(false);
    expect(planTimeSchema.safeParse({ starts_at: '2040-08-18T10:00:00-05:00', ends_at: '2040-08-18T11:00:00-05:00' }).success).toBe(true);
  });
  it('list filters still accept date-only', () => {
    expect(listPlansQuerySchema.safeParse({ from: '2040-08-04', to: '2040-08-18' }).success).toBe(true);
  });
});
