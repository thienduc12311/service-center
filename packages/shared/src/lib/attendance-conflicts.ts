import { z } from 'zod';
import type { AttendanceConflict } from '../types/attendance.js';

const attendanceConflictSchema: z.ZodType<AttendanceConflict> = z.object({
  candidate_key: z.string(),
  person_id: z.string(),
  kind: z.enum(['blockout', 'overlapping_commitment']),
  severity: z.enum(['blocking', 'warning']),
  plan_time_id: z.string().nullable(),
  interval_source: z.enum(['plan_time', 'untimed_fallback']),
  starts_at: z.string(),
  ends_at: z.string(),
  other_plan_id: z.string().nullable(),
  other_assignment_id: z.string().nullable(),
  other_plan_time_id: z.string().nullable(),
  other_time_kind: z.enum(['service', 'rehearsal', 'other']).nullable(),
  detail: z.string(),
  redacted: z.boolean(),
  override_permitted: z.boolean().optional(),
});

const attendanceConflictsSchema = z.array(attendanceConflictSchema);

/**
 * The conflicts a refused scheduling or time change carries in its error
 * `details`. Anything that is not a well-formed conflict list reads as none,
 * so the caller still shows the error message itself.
 */
export const attendanceConflictsFrom = (details: unknown): AttendanceConflict[] => {
  const parsed = attendanceConflictsSchema.safeParse(details);
  return parsed.success ? parsed.data : [];
};
