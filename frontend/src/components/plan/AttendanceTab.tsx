import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ApiError,
  ATTENDANCE_STATUSES,
  attendanceBatchFingerprint,
  attendanceChanges,
  markEveryoneAttendance,
  rebaseAttendanceDraft,
  recordAttendanceBody,
  setAttendanceMark,
  type AttendanceBatchResult,
  type AttendanceDraft,
  type AttendanceSheet,
  type AttendanceSheetRow,
  type AttendanceStatus,
  type PlanDetail,
  type SupersededAttendanceMark,
} from '@service-center/shared';
import { api } from '../../lib/api';
import { keys } from '../../hooks/queries';
import { useAuth } from '../../providers/AuthProvider';
import { Badge, Button, ErrorNotice, Loading, Modal, Segmented, type TabItem } from '../ui';
import { Icon } from '../icons';
import { assignmentTone } from '../../lib/format';
import { groupBy } from '../../lib/grouping';
import { matchesSearch } from '../../lib/search';
import { useFormatters } from '../../i18n';
import { timeKindLabel } from './attendance';

export interface AttendanceTabProps {
  plan: PlanDetail;
}

const STATUS_TONES: Record<AttendanceStatus, string> = {
  present: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30',
  absent: 'bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30',
  unknown: 'bg-slate-100 text-slate-600 ring-slate-500/20 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-600/40',
};
const RESPONSE_KEYS = {
  confirmed: 'responses.confirmed',
  unconfirmed: 'responses.pending',
  declined: 'responses.declined',
} as const;

/** The status filter: a recorded (or drafted) status, not yet marked, or everyone. */
type AttendanceFilter = 'all' | AttendanceStatus | 'unmarked';
const ATTENDANCE_FILTERS: readonly AttendanceFilter[] = ['all', ...ATTENDANCE_STATUSES, 'unmarked'];

/** The status a row shows now: the unsaved choice, else the saved record, else none. */
const shownStatus = (row: AttendanceSheetRow, draft: AttendanceDraft): AttendanceStatus | null =>
  draft[row.person_id]?.status ?? row.record?.status ?? null;

const matchesFilter = (filter: AttendanceFilter, status: AttendanceStatus | null): boolean =>
  filter === 'all' || (filter === 'unmarked' ? status === null : status === filter);

interface AttendanceTeam {
  id: string;
  name: string;
}

/**
 * The team a row is listed under: the team it is marked through, else its
 * first role. A person on two teams appears once, so there is one set of
 * buttons per person.
 */
const rowTeam = (row: AttendanceSheetRow): AttendanceTeam => {
  const role = row.roles.find((candidate) => candidate.team_id === row.mark_team_id) ?? row.roles[0];
  return role ? { id: role.team_id, name: role.team_name } : { id: '', name: '' };
};

/** The idempotency key of the batch being saved, and the content it was minted for. */
interface BatchKey {
  fingerprint: string;
  key: string;
}

/**
 * F16: actual attendance at one plan time. One row per Person (several
 * positions show as several roles), separate from their answer. Changes are
 * reviewed and saved as one batch: all apply or none do.
 */
