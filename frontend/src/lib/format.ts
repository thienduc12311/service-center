import type { AssignmentStatus, PlanStatus } from '@service-center/shared';

export const initials = (name: string | null | undefined, fallback = '?'): string => {
  if (!name?.trim()) return fallback;
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts.at(-1)?.[0] ?? '') : '')).toUpperCase();
};

export const assignmentTone: Record<AssignmentStatus, string> = {
  confirmed: 'status-confirmed ring-emerald-600/20 dark:ring-emerald-400/25',
  declined: 'status-declined ring-rose-600/20 dark:ring-rose-400/25',
  unconfirmed: 'status-unconfirmed ring-amber-600/25 dark:ring-amber-400/25',
};

/** Solid dots for dense lists, where the pale badge tones disappear. */
export const assignmentDot: Record<AssignmentStatus, string> = {
  confirmed: 'bg-emerald-500 shadow-[0_0_0_2px_rgb(16_185_129/0.18)]',
  declined: 'bg-rose-500 shadow-[0_0_0_2px_rgb(244_63_94/0.18)]',
  unconfirmed: 'bg-amber-400 shadow-[0_0_0_2px_rgb(251_191_36/0.22)]',
};

export const planTone: Record<PlanStatus, string> = {
  draft: 'bg-slate-100/90 text-slate-600 ring-slate-500/20 dark:bg-slate-800/80 dark:text-slate-300 dark:ring-slate-600/40',
  published: 'status-published ring-brand-600/20 dark:ring-brand-400/30',
  archived: 'bg-slate-100/80 text-slate-400 ring-slate-400/20 dark:bg-slate-800/60 dark:text-slate-500 dark:ring-slate-700/40',
};

/** Deterministic colour per person, so avatars stay stable between renders. */
export const avatarColor = (seed: string): string => {
  const first = 'bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-200';
  const palette = [
    first,
    'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200',
    'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200',
    'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-200',
    'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200',
    'bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-200',
  ];
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return palette[hash % palette.length] ?? first;
};
