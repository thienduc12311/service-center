import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { LocalizedError, type BlockoutSeriesRow, type MaintainBlockoutSeriesInput, type PreviewBlockoutSeriesInput } from '@service-center/shared';
import { api } from '../lib/api';
import { useAuth } from '../providers/AuthProvider';
import { Button, ChoiceSelect, ErrorNotice, Loading, PageHeader, Select } from '../components/ui';
import { Icon } from '../components/icons';
import { keys } from '../hooks/queries';
import { useFormatters } from '../i18n';

type Scope = 'occurrence' | 'future' | 'series';
const SCOPE_OPTIONS: readonly Scope[] = ['occurrence', 'future', 'series'];

type RecurrenceEnd = PreviewBlockoutSeriesInput['recurrence']['end'];

interface ChangeSeriesVariables {
  seriesId: string;
  input: MaintainBlockoutSeriesInput;
}

export const BlockoutSeriesPage = () => {
  const { seriesId } = useParams();
  const { organizationId } = useAuth();
  const queryClient = useQueryClient();
  const { t } = useTranslation('scheduling');
  const f = useFormatters();
  const query = useQuery({
    queryKey: [...keys.blockouts(organizationId, { scope: 'mine' }), 'series', seriesId],
    queryFn: seriesId ? () => api.getBlockoutSeries(seriesId) : skipToken, enabled: Boolean(organizationId && seriesId),
  });
  const [scope, setScope] = useState<Scope>('occurrence');
  const [occurrenceId, setOccurrenceId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('17:00');
  const [reason, setReason] = useState('');
  const rows = useMemo(() => query.data?.occurrences ?? [], [query.data]);

  useEffect(() => {
    const first = rows[0]; const series = query.data?.series;
    if (!first || !series || occurrenceId) return;
    setStartDate(first.local_start_date); setEndDate(first.local_end_date);
    setStartTime(first.local_start_time?.slice(0, 5) ?? '09:00'); setEndTime(first.local_end_time?.slice(0, 5) ?? '17:00');
    setReason(series.reason ?? '');
  }, [rows, query.data, occurrenceId]);

  const actualRows = useQuery({
    queryKey: keys.blockouts(organizationId, { scope: 'mine' }),
    queryFn: () => api.listBlockouts({ scope: 'mine' }), enabled: Boolean(organizationId),
  });
  const seriesRows = (actualRows.data ?? []).filter((row) => row.series_id === seriesId);
  useEffect(() => { if (!occurrenceId && seriesRows[0]) setOccurrenceId(seriesRows[0].id); }, [occurrenceId, seriesRows]);

  const change = useMutation({
    mutationFn: ({ seriesId: id, input }: ChangeSeriesVariables) => api.changeBlockoutSeries(id, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: keys.all(organizationId) });
      await query.refetch();
    },
  });
  const series = query.data?.series;
  const changeSeries = (current: BlockoutSeriesRow, input: MaintainBlockoutSeriesInput) => change.mutate({ seriesId: current.id, input });
  const recurrenceEnd = (current: BlockoutSeriesRow): RecurrenceEnd => {
    if (current.end_type === 'count' && current.occurrence_count !== null) {
      return { type: 'count', count: scope === 'future'
        ? Math.max(1, current.occurrence_count - Math.max(0, seriesRows.findIndex((row) => row.id === occurrenceId)))
        : current.occurrence_count };
    }
    if (current.until_date === null) throw new Error('Repeating blockout has neither an occurrence count nor an until date');
    return { type: 'until', until_date: current.until_date };
  };
  const replacement = (current: BlockoutSeriesRow): PreviewBlockoutSeriesInput => ({
    all_day: current.all_day, timezone: current.timezone, local_start_date: startDate,
    local_start_time: current.all_day ? null : startTime, local_end_date: endDate,
    local_end_time: current.all_day ? null : endTime, reason: reason.trim() || null,
    ambiguous_time_policy: current.ambiguous_time_policy,
    recurrence: {
      frequency: current.frequency, interval: current.interval_count, monthly_missing_date: 'skip',
      end: recurrenceEnd(current),
    },
  });
  const submitUpdate = (event: FormEvent) => {
    event.preventDefault(); if (!series) return;
    const common = { scope, expected_series_revision: series.revision, idempotency_key: crypto.randomUUID(), action: 'update' as const };
    if (scope === 'series') changeSeries(series, { ...common, scope, replacement: replacement(series) });
    else if (scope === 'future') changeSeries(series, { ...common, scope, occurrence_id: occurrenceId, replacement: replacement(series) });
    else changeSeries(series, { ...common, scope, occurrence_id: occurrenceId, replacement: {
      all_day: series.all_day, timezone: series.timezone, local_start_date: startDate,
      local_start_time: series.all_day ? null : startTime, local_end_date: endDate,
      local_end_time: series.all_day ? null : endTime, reason: reason.trim() || null,
      ambiguous_time_policy: series.ambiguous_time_policy,
    } });
  };
  const submitDelete = () => {
    if (!series) return;
    const common = { scope, expected_series_revision: series.revision, idempotency_key: crypto.randomUUID(), action: 'delete' as const };
    if (scope === 'series') changeSeries(series, { ...common, scope });
    else if (scope === 'future') changeSeries(series, { ...common, scope, occurrence_id: occurrenceId });
    else changeSeries(series, { ...common, scope, occurrence_id: occurrenceId });
  };

  if (query.isLoading || actualRows.isLoading) return <Loading />;
  if (!series) return <div className="space-y-4"><ErrorNotice error={query.error ?? new LocalizedError({ key: 'scheduling:blockoutSeries.notFound' })} /><Link className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline dark:text-brand-200" to="/settings"><Icon name="chevronLeft" className="size-4" />{t('blockoutSeries.backToSettings')}</Link></div>;

  return <div className="max-w-3xl space-y-6">
    <PageHeader back={{ to: '/settings', label: t('blockoutSeries.backToSettings') }} title={t('blockoutSeries.title')} subtitle={t(`blockoutSeries.subtitle.${series.frequency}`, { timezone: series.timezone })} />
    <section className="card overflow-hidden"><form className="space-y-4 p-5 sm:p-6" onSubmit={submitUpdate}>
      <label className="label">{t('blockoutSeries.changeLabel')}<ChoiceSelect className="input mt-1" value={scope} options={SCOPE_OPTIONS} optionLabel={(value) => t(`blockoutSeries.scope.${value}`)} onChange={setScope} /></label>
      {scope !== 'series' && (
        <label className="label">
          {t('blockoutSeries.occurrenceLabel')}
          <Select
            className="mt-1"
            value={occurrenceId}
            onChange={(id) => {
              setOccurrenceId(id);
              const row = seriesRows.find((item) => item.id === id);
              if (row) {
                setStartDate(row.local_start_date ?? '');
                setEndDate(row.local_end_date ?? '');
                setStartTime(row.local_start_time?.slice(0, 5) ?? '09:00');
                setEndTime(row.local_end_time?.slice(0, 5) ?? '17:00');
              }
            }}
            options={seriesRows.map((row) => ({
              value: row.id,
              label: row.local_start_date ? f.calendarDate(row.local_start_date, 'medium') : '',
            }))}
          />
        </label>
      )}
      <div className="grid gap-3 sm:grid-cols-2"><label className="label">{t('blockoutSeries.startDate')}<input className="input mt-1" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></label><label className="label">{series.all_day ? t('blockoutSeries.endDateExclusive') : t('blockoutSeries.endDate')}<input className="input mt-1" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} /></label>{!series.all_day && <><label className="label">{t('blockoutSeries.startTime')}<input className="input mt-1" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} /></label><label className="label">{t('blockoutSeries.endTime')}<input className="input mt-1" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} /></label></>}</div>
      <label className="label">{t('blockoutSeries.reason')}<input className="input mt-1" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} /></label>
      <ErrorNotice error={change.error} />
      <div className="-mx-5 -mb-5 flex flex-wrap items-center gap-2 border-t border-app-border bg-slate-50/70 px-5 py-3 sm:-mx-6 sm:-mb-6 sm:px-6 dark:bg-slate-950/30"><Button type="button" variant="ghost" icon="trash" className="text-rose-600 hover:!bg-rose-50 hover:!text-rose-700 dark:text-rose-400 dark:hover:!bg-rose-500/10" loading={change.isPending} onClick={submitDelete}>{t(`blockoutSeries.delete.${scope}`)}</Button><span className="flex-1" /><Button type="submit" loading={change.isPending}>{t(`blockoutSeries.save.${scope}`)}</Button></div>
    </form></section>
    <section className="card overflow-hidden"><h2 className="border-b border-app-border px-5 py-4 font-semibold text-slate-900 dark:text-white">{t('blockoutSeries.savedOccurrences')}</h2><ul className="row-list">{seriesRows.map((row) => <li key={row.id} className="flex items-center gap-3 px-5 py-2.5 text-sm text-slate-700 dark:text-slate-200"><Icon name="calendar" className="size-4 shrink-0 text-slate-400" />{row.all_day
      ? t('blockoutSeries.occurrenceAllDay', { date: row.local_start_date ? f.calendarDate(row.local_start_date, 'medium') : '' })
      : t('blockoutSeries.occurrenceTimed', { date: row.local_start_date ? f.calendarDate(row.local_start_date, 'medium') : '', start: row.local_start_time?.slice(0, 5) ?? '', end: row.local_end_time?.slice(0, 5) ?? '' })}</li>)}</ul></section>
  </div>;
};