export const AttendanceTab = ({ plan }: AttendanceTabProps) => {
  const { t } = useTranslation(['reports', 'common']);
  const formatters = useFormatters();
  const { organizationId } = useAuth();
  const queryClient = useQueryClient();
  const [timeId, setTimeId] = useState<string | null>(null);
  const [draft, setDraft] = useState<AttendanceDraft>({});
  const [reason, setReason] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [historyFor, setHistoryFor] = useState<AttendanceSheetRow | null>(null);
  // One key per batch content, so a retried save is answered with the first result
  // and a different batch never reuses a key (shared `attendanceBatchFingerprint`).
  const batchKey = useRef<BatchKey | null>(null);
  // Choices dropped after a stale refusal because someone else changed those records.
  const [superseded, setSuperseded] = useState<SupersededAttendanceMark[] | null>(null);
  const [saved, setSaved] = useState<AttendanceBatchResult | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<AttendanceFilter>('all');

  const sheet = useQuery({
    queryKey: keys.attendance(organizationId, plan.id, timeId),
    queryFn: () => api.attendanceSheet(plan.id, timeId ?? undefined),
  });
  const data = sheet.data;
  useEffect(() => {
    setDraft({});
    setSuperseded(null);
    setSaved(null);
  }, [data?.time.id]);

  const changes = useMemo(() => (data ? attendanceChanges(data, draft) : []), [data, draft]);
  const filterCounts = useMemo(() => {
    const counts = new Map<AttendanceFilter, number>(ATTENDANCE_FILTERS.map((value) => [value, 0]));
    for (const row of data?.rows ?? []) {
      const status = shownStatus(row, draft);
      for (const value of ATTENDANCE_FILTERS) if (matchesFilter(value, status)) counts.set(value, (counts.get(value) ?? 0) + 1);
    }
    return counts;
  }, [data, draft]);
  const teamGroups = useMemo(() => {
    const rows = (data?.rows ?? []).filter(
      (row) =>
        matchesFilter(filter, shownStatus(row, draft)) &&
        matchesSearch(search, [row.person_name, ...row.roles.map((role) => role.position_name)]),
    );
    return groupBy(rows, (row) => rowTeam(row).id)
      .map((group) => ({ ...group, name: group.items[0] ? rowTeam(group.items[0]).name : '' }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [data, draft, filter, search]);
  const shownRows = teamGroups.reduce((sum, group) => sum + group.items.length, 0);

  const save = useMutation({
    mutationFn: (sheetTimeId: string) => {
      const fingerprint = attendanceBatchFingerprint(sheetTimeId, changes, reason);
      if (batchKey.current?.fingerprint !== fingerprint) batchKey.current = { fingerprint, key: crypto.randomUUID() };
      return api.recordAttendance(plan.id, recordAttendanceBody(sheetTimeId, changes, reason, batchKey.current.key));
    },
    onSuccess: async (result) => {
      setReviewing(false);
      setDraft({});
      setReason('');
      setSuperseded(null);
      setSaved(result);
      batchKey.current = null;
      await queryClient.invalidateQueries({ queryKey: keys.attendance(organizationId, plan.id, timeId) });
    },
  });
  const stale = save.error instanceof ApiError && save.error.code === 'attendance_revision_stale';
  // No answer: the batch may have landed. Saving again replays the same key.
  const uncertain = save.isError && !(save.error instanceof ApiError && save.error.status < 500);

  const reloadAfterStale = async () => {
    save.reset();
    setReviewing(false);
    const latest = await sheet.refetch();
    if (!latest.data) return;
    const rebased = rebaseAttendanceDraft(latest.data, draft);
    setDraft(rebased.draft);
    setSuperseded(rebased.superseded);
  };

  if (sheet.isLoading) return <Loading label={t('attendance.loading')} />;
  if (sheet.error) {
    return (
      <div className="space-y-3">
        <ErrorNotice error={sheet.error} />
        <Button variant="secondary" onClick={() => sheet.refetch()}>{t('common:actions.retry')}</Button>
      </div>
    );
  }
  if (!data) return null;

  const setAll = (status: AttendanceStatus) => setDraft((current) => markEveryoneAttendance(data, current, status));
  const filterItems: TabItem<AttendanceFilter>[] = ATTENDANCE_FILTERS.map((value) => ({
    value,
    label: value === 'all' ? t('attendance.filter.all') : value === 'unmarked' ? t('attendance.counts.notMarked') : t(`attendance.status.${value}`),
    count: filterCounts.get(value) ?? 0,
  }));

  return (
    <section aria-labelledby="attendance-heading" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="attendance-heading" className="text-base font-semibold text-slate-900 dark:text-white">{t('attendance.title')}</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">{t('attendance.intro')}</p>
        </div>
        <label className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300">
          {t('attendance.time')}
          <select
            className="input w-auto"
            value={data.time.id}
            onChange={(event) => setTimeId(event.target.value)}
            aria-label={t('attendance.planTime')}
          >
            {data.times.map((time) => (
              <option key={time.id} value={time.id}>
                {t('attendance.timeOption', { name: time.name ?? timeKindLabel(time.kind), time: formatters.dateTime(time.starts_at) })}
              </option>
            ))}
          </select>
        </label>
      </div>

      <AttendanceCountsBar sheet={data} />

      {data.rows.length === 0 ? (
        <p className="card border-dashed px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
          {data.hidden_people ? t('attendance.nobodyOnYourTeams') : t('attendance.nobody')}
        </p>
      ) : (
        <>
          {data.can_mark_any && (
            <div className="surface-inset flex flex-wrap items-center gap-2 px-3 py-2.5 text-sm">
              <span className="section-label mr-1">{t('attendance.markEveryone')}</span>
              {ATTENDANCE_STATUSES.map((status) => (
                <Button key={status} variant="secondary" size="sm" onClick={() => setAll(status)}>
                  {t(`attendance.status.${status}`)}
                </Button>
              ))}
              {changes.length > 0 && (
                <Button variant="ghost" size="sm" onClick={() => setDraft({})}>{t('attendance.discardChanges')}</Button>
              )}
            </div>
          )}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative min-w-0 flex-1 lg:max-w-sm">
              <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                className="input !pl-9"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t('attendance.searchPlaceholder')}
                aria-label={t('attendance.searchLabel')}
              />
            </div>
            <div className="scrollbar-none -mx-1 overflow-x-auto px-1">
              <Segmented label={t('attendance.filter.label')} items={filterItems} value={filter} onChange={setFilter} />
            </div>
          </div>
          {shownRows === 0 ? (
            <p className="card border-dashed px-4 py-6 text-center text-sm text-slate-500 dark:text-slate-400">{t('attendance.noMatch')}</p>
          ) : (
            teamGroups.map((group) => (
              <section key={group.key} aria-label={group.name} className="card overflow-hidden">
                <h3 className="flex items-center justify-between border-b border-app-border bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-800 dark:bg-slate-900/50 dark:text-slate-100">
                  {group.name}
                  <span className="text-xs font-normal text-slate-500 tabular-nums dark:text-slate-400">
                    {t('common:count.people', { count: group.items.length })}
                  </span>
                </h3>
                <ul className="row-list">
                  {group.items.map((row) => (
                    <AttendanceRowView
                      key={row.person_id}
                      row={row}
                      draft={draft[row.person_id]?.status}
                      onChange={(status) => {
                        setSaved(null);
                        setDraft((current) => setAttendanceMark(current, row, status));
                      }}
                      onHistory={() => setHistoryFor(row)}
                    />
                  ))}
                </ul>
              </section>
            ))
          )}
        </>
      )}

      {data.hidden_people > 0 && (
        <p className="text-xs text-slate-500 dark:text-slate-400">{t('attendance.hiddenPeople', { count: data.hidden_people })}</p>
      )}
      {data.orphaned_records.length > 0 && (
        <div className="text-xs text-slate-500 dark:text-slate-400">
          {t('attendance.orphaned', {
            list: formatters.list(
              data.orphaned_records.map((record) =>
                t('attendance.personStatus', { name: record.person_name, status: t(`attendance.status.${record.status}`) }),
              ),
            ),
          })}
        </div>
      )}

      {superseded && (
        <div role="alert" className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-inset ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-200 dark:ring-amber-500/25">
          <p>{t('attendance.staleKept')}</p>
          {superseded.length > 0 && (
            <ul className="mt-1 list-disc pl-5">
              {superseded.map((mark) => (
                <li key={mark.personId}>{supersededText(t, mark)}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {saved && (
        <p role="status" className="inline-flex items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-300">
          <Icon name="check" className="size-4" />
          {saved.replayed ? t('attendance.savedReplayed') : t('attendance.saved', { count: saved.applied })}
        </p>
      )}

      {changes.length > 0 && (
        <div className="animate-pop-in sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900 px-4 py-3 text-sm text-white shadow-xl shadow-slate-900/20 ring-1 ring-white/10 dark:bg-slate-800">
          <span>{t('attendance.unsavedChanges', { count: changes.length })}</span>
          <Button icon="check" onClick={() => setReviewing(true)}>{t('attendance.reviewAndSave')}</Button>
        </div>
      )}

      <Modal
        open={reviewing}
        title={t('attendance.saveTitle')}
        onClose={() => setReviewing(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setReviewing(false)}>{t('common:actions.back')}</Button>
            {stale ? (
              <Button onClick={() => void reloadAfterStale()}>{t('attendance.reload')}</Button>
            ) : (
              <Button loading={save.isPending} onClick={() => save.mutate(data.time.id)}>
                {uncertain ? t('attendance.tryAgain') : t('attendance.saveChanges', { count: changes.length })}
              </Button>
            )}
          </>
        }
      >
        <ul className="mb-3 space-y-1 text-sm">
          {changes.map(({ row, status }) => (
            <li key={row.person_id}>
              {row.record
                ? t('attendance.changeFrom', { name: row.person_name, from: t(`attendance.status.${row.record.status}`) })
                : t('attendance.changeNew', { name: row.person_name })}{' '}
              <strong>{t(`attendance.status.${status}`)}</strong>
            </li>
          ))}
        </ul>
        <label className="field">
          {t('attendance.reason')}
          <input className="input" maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
        </label>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{t('attendance.allOrNothing')}</p>
        {stale ? (
          <p role="alert" className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-inset ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-200 dark:ring-amber-500/25">
            {t('attendance.stale')}
          </p>
        ) : uncertain ? (
          <p role="alert" className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-inset ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-200 dark:ring-amber-500/25">
            {t('attendance.uncertain')}
          </p>
        ) : (
          <div className="mt-3"><ErrorNotice error={save.error} /></div>
        )}
      </Modal>

      {historyFor && <AttendanceHistoryModal planId={plan.id} timeId={data.time.id} row={historyFor} onClose={() => setHistoryFor(null)} />}
    </section>
  );
};

/** "Sam: you chose Present; now Absent (by Jordan)" — one choice dropped after a stale refusal. */
const supersededText = (t: TFunction<['reports', 'common']>, mark: SupersededAttendanceMark): string => {
  const mine = t(`attendance.status.${mark.mine}`);
  if (mark.removed) return t('attendance.supersededRemoved', { name: mark.personName, mine });
  if (!mark.saved) return t('attendance.supersededNew', { name: mark.personName, mine });
  return t('attendance.superseded', {
    name: mark.personName,
    mine,
    saved: t(`attendance.status.${mark.saved}`),
    by: mark.savedBy ?? t('attendance.someone'),
  });
};

interface AttendanceCountsBarProps {
  sheet: AttendanceSheet;
}

const AttendanceCountsBar = ({ sheet }: AttendanceCountsBarProps) => {
  const { t } = useTranslation('reports');
  const formatters = useFormatters();
  return (
    <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
      {(
        [
          ['scheduledPeople', sheet.counts.scheduled_people],
          ['present', sheet.counts.present],
          ['absent', sheet.counts.absent],
          ['unknown', sheet.counts.unknown],
          ['notMarked', sheet.counts.unmarked],
        ] as const
      ).map(([key, value]) => (
        <div key={key} className="card px-4 py-3">
          <dt className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">{t(`attendance.counts.${key}`)}</dt>
          <dd className="mt-0.5 text-2xl font-semibold tracking-tight tabular-nums text-slate-900 dark:text-white">{formatters.number(value)}</dd>
        </div>
      ))}
    </dl>
  );
};

interface AttendanceRowViewProps {
  row: AttendanceSheetRow;
  draft: AttendanceStatus | undefined;
  onChange: (status: AttendanceStatus) => void;
  onHistory: () => void;
}

const AttendanceRowView = ({ row, draft, onChange, onHistory }: AttendanceRowViewProps) => {
  const { t } = useTranslation('reports');
  const formatters = useFormatters();
  const current = draft ?? row.record?.status ?? null;
  const changed = draft !== undefined && draft !== row.record?.status;
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0">
        <p className="font-medium text-slate-900 dark:text-white">
          {row.person_name}
          {row.archived && <span className="ml-2 text-xs text-slate-400 dark:text-slate-500">{t('attendance.archived')}</span>}
        </p>
        <ul className="mt-1 flex flex-wrap gap-2 text-xs text-slate-500 dark:text-slate-400">
          {row.roles.map((role) => (
            <li key={role.assignment_id} className="flex items-center gap-1">
              {role.team_name}
              {role.position_name ? ` · ${role.position_name}` : ''}
              <Badge tone={assignmentTone[role.response]}>{t(RESPONSE_KEYS[role.response])}</Badge>
            </li>
          ))}
        </ul>
        {row.record && (
          <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
            {t(`attendance.recorded.${row.record.status}`, {
              name: row.record.marked_by_name ?? t('attendance.someone'),
              time: formatters.dateTime(row.record.marked_at),
            })}{' '}
            ·{' '}
            <button type="button" className="underline" onClick={onHistory}>{t('attendance.history')}</button>
          </p>
        )}
      </div>
      {row.mark_team_id ? (
        <div role="radiogroup" aria-label={t('attendance.rowLabel', { name: row.person_name })} className="flex flex-wrap gap-1">
          {ATTENDANCE_STATUSES.map((status) => (
            <button
              key={status}
              type="button"
              role="radio"
              aria-checked={current === status}
              onClick={() => onChange(status)}
              className={`min-h-9 rounded-lg px-3 text-sm ring-1 ring-inset transition ${
                current === status ? STATUS_TONES[status] + ' font-semibold' : 'text-slate-600 ring-slate-300 hover:bg-slate-50 dark:text-slate-300 dark:ring-slate-700 dark:hover:bg-slate-800'
              }`}
            >
              {t(`attendance.status.${status}`)}
            </button>
          ))}
          {changed && <span className="sr-only">{t('attendance.unsaved')}</span>}
        </div>
      ) : row.record ? (
        <Badge tone={STATUS_TONES[row.record.status]}>{t(`attendance.status.${row.record.status}`)}</Badge>
      ) : (
        <span className="text-xs text-slate-400 dark:text-slate-500">{t('attendance.counts.notMarked')}</span>
      )}
    </li>
  );
};

interface AttendanceHistoryModalProps {
  planId: string;
  timeId: string;
  row: AttendanceSheetRow;
  onClose: () => void;
}

const AttendanceHistoryModal = ({ planId, timeId, row, onClose }: AttendanceHistoryModalProps) => {
  const { t } = useTranslation('reports');
  const formatters = useFormatters();
  const { organizationId } = useAuth();
  const history = useQuery({
    queryKey: keys.attendanceHistory(organizationId, planId, timeId, row.person_id),
    queryFn: () => api.attendanceHistory(planId, timeId, row.person_id),
  });
  return (
    <Modal open title={t('attendance.historyTitle', { name: row.person_name })} onClose={onClose}>
      {history.isLoading ? (
        <Loading />
      ) : history.error ? (
        <ErrorNotice error={history.error} />
      ) : (
        <ol className="space-y-2 text-sm">
          {(history.data ?? []).map((event) => (
            <li key={event.id}>
              <strong>
                {event.previous_status
                  ? t('attendance.transition', {
                      from: t(`attendance.status.${event.previous_status}`),
                      to: t(`attendance.status.${event.status}`),
                    })
                  : t(`attendance.status.${event.status}`)}
              </strong>{' '}
              {event.team_name
                ? t('attendance.byWithTeam', {
                    name: event.actor_name ?? t('attendance.someone'),
                    team: event.team_name,
                    time: formatters.dateTime(event.occurred_at),
                  })
                : t('attendance.by', { name: event.actor_name ?? t('attendance.someone'), time: formatters.dateTime(event.occurred_at) })}
              {event.reason && <p className="text-xs text-slate-500 dark:text-slate-400">“{event.reason}”</p>}
            </li>
          ))}
        </ol>
      )}
    </Modal>
  );
};
