import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type {
  RotationPreviewEntry,
  RotationSubstitutePolicy,
  TeamRotation,
  TeamRotationException,
  TeamRotationSlot,
  TeamWithPositions,
} from '@service-center/shared';
import { api } from '../../lib/api';
import { keys, useRotations } from '../../hooks/queries';
import { useAuth } from '../../providers/AuthProvider';
import { Badge, Button, ChoiceSelect, ErrorNotice, Loading, Select } from '../ui';
import { Icon } from '../icons';
import { useFormatters } from '../../i18n';

export interface RotationMember {
  person_id: string;
  position_id: string;
  name: string;
}

export interface RotationsPanelProps {
  team: TeamWithPositions;
  members: RotationMember[];
}

/** A saved rotation at the revision being archived. */
interface SavedRotationRef {
  id: string;
  revision: number;
}

const SUBSTITUTE_POLICIES: readonly RotationSubstitutePolicy[] = ['vacancy', 'fairness'];

interface RotationDraft {
  id: string | null;
  revision: number;
  name: string;
  cycle_weeks: number;
  anchor_date: string;
  substitute_policy: RotationSubstitutePolicy;
  slots: TeamRotationSlot[];
  exceptions: TeamRotationException[];
}

const today = (): string => new Date().toISOString().slice(0, 10);
const blankDraft = (): RotationDraft => ({
  id: null, revision: 0, name: '', cycle_weeks: 2, anchor_date: today(), substitute_policy: 'vacancy', slots: [], exceptions: [],
});
const toDraft = (rotation: TeamRotation): RotationDraft => ({
  id: rotation.id, revision: rotation.revision, name: rotation.name, cycle_weeks: rotation.cycle_weeks,
  anchor_date: rotation.anchor_date, substitute_policy: rotation.substitute_policy,
  slots: rotation.slots, exceptions: rotation.exceptions,
});

