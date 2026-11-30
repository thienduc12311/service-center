import type { AttendanceConflict } from '../types/attendance.js';
import { attendanceConflictSchema } from '../schemas/attendance.js';

/**
 * The conflicts a refused scheduling or time change carries in its error
 * `details`. Each entry is checked on its own: a malformed one is dropped and
 * the rest are kept, so one unexpected value never hides every conflict.
 */
export const attendanceConflictsFrom = (details: unknown): AttendanceConflict[] => {
  if (!Array.isArray(details)) return [];
  return details.flatMap((entry): AttendanceConflict[] => {
    const parsed = attendanceConflictSchema.safeParse(entry);
    return parsed.success ? [parsed.data] : [];
  });
};
