import { describe, expect, it } from 'vitest';
import type { AttendanceConflict } from '../types/attendance.js';
import { attendanceConflictsFrom } from './attendance-conflicts.js';

const conflict: AttendanceConflict = {
  candidate_key: 'c1',
  person_id: 'p1',
  kind: 'blockout',
  severity: 'blocking',
  plan_time_id: null,
  interval_source: 'plan_time',
  starts_at: '2026-12-06T09:00:00Z',
  ends_at: '2026-12-06T10:00:00Z',
  other_plan_id: null,
  other_assignment_id: null,
  other_plan_time_id: null,
  other_time_kind: null,
  detail: 'Away',
  redacted: true,
  override_permitted: false,
};

describe('attendanceConflictsFrom', () => {
  it('returns a well-formed conflict list', () => {
    expect(attendanceConflictsFrom([conflict])).toEqual([conflict]);
  });

  it('reads missing or malformed details as no conflicts', () => {
    expect(attendanceConflictsFrom(undefined)).toEqual([]);
    expect(attendanceConflictsFrom({ conflicts: [conflict] })).toEqual([]);
    expect(attendanceConflictsFrom([{ ...conflict, severity: 'fatal' }])).toEqual([]);
  });
});