/** Versioned team rotations: pattern by week × position, exceptions by local date, preview on real plans. */
export const RotationsPanel = ({ team, members }: RotationsPanelProps) => {
  const { t } = useTranslation(['staffing', 'common']);
  const { calendarDate, dateTime } = useFormatters();
  const { organizationId } = useAuth();
  const client = useQueryClient();
  const rotations = useRotations(team.id);
  const [draft, setDraft] = useState<RotationDraft | null>(null);
  const [preview, setPreview] = useState<RotationPreviewEntry[] | null>(null);
  const [exceptionDate, setExceptionDate] = useState('');
  useEffect(() => { setDraft(null); setPreview(null); }, [team.id]);

  const refresh = () => client.invalidateQueries({ queryKey: keys.rotations(organizationId, team.id) });
  const save = useMutation({
    mutationFn: (value: RotationDraft) => {
      const body = { name: value.name, cycle_weeks: value.cycle_weeks, anchor_date: value.anchor_date,
        substitute_policy: value.substitute_policy, slots: value.slots, exceptions: value.exceptions };
      return value.id ? api.updateRotation(value.id, { ...body, expected_revision: value.revision })
        : api.createRotation({ ...body, team_id: team.id });
    },
    onSuccess: async (saved) => { setDraft(toDraft(saved)); await refresh(); },
  });
  const archive = useMutation({
    mutationFn: (value: SavedRotationRef) => api.archiveRotation(value.id, value.revision),
    onSuccess: async () => { setDraft(null); setPreview(null); await refresh(); },
  });
  const loadPreview = useMutation({
    mutationFn: (id: string) => api.previewRotation(id, {
      from: new Date().toISOString(), to: new Date(Date.now() + 84 * 86_400_000).toISOString(),
    }),
    onSuccess: setPreview,
  });

  const membersFor = (positionId: string) => members.filter((member) => member.position_id === positionId);
  const slotPerson = (week: number, positionId: string) =>
    draft?.slots.find((slot) => slot.week_index === week && slot.position_id === positionId)?.person_id ?? '';
  const setSlot = (week: number, positionId: string, personId: string) => setDraft((current) => current && ({
    ...current,
    slots: [...current.slots.filter((slot) => !(slot.week_index === week && slot.position_id === positionId)),
      ...(personId ? [{ week_index: week, position_id: positionId, person_id: personId }] : [])],
  }));
  const setException = (localDate: string, positionId: string, personId: string | null | undefined) => setDraft((current) => current && ({
    ...current,
    exceptions: [...current.exceptions.filter((item) => !(item.local_date === localDate && item.position_id === positionId)),
      ...(personId === undefined ? [] : [{ local_date: localDate, position_id: positionId, person_id: personId, note: null }])],
  }));
  const exceptionDates = [...new Set(draft?.exceptions.map((item) => item.local_date) ?? [])].sort();
  const nameOf = (personId: string | null) => members.find((member) => member.person_id === personId)?.name ?? t('rotations.formerMember');

  return (
    <section className="card space-y-5 p-4 sm:p-5" aria-label={t('rotations.panelLabel', { team: team.name })}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-auto w-full font-semibold text-slate-900 sm:w-auto dark:text-white">{t('rotations.heading', { team: team.name })}</h3>
        {(rotations.data ?? []).map((rotation) => (
          <Button key={rotation.id} size="sm" variant={draft?.id === rotation.id ? 'primary' : 'secondary'}
            onClick={() => { setDraft(toDraft(rotation)); setPreview(null); }}>{rotation.name}</Button>
        ))}
        <Button variant="secondary" size="sm" icon="plus" onClick={() => { setDraft(blankDraft()); setPreview(null); }}>{t('rotations.newRotation')}</Button>
      </div>
      {rotations.isLoading && <Loading />}
      <ErrorNotice error={rotations.error ?? save.error ?? archive.error ?? loadPreview.error} />
      {!draft && !rotations.isLoading && (
        <p className="surface-inset px-3 py-3 text-sm text-slate-500 dark:text-slate-400">
          {t('rotations.intro')}
        </p>
      )}
      {draft && (
        <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); save.mutate(draft); }}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="field">{t('rotations.name')}<input className="input" required maxLength={80} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></label>
            <label className="field">{t('rotations.cycleWeeks')}
              <Select
                value={String(draft.cycle_weeks)}
                onChange={(value) => {
                  const cycle = Number(value);
                  setDraft({ ...draft, cycle_weeks: cycle, slots: draft.slots.filter((slot) => slot.week_index < cycle) });
                }}
                options={Array.from({ length: 12 }, (_, index) => index + 1).map((value) => ({ value: String(value), label: String(value) }))}
              />
            </label>
            <label className="field">{t('rotations.anchorDate')}<input className="input" type="date" required value={draft.anchor_date} onChange={(e) => setDraft({ ...draft, anchor_date: e.target.value })} /></label>
            <label className="field">{t('rotations.substitutePolicy')}
              <ChoiceSelect className="input" value={draft.substitute_policy} options={SUBSTITUTE_POLICIES} optionLabel={(policy) => t(`rotations.policy.${policy}`)} onChange={(policy) => setDraft({ ...draft, substitute_policy: policy })} />
            </label>
          </div>
          <div className="scrollbar-thin overflow-x-auto rounded-xl border border-app-border">
            <table className="min-w-full text-sm">
              <thead><tr className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 dark:bg-slate-900/50 dark:text-slate-400"><th className="p-2 text-left font-semibold">{t('rotations.position')}</th>{Array.from({ length: draft.cycle_weeks }, (_, week) => <th key={week} className="min-w-40 p-2 text-left font-semibold">{t('rotations.week', { number: week + 1 })}</th>)}</tr></thead>
              <tbody>
                {team.positions.map((position) => (
                  <tr key={position.id} className="border-t border-app-border">
                    <th className="p-2 text-left font-medium text-slate-700 dark:text-slate-200">{position.name}</th>
                    {Array.from({ length: draft.cycle_weeks }, (_, week) => (
                      <td key={week} className="p-1">
                        <Select
                          aria-label={t('rotations.slotLabel', { position: position.name, number: week + 1 })}
                          value={slotPerson(week, position.id)}
                          onChange={(value) => setSlot(week, position.id, value)}
                          options={[
                            { value: '', label: '—' },
                            ...membersFor(position.id).map((member) => ({ value: member.person_id, label: member.name })),
                            ...(slotPerson(week, position.id) && !membersFor(position.id).some((member) => member.person_id === slotPerson(week, position.id))
                              ? [{ value: slotPerson(week, position.id), label: t('rotations.notOnPosition', { name: nameOf(slotPerson(week, position.id)) }) }]
                              : []),
                          ]}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="space-y-2">
            <p className="section-label">{t('rotations.exceptions')}</p>
            {exceptionDates.map((localDate) => (
              <div key={localDate} className="flex flex-wrap items-end gap-2 text-sm">
                <span className="w-28 pb-2 font-medium text-slate-700 dark:text-slate-200">{calendarDate(localDate, 'medium')}</span>
                {team.positions.map((position) => {
                  const current = draft.exceptions.find((item) => item.local_date === localDate && item.position_id === position.id);
                  const value = current === undefined ? '__pattern' : current.person_id ?? '__skip';
                  return (
                    <label key={position.id} className="field">{position.name}
                      <Select
                        value={value}
                        onChange={(next) => setException(localDate, position.id, next === '__pattern' ? undefined : next === '__skip' ? null : next)}
                        options={[
                          { value: '__pattern', label: t('rotations.usePattern') },
                          { value: '__skip', label: t('rotations.skip') },
                          ...membersFor(position.id).map((member) => ({ value: member.person_id, label: member.name })),
                        ]}
                      />
                    </label>
                  );
                })}
                <Button type="button" variant="secondary" onClick={() => setDraft({ ...draft, exceptions: draft.exceptions.filter((item) => item.local_date !== localDate) })}>{t('common:actions.remove')}</Button>
              </div>
            ))}
            <div className="flex flex-wrap items-end gap-2">
              <label className="field">{t('rotations.addExceptionDate')}<input className="input" type="date" value={exceptionDate} onChange={(e) => setExceptionDate(e.target.value)} /></label>
              <Button type="button" variant="secondary" icon="plus" disabled={!exceptionDate || !team.positions.length} onClick={() => {
                const first = team.positions[0];
                if (first) setException(exceptionDate, first.id, null);
                setExceptionDate('');
              }}>{t('common:actions.add')}</Button>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 border-t border-app-border pt-4">
            <Button type="submit" icon="check" loading={save.isPending} disabled={!draft.name.trim()}>{draft.id ? t('rotations.saveVersion') : t('rotations.create')}</Button>
            {draft.id && <Button type="button" variant="secondary" loading={loadPreview.isPending} onClick={() => { if (draft.id) loadPreview.mutate(draft.id); }}>{t('rotations.previewWeeks', { count: 12 })}</Button>}
            {draft.id && <Button type="button" variant="secondary" loading={archive.isPending} onClick={() => { if (draft.id) archive.mutate({ id: draft.id, revision: draft.revision }); }}>{t('common:actions.archive')}</Button>}
            {draft.id && <span className="self-center text-xs text-slate-500 dark:text-slate-400">{t('rotations.version', { number: draft.revision })}</span>}
          </div>
        </form>
      )}
      {preview && (
        <div>
          <p className="section-label mb-2">{t('rotations.previewTitle')}</p>
          {!preview.length ? <p className="surface-inset px-3 py-3 text-sm text-slate-500 dark:text-slate-400">{t('rotations.previewEmpty')}</p> : (
            <ul className="row-list surface-inset text-sm text-slate-700 dark:text-slate-300">
              {preview.map((entry) => (
                <li key={`${entry.plan_id}:${entry.position_id}:${entry.person_id ?? 'none'}`} className="px-3 py-2">
                  {t('rotations.previewEntry', {
                    date: calendarDate(entry.local_date, 'medium'),
                    plan: entry.plan_title,
                    position: team.positions.find((p) => p.id === entry.position_id)?.name ?? t('rotations.position'),
                    number: entry.week_index + 1,
                  })}{' '}
                  <span className="font-medium text-slate-900 dark:text-white">{entry.person_name ?? (entry.source === 'skipped' ? t('rotations.previewSkipped') : t('rotations.previewNobody'))}</span>
                  {entry.source === 'exception' && <> <Badge tone="bg-sky-50 text-sky-700 ring-sky-600/20">{t('rotations.exceptionBadge')}</Badge></>}
                  {entry.issue && <span className="ml-1 inline-flex items-center gap-1 text-amber-700 dark:text-amber-300"><Icon name="alert" className="size-3.5" />{t(`rotations.issue.${entry.issue}`)}</span>}
                  <span className="ml-1 text-xs text-slate-400 dark:text-slate-500">{dateTime(entry.service_date)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
};

/**
 * Position members for the editor, from the team payload (`GET /teams`).
 * `unnamed` is the caller's translated label for a member without a name.
 */
export const rotationMembers = (team: TeamWithPositions, unnamed: string): RotationMember[] =>
  team.members.flatMap((member) => (member.position_id
    ? [{ person_id: member.person_id, position_id: member.position_id, name: member.profile?.full_name ?? unnamed }]
    : []));
