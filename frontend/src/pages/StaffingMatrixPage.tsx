import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type {
  AssignmentVisibility,
  AttendanceConflict,
  Paginated,
  PlanSummary,
  StaffingMatrixAction,
  StaffingMatrixFilters,
  StaffingMatrixPlan,
  StaffingMatrixPreview,
} from '@service-center/shared';
import { api } from '../lib/api';
import { keys, useServiceTypes, useStaffingMatrix, useStaffingMatrixViews, useTeams } from '../hooks/queries';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { FIRST_PAGE, hasPreviousPage, nextPage, pageNumber, previousPage, type CursorStack } from '../lib/cursor-stack';
import {
  defaultMatrixFilters,
  isPlanLimitError,
  STAFFING_MATRIX_PLAN_LIMIT,
} from '../lib/staffing-window';
import { useAuth } from '../providers/AuthProvider';
import { Badge, Button, ChoiceSelect, EmptyState, ErrorNotice, Modal, Notice, PageHeader, Select, SkeletonList } from '../components/ui';
import { Icon } from '../components/icons';
import { assignmentTone } from '../lib/format';
import { useFormatters, useStructuredText } from '../i18n';
import { staffingMatrixItemWarnings } from '@service-center/shared';

/** People pages, remembered per person search: a new search starts again at the first page. */
interface PeoplePaging {
  search: string;
  stack: CursorStack;
}

const dateInput = (value: string): string => value.slice(0, 10);
const dateStart = (value: string): string => new Date(`${value}T00:00:00`).toISOString();
const dateEnd = (value: string): string => new Date(`${value}T23:59:59.999`).toISOString();
const cellKey = (personId: string, planId: string): string => `${personId}:${planId}`;

const VISIBILITY_OPTIONS: readonly AssignmentVisibility[] = ['prepared', 'released'];

/** One plan column of the grid, with its staffing totals. */
interface PlanColumn {
  plan: StaffingMatrixPlan;
  totals: { needed: number; staffed: number; prepared: number };
}

export const StaffingMatrixPage = () => {
  const { t } = useTranslation(['staffing', 'common']);
  const { date, dateTime } = useFormatters();
  const structured = useStructuredText();
  const { organizationId } = useAuth();
  const client = useQueryClient();
  const [filters, setFilters] = useState<StaffingMatrixFilters>(() => defaultMatrixFilters());
  const [personSearch, setPersonSearch] = useState('');
  const search = useDebouncedValue(personSearch.trim());
  const [paging, setPaging] = useState<PeoplePaging>({ search: '', stack: FIRST_PAGE });
  const pages = paging.search === search ? paging.stack : FIRST_PAGE;
  const setPages = (stack: CursorStack) => setPaging({ search, stack });
  const resetPages = () => setPages(FIRST_PAGE);
  const [planPage, setPlanPage] = useState<Paginated<PlanSummary> | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [preview, setPreview] = useState<StaffingMatrixPreview | null>(null);
  const [commitKey, setCommitKey] = useState('');
  const [viewName, setViewName] = useState('');
  const [teamId, setTeamId] = useState('');
  const [positionId, setPositionId] = useState('');
  const [visibility, setVisibility] = useState<AssignmentVisibility>('prepared');
  const [notify, setNotify] = useState(true);
  const gridRef = useRef<HTMLTableElement>(null);
  const matrixFilters = useMemo<StaffingMatrixFilters>(() => ({
    ...filters,
    plan_ids: planPage?.data.map((plan) => plan.id) ?? filters.plan_ids,
    search: search || null,
  }), [filters, planPage, search]);
  const input = useMemo(
    () => ({ filters: matrixFilters, ...(pages.current ? { cursor: pages.current } : {}), page_size: 25 }),
    [matrixFilters, pages],
  );
  const matrix = useStaffingMatrix(input);
  const planLimitHit = isPlanLimitError(matrix.error);
  // The plan list orders by service date and id, so plans at the same instant
  // can span pages. Pin each page by ID within the original date range.
  const fitWindow = useMutation({
    mutationFn: (page: number): Promise<Paginated<PlanSummary>> => {
      const serviceTypeId = filters.service_type_ids.length === 1 ? filters.service_type_ids[0] : undefined;
      return api.listPlans({
        from: filters.from, to: filters.to, order: 'asc', page, per_page: STAFFING_MATRIX_PLAN_LIMIT,
        ...(serviceTypeId ? { service_type_id: serviceTypeId } : {}),
      });
    },
  });
  const showPlanPage = (page: number) => fitWindow.mutate(page, {
    onSuccess: (next) => {
      if (next.data.length > 0) {
        resetPages();
        setSelected(new Set());
        setPlanPage(next);
      } else {
        // If plans were removed while paging, keep the current columns.
        setPlanPage((current) => current && { ...current, total: next.total });
      }
    },
  });
  const resetPlanPages = () => {
    fitWindow.reset();
    setPlanPage(null);
    resetPages();
  };
  const changeRange = (next: StaffingMatrixFilters) => {
    resetPlanPages();
    setFilters({ ...next, plan_ids: [] });
  };
  const laterPlans = planPage && planPage.page * planPage.per_page < planPage.total;
  const views = useStaffingMatrixViews();
  const teams = useTeams();
  const serviceTypes = useServiceTypes();
  const assignmentsByCell = useMemo(() => {
    const map = new Map<string, NonNullable<typeof matrix.data>['assignments']>();
    for (const assignment of matrix.data?.assignments ?? []) {
      const key = cellKey(assignment.person_id, assignment.plan_id);
      map.set(key, [...(map.get(key) ?? []), assignment]);
    }
    return map;
  }, [matrix.data]);
  const conflictsByCell = useMemo(() => new Map((matrix.data?.conflicts ?? []).map((cell) => [cell.key, cell.conflicts])), [matrix.data]);
  const planColumns = useMemo(() => (matrix.data?.plans ?? []).map((plan): PlanColumn => {
    const requests = (matrix.data?.assignments ?? []).filter((assignment) => assignment.plan_id === plan.id);
    return { plan, totals: {
      needed: plan.needs.reduce((sum, need) => sum + need.needed, 0),
      staffed: requests.length,
      prepared: requests.filter((assignment) => assignment.visibility === 'prepared').length,
    } };
  }), [matrix.data]);
  const nextCursor = matrix.data?.next_cursor;
  const selectedTeam = teams.data?.find((team) => team.id === teamId);

  const previewMutation = useMutation({
    mutationFn: (actions: StaffingMatrixAction[]) => api.previewStaffingMatrix({ actions }),
    onSuccess: (result) => { setPreview(result); setCommitKey(crypto.randomUUID()); },
  });
  const commitMutation = useMutation({
    mutationFn: (reviewed: StaffingMatrixPreview) => api.commitStaffingMatrix({
      operation_id: reviewed.operation_id, actions: reviewed.actions,
      base_revisions: reviewed.base_revisions, idempotency_key: commitKey,
    }),
    onSuccess: async (result) => {
      setPreview(null); setSelected(new Set());
      await client.invalidateQueries({ queryKey: keys.staffingMatrix(organizationId, input) });
      for (const planId of result.affected_plan_ids) await client.invalidateQueries({ queryKey: keys.plan(organizationId, planId) });
    },
  });
  const saveView = useMutation({
    mutationFn: () => api.saveStaffingMatrixView({ name: viewName, filters: matrixFilters }),
    onSuccess: async () => { setViewName(''); await client.invalidateQueries({ queryKey: keys.staffingMatrixViews(organizationId) }); },
  });

  const selectedEntries = [...selected].flatMap((key) => {
    const [personId, planId] = key.split(':');
    return personId && planId ? [{ key, personId, planId, assignments: assignmentsByCell.get(key) ?? [] }] : [];
  });
  const previewAssign = () => {
    if (!teamId) return;
    const actions: StaffingMatrixAction[] = selectedEntries.filter((entry) => entry.assignments.length === 0).map((entry) => ({
      kind: 'assign', plan_id: entry.planId, person_id: entry.personId, team_id: teamId,
      position_id: positionId || null, visibility, attendance_mode: 'all', time_ids: [], notify: visibility === 'released' && notify,
    }));
    if (actions.length) previewMutation.mutate(actions);
  };
  const previewRemove = () => {
    const actions: StaffingMatrixAction[] = selectedEntries.flatMap((entry) => entry.assignments.map((assignment) => ({
      kind: 'remove' as const, plan_id: assignment.plan_id, assignment_id: assignment.id,
      expected_request_revision: assignment.request_revision,
    })));
    if (actions.length) previewMutation.mutate(actions);
  };
  const previewRelease = () => {
    const actions: StaffingMatrixAction[] = selectedEntries.flatMap((entry) => entry.assignments
      .filter((assignment) => assignment.visibility === 'prepared').map((assignment) => ({
        kind: 'release' as const, plan_id: assignment.plan_id, assignment_id: assignment.id,
        expected_request_revision: assignment.request_revision, notify,
      })));
    if (actions.length) previewMutation.mutate(actions);
  };
  const previewCopy = () => {
    const source = selectedEntries.flatMap((entry) => entry.assignments).at(0);
    if (!source) return;
    const actions: StaffingMatrixAction[] = selectedEntries
      .filter((entry) => entry.assignments.length === 0 && entry.personId === source.person_id)
      .map((entry) => ({ kind: 'copy', source_assignment_id: source.id,
        expected_source_revision: source.request_revision, destination_plan_id: entry.planId,
        destination_attendance_mode: 'all', destination_time_ids: [], visibility, notify: visibility === 'released' && notify }));
    if (actions.length) previewMutation.mutate(actions);
  };

  /** Blockout details are a fixed server word; other plans' details are user content unless redacted. */
  const conflictText = (conflict: AttendanceConflict): string => {
    if (conflict.kind === 'blockout') return t('matrix.conflictBlockout');
    return conflict.redacted ? t('matrix.anotherCommitment') : conflict.detail;
  };

  const toggleCell = (key: string) => setSelected((current) => {
    const next = new Set(current); if (next.has(key)) next.delete(key); else next.add(key); return next;
  });
  const navigateGrid = (event: KeyboardEvent<HTMLButtonElement>, row: number, column: number, key: string) => {
    if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); toggleCell(key); return; }
    const directions: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    const delta = directions[event.key]; if (!delta) return;
    event.preventDefault();
    const target = gridRef.current?.querySelector<HTMLButtonElement>(`[data-row="${row + delta[0]}"][data-column="${column + delta[1]}"]`);
    target?.focus();
  };

  return (
    <div className="space-y-5">
      <PageHeader title={t('matrix.title')} subtitle={t('matrix.subtitle')}
        back={{ to: '/plans', label: t('common:nav.plans') }}
        actions={<Link to="/plans/proposals"><Button variant="secondary" icon="people" tabIndex={-1}>{t('matrix.proposeStaffing')}</Button></Link>} />
      <section className="card space-y-4 p-4" aria-label={t('matrix.filters')}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="field">{t('matrix.from')}<input className="input" type="date" value={dateInput(filters.from)} onChange={(e) => changeRange({ ...filters, from: dateStart(e.target.value) })} /></label>
          <label className="field">{t('matrix.to')}<input className="input" type="date" value={dateInput(filters.to)} onChange={(e) => changeRange({ ...filters, to: dateEnd(e.target.value) })} /></label>
          <label className="field">
            {t('matrix.serviceType')}
            <Select
              value={filters.service_type_ids[0] ?? ''}
              onChange={(value) => changeRange({ ...filters, service_type_ids: value ? [value] : [] })}
              options={[
                { value: '', label: t('matrix.allPermitted') },
                ...(serviceTypes.data ?? []).map((item) => ({ value: item.id, label: item.name })),
              ]}
            />
          </label>
          <label className="field">
            {t('matrix.team')}
            <Select
              value={filters.team_ids[0] ?? ''}
              onChange={(value) => { resetPages(); setTeamId(value); setPositionId(''); setFilters({ ...filters, team_ids: value ? [value] : [] }); }}
              options={[
                { value: '', label: t('matrix.allPermitted') },
                ...(teams.data ?? []).map((team) => ({ value: team.id, label: team.name, dotColor: team.color })),
              ]}
            />
          </label>
        </div>
        <div className="flex flex-wrap items-end gap-2 border-t border-app-border pt-4">
          <label className="field min-w-0 flex-1 basis-48">{t('matrix.findPerson')}<input className="input" type="search" value={personSearch} onChange={(e) => setPersonSearch(e.target.value)} /></label>
          <label className="field min-w-0 flex-1 basis-48 sm:flex-none">
            {t('matrix.savedView')}
            <Select
              value=""
              onChange={(value) => { const view = views.data?.find((item) => item.id === value); if (view) { resetPlanPages(); setFilters(view.filters); setPersonSearch(view.filters.search ?? ''); setTeamId(view.filters.team_ids[0] ?? ''); } }}
              options={[
                { value: '', label: t('matrix.chooseEllipsis') },
                ...(views.data ?? []).map((view) => ({ value: view.id, label: view.name })),
              ]}
            />
          </label>
          <input aria-label={t('matrix.newViewName')} className="input min-w-0 flex-1 basis-40 sm:w-48 sm:flex-none" placeholder={t('matrix.viewName')} value={viewName} onChange={(e) => setViewName(e.target.value)} />
          <Button variant="secondary" icon="check" disabled={!viewName.trim()} loading={saveView.isPending} onClick={() => saveView.mutate()}>{t('matrix.saveView')}</Button>
        </div>
      </section>

      <ErrorNotice error={(planLimitHit ? null : matrix.error) ?? fitWindow.error ?? previewMutation.error ?? saveView.error} />
      {planLimitHit && (
        <Notice tone="warning">
          <p>{t('matrix.planLimit', { count: STAFFING_MATRIX_PLAN_LIMIT })}</p>
          <Button className="mt-2" size="sm" loading={fitWindow.isPending} onClick={() => showPlanPage(1)}>
            {t('matrix.planLimitAction', { count: STAFFING_MATRIX_PLAN_LIMIT })}
          </Button>
        </Notice>
      )}
      {planPage && !planLimitHit && (
        <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
          <span>{t('matrix.planWindow', { count: STAFFING_MATRIX_PLAN_LIMIT, end: date(filters.to, 'medium') })}</span>
          {laterPlans && (
            <Button
              variant="secondary"
              size="sm"
              icon="chevronRight"
              loading={fitWindow.isPending}
              onClick={() => showPlanPage(planPage.page + 1)}
            >
              {t('matrix.laterPlans', { count: STAFFING_MATRIX_PLAN_LIMIT })}
            </Button>
          )}
        </div>
      )}
      {matrix.isLoading ? <SkeletonList rows={4} /> : planLimitHit ? null : !matrix.data?.plans.length ? <EmptyState icon="grid" title={t('matrix.emptyTitle')} description={t('matrix.emptyDescription')} /> : (
        <>
          <section className="card flex flex-wrap items-end gap-3 p-4" aria-label={t('matrix.selectedActions')}>
            <div className="mr-auto flex w-full items-start gap-3 lg:w-auto"><span className={`grid size-9 shrink-0 place-items-center rounded-xl ${selected.size ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}`}><Icon name="check" className="size-[18px]" /></span><div className="min-w-0"><p className="font-semibold text-slate-900 dark:text-white">{t('matrix.cellsSelected', { count: selected.size })}</p><p className="text-xs text-slate-500 dark:text-slate-400">{t('matrix.keyboardHint')}</p></div></div>
            <label className="field">
              {t('matrix.team')}
              <Select
                className="min-w-36"
                value={teamId}
                onChange={(value) => { setTeamId(value); setPositionId(''); }}
                options={[
                  { value: '', label: t('matrix.choose') },
                  ...(teams.data ?? []).map((team) => ({ value: team.id, label: team.name, dotColor: team.color })),
                ]}
              />
            </label>
            <label className="field">
              {t('matrix.position')}
              <Select
                className="min-w-36"
                value={positionId}
                onChange={setPositionId}
                options={[
                  { value: '', label: t('matrix.noPosition') },
                  ...(selectedTeam?.positions ?? []).map((position) => ({ value: position.id, label: position.name })),
                ]}
              />
            </label>
            <label className="field">{t('matrix.state')}<ChoiceSelect className="input" value={visibility} options={VISIBILITY_OPTIONS} optionLabel={(value) => t(`matrix.visibility.${value}`)} onChange={setVisibility} /></label>
            <label className="flex h-9 items-center gap-2 text-sm text-slate-700 dark:text-slate-200"><input type="checkbox" className="size-4 rounded border-slate-300 accent-brand-600 dark:border-slate-600" checked={notify} onChange={(e) => setNotify(e.target.checked)} />{t('matrix.notifyOnRelease')}</label>
            <Button icon="plus" disabled={!selected.size || !teamId} onClick={previewAssign}>{t('matrix.actions.assign')}</Button>
            <Button variant="secondary" icon="trash" disabled={!selectedEntries.some((entry) => entry.assignments.length)} onClick={previewRemove}>{t('matrix.actions.remove')}</Button>
            <Button variant="secondary" disabled={!selectedEntries.some((entry) => entry.assignments.some((a) => a.visibility === 'prepared'))} onClick={previewRelease} icon="bell">{t('matrix.actions.release')}</Button>
            <Button variant="secondary" disabled={!selectedEntries.some((entry) => entry.assignments.length) || !selectedEntries.some((entry) => !entry.assignments.length)} onClick={previewCopy}>{t('matrix.actions.copy')}</Button>
          </section>
          <div className="card scrollbar-thin overflow-x-auto">
            <table ref={gridRef} className="min-w-full border-collapse text-sm">
              <thead><tr className="bg-slate-50 dark:bg-slate-900"><th className="sticky left-0 z-10 min-w-44 border-b border-r border-app-border bg-slate-50 p-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 sm:min-w-52 dark:bg-slate-900 dark:text-slate-400">{t('matrix.person')}</th>{planColumns.map(({ plan, totals }) => <th key={plan.id} className="min-w-48 border-b border-r border-app-border p-3 text-left align-top"><Link className="font-semibold text-slate-900 hover:text-brand-700 hover:underline dark:text-white dark:hover:text-brand-200" to={`/plans/${plan.id}`}>{plan.title}</Link><div className="mt-0.5 inline-flex items-center gap-1 text-xs font-normal text-slate-500 dark:text-slate-400"><Icon name="clock" className="size-3" />{dateTime(plan.service_date)}</div><div className="mt-1.5 w-fit rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 tabular-nums dark:bg-slate-800 dark:text-slate-300">{t('matrix.planTotals', { staffed: totals.staffed, needed: totals.needed, prepared: totals.prepared })}</div></th>)}</tr></thead>
              <tbody>{matrix.data.people.map((person, row) => <tr key={person.id}><th className="sticky left-0 z-10 border-b border-r border-app-border bg-app-surface p-3 text-left align-top font-normal"><div className="font-medium text-slate-900 dark:text-white">{person.full_name}</div><div className="text-xs text-slate-500 dark:text-slate-400">{person.last_served_at ? t('matrix.recentWithLast', { count: person.recent_serving_count, last: dateTime(person.last_served_at) }) : t('matrix.recent', { count: person.recent_serving_count })}</div></th>{planColumns.map(({ plan }, column) => { const key = cellKey(person.id, plan.id); const assignments = assignmentsByCell.get(key) ?? []; const conflicts = conflictsByCell.get(key) ?? []; const chosen = selected.has(key); return <td key={plan.id} className="border-b border-r border-app-border p-1 align-top"><button type="button" data-row={row} data-column={column} aria-pressed={chosen} aria-label={t(chosen ? 'matrix.deselectCell' : 'matrix.selectCell', { name: person.full_name, plan: plan.title })} className={`min-h-20 w-full rounded-lg p-2 text-left outline-none transition focus-visible:ring-2 focus-visible:ring-brand-500 ${chosen ? 'bg-brand-50 ring-1 ring-inset ring-brand-300 dark:bg-brand-500/15 dark:ring-brand-500/40' : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'}`} onClick={() => toggleCell(key)} onKeyDown={(event) => navigateGrid(event, row, column, key)}>{assignments.map((assignment) => <div key={assignment.id} className="mb-1 flex flex-wrap items-center gap-1"><span className="font-medium text-slate-800 dark:text-slate-100">{assignment.position_name ?? assignment.team_name}</span> <Badge tone={assignment.visibility === 'prepared' ? 'bg-transparent text-slate-600 ring-slate-400/50 dark:text-slate-300' : assignmentTone[assignment.status]}>{assignment.visibility === 'prepared' ? t('matrix.prepared') : t(`common:assignmentStatus.${assignment.status}`)}</Badge></div>)}{!assignments.length && <span className="text-slate-300 dark:text-slate-600">{t('matrix.emptyCell')}</span>}{conflicts.length > 0 && <div className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-300"><Icon name="alert" className="size-3.5" />{t('matrix.conflictCount', { count: conflicts.length })}</div>}</button></td>; })}</tr>)}</tbody>
            </table>
          </div>
          {(hasPreviousPage(pages) || matrix.data.next_cursor) && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <span className="mr-auto text-xs text-slate-500 dark:text-slate-400">{t('matrix.peoplePage', { page: pageNumber(pages) })}</span>
              {hasPreviousPage(pages) && (
                <Button variant="secondary" icon="chevronLeft" onClick={() => setPages(previousPage(pages))}>{t('matrix.previousPeople')}</Button>
              )}
              {nextCursor && (
                <Button variant="secondary" icon="chevronRight" onClick={() => setPages(nextPage(pages, nextCursor))}>{t('matrix.nextPeople')}</Button>
              )}
            </div>
          )}
        </>
      )}

      <Modal open={Boolean(preview)} title={t('matrix.reviewTitle')} onClose={() => { if (!commitMutation.isPending) setPreview(null); }}>
        {preview && <div className="space-y-4"><p className="text-sm text-slate-600 dark:text-slate-300">{t('matrix.reviewIntro', { count: preview.items.length })}</p><ul className="scrollbar-thin max-h-80 space-y-2 overflow-y-auto">{preview.items.map((item) => <li key={item.index} className="rounded-xl border border-app-border p-3 text-sm"><div className="font-medium text-slate-900 dark:text-white">{t('matrix.itemTitle', { name: item.person_name, plan: item.plan_title })}</div><div className="text-slate-500 dark:text-slate-400">{t(item.delivery_intent === 'assignment_request' ? 'matrix.itemWillNotify' : 'matrix.itemNoDelivery', { action: t(`matrix.actions.${item.action.kind}`) })}</div>{item.conflicts.map((conflict, index) => <div key={index} className="mt-1 flex items-start gap-1 text-amber-700 dark:text-amber-300"><Icon name="alert" className="mt-0.5 size-3.5 shrink-0" />{conflictText(conflict)}</div>)}{staffingMatrixItemWarnings(item, structured).map((warning) => <div key={warning} className="mt-1 text-amber-700 dark:text-amber-300">{warning}</div>)}</li>)}</ul>{preview.has_blocking_conflicts && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{t('matrix.resolveBlocking')}</p>}<ErrorNotice error={commitMutation.error} /><div className="flex justify-end gap-2 pt-2"><Button variant="secondary" onClick={() => setPreview(null)}>{t('common:actions.back')}</Button><Button disabled={preview.has_blocking_conflicts} loading={commitMutation.isPending} onClick={() => commitMutation.mutate(preview)}>{t('matrix.commitAll')}</Button></div></div>}
      </Modal>
    </div>
  );
};
