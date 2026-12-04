import { useMemo, useState, type FormEvent } from 'react';
import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  ApiError,
  LocalizedError,
  PLAN_ITEM_DETAILS_MAX,
  PLAN_ITEM_SEGMENTS,
  appendSequenceStep,
  editableArrangements,
  editablePlanItemTypes,
  parseChordPro,
  planItemChangesFrom,
  serviceTimesOf,
  planItemDraftFrom,
  validatePlanItemDraft,
  withInheritSequence,
  withSong,
  type PlanDetail,
  type PlanItemDetail,
  type PlanItemDraft,
  type TeamWithPositions,
} from '@service-center/shared';
import { api } from '../../lib/api';
import { keys, usePeople, useSong, useSongPages } from '../../hooks/queries';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useAuth } from '../../providers/AuthProvider';
import { Button, ChoiceSelect, ErrorNotice, Modal, Select, useConfirmDialog } from '../ui';
import { KeySelect } from '../KeySelect';
import { SearchCombobox } from '../SearchCombobox';
import { SearchableSelect } from '../SearchableSelect';
import { SongSearchList, songListSource } from './SongSearchList';
import { EditItemMediaField } from './EditItemMediaField';
import { leaderPersonChoices, leaderPositionChoices, type LeaderChoiceLabels, type PickerChoices } from './leaderChoices';
import { ItemDetailsEditor } from './ItemDetailsEditor';
import { ItemTimesPicker, type ItemTimeChoice, type ItemTimesMode } from './ItemTimesPicker';
import { useFormatters } from '../../i18n';

/** Rows per page in "Change song". */
const CHANGE_SONG_PAGE_SIZE = 10;

export interface EditItemModalProps {
  plan: PlanDetail;
  item: PlanItemDetail;
  teams: readonly TeamWithPositions[];
  onClose: () => void;
  /** The organization's IANA zone, for naming service times. */
  timeZone?: string;
}

/**
 * F11: edit an existing order item in place — its id and position stay.
 * Keys and sequences set here belong to this plan only; the library
 * arrangement is never changed. Saving checks the plan revision the editor
 * opened with, so someone else's change is shown instead of overwritten.
 */
export const EditItemModal = ({ plan, item, teams, onClose, timeZone }: EditItemModalProps) => {
  const { t } = useTranslation(['plans', 'common']);
  const queryClient = useQueryClient();
  const { organizationId, user } = useAuth();
  const [draft, setDraft] = useState<PlanItemDraft>(() => planItemDraftFrom(item));
  // "All service times" sends an empty list; the checklist keeps its ticks while switching.
  const [timesMode, setTimesMode] = useState<ItemTimesMode>(() => (draft.timeIds.length > 0 ? 'some' : 'all'));
  const format = useFormatters();
  const serviceTimes = useMemo(() => serviceTimesOf(plan.times), [plan.times]);
  const describeTime = (time: ItemTimeChoice): string =>
    [time.name ?? t('timeKind.service'), format.time(time.starts_at, timeZone ? { timeZone } : {})].join(' · ');
  const [baseRevision, setBaseRevision] = useState(plan.content_revision);
  // A media change saves at once, so "No changes yet" would be untrue after one.
  const [mediaSaved, setMediaSaved] = useState(false);
  const [songQuery, setSongQuery] = useState('');
  const [changingSong, setChangingSong] = useState(false);
  const [formError, setFormError] = useState<LocalizedError | null>(null);
  const song = useSong(draft.itemType === 'song' ? (draft.songId ?? undefined) : undefined);
  const settledSongQuery = useDebouncedValue(songQuery.trim());
  const [now] = useState(() => new Date());
  // The song browser's list, compact: server search by title, author or CCLI, A–Z, 10 at a time.
  const songs = useSongPages(
    {
      sort: 'title',
      per_page: CHANGE_SONG_PAGE_SIZE,
      plan_id: plan.id,
      ...(plan.service_type_id ? { service_type_id: plan.service_type_id } : {}),
      ...(settledSongQuery ? { q: settledSongQuery } : {}),
    },
    changingSong,
  );
  const people = usePeople();
  const set = <K extends keyof PlanItemDraft>(key: K, value: PlanItemDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));

  const effectiveArrangementId = draft.arrangementId ?? song.data?.arrangements.find((a) => a.is_default)?.id;
  const labeledKeys = useQuery({
    queryKey: ['arrangement-materials', organizationId, user?.profile.id, effectiveArrangementId],
    queryFn: effectiveArrangementId ? () => api.getArrangementMaterials(effectiveArrangementId) : skipToken,
    enabled: draft.itemType === 'song' && !!effectiveArrangementId,
  });
  const changes = useMemo(
    () => planItemChangesFrom({ ...draft, timeIds: timesMode === 'all' ? [] : draft.timeIds }, item),
    [draft, item, timesMode],
  );
  // Ticking "Only these" with nothing chosen is an unfinished change: Save explains it.
  const dirty = Object.keys(changes).length > 0 || (timesMode === 'some' && draft.timeIds.length === 0);
  const planChanged = plan.content_revision !== baseRevision;

  const arrangements = editableArrangements(song.data?.arrangements ?? [], item.arrangement_id);
  const chosenArrangement =
    arrangements.find((candidate) => candidate.id === draft.arrangementId) ??
    (draft.arrangementId ? null : (arrangements.find((candidate) => candidate.is_default) ?? arrangements[0] ?? null));
  const defaultArrangementName = (arrangements.find((a) => a.is_default) ?? arrangements[0])?.name;
  const sectionLabels = useMemo(() => {
    const chart = chosenArrangement?.chord_chart;
    if (!chart) return [];
    const labels = parseChordPro(chart).sections.flatMap((section) => (section.label ? [section.label] : []));
    return [...new Set(labels)].filter((label) => label.length <= 20);
  }, [chosenArrangement]);

  const leaderLabels = useMemo<LeaderChoiceLabels>(() => ({
    unnamed: t('common:fallback.unnamed'),
    team: t('common:fallback.team'),
    planOnly: t('editItem.planOnlyPosition'),
    teamPosition: (team, position) => t('common:format.teamPosition', { team, position }),
  }), [t]);
  const positionChoices = useMemo(() => leaderPositionChoices({ plan, teams, labels: leaderLabels }), [plan, teams, leaderLabels]);
  const personChoices = useMemo<PickerChoices>(() => {
    const choices = leaderPersonChoices({ plan, roster: people.data ?? [], labels: leaderLabels });
    const current = draft.leaderPersonId;
    // A leader who has since left the roster stays selectable as the current value.
    if (current && !choices.options.some((option) => option.id === current) && !choices.suggested.some((option) => option.id === current)) {
      choices.options.push({ id: current, label: item.leader_person?.full_name ?? t('editItem.currentLeader') });
    }
    return choices;
  }, [plan, people.data, leaderLabels, draft.leaderPersonId, item.leader_person, t]);

  const save = useMutation({
    mutationFn: () => api.updatePlanItem(plan.id, item.id, { ...changes, expected_revision: baseRevision }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: keys.all(organizationId) });
      onClose();
    },
  });
  const stale = save.error instanceof ApiError && save.error.code === 'plan_revision_stale';

  const reloadLatest = async () => {
    // Keep the draft; refresh the plan and save against what is there now.
    await queryClient.invalidateQueries({ queryKey: keys.plan(organizationId, plan.id) });
    const latest = queryClient.getQueryData<PlanDetail>(keys.plan(organizationId, plan.id));
    setBaseRevision(latest?.content_revision ?? plan.content_revision);
    save.reset();
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const problemKey =
      validatePlanItemDraft(draft) ??
      (timesMode === 'some' && draft.timeIds.length === 0 ? 'timesRequired' : null) ??
      (draft.details.length > PLAN_ITEM_DETAILS_MAX ? 'detailsTooLong' : null);
    const problem = problemKey ? new LocalizedError({ key: `plans:editItem.errors.${problemKey}` }) : null;
    setFormError(problem);
    if (problem || !dirty) return;
    save.mutate();
  };

  const confirm = useConfirmDialog();

  const close = () => {
    if (!dirty) {
      onClose();
      return;
    }
    void confirm.ask({
      title: t('common:actions.close'),
      message: t('editItem.discardConfirm'),
      confirmLabel: t('common:actions.confirm'),
      tone: 'danger',
      onConfirm: onClose,
    });
  };

  return (
    <Modal open title={t('editItem.title', { title: item.title })} onClose={close} size="wide">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {planChanged && !stale && (
          <p role="status" className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 ring-1 ring-amber-600/20">
            {t('editItem.planChanged')}
          </p>
        )}

        <fieldset>
          <legend className="label">{t('editItem.type')}</legend>
          <div className="flex flex-wrap gap-2">
            {editablePlanItemTypes(item).map((value) => (
              <label key={value} className={`cursor-pointer rounded-lg px-3 py-1.5 text-sm font-medium ${draft.itemType === value ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                <input type="radio" name="item-type" value={value} checked={draft.itemType === value} onChange={() => set('itemType', value)} className="sr-only" />
                {t(`itemKind.${value}`)}
              </label>
            ))}
          </div>
          {item.item_type === 'song' && draft.itemType !== 'song' && (
            <p className="mt-1 text-xs text-amber-700">{t('editItem.songWillBeRemoved')}</p>
          )}
        </fieldset>

        <div>
          <label className="label" htmlFor="edit-item-title">{t('editItem.fieldTitle')}</label>
          <input id="edit-item-title" className="input" value={draft.title} onChange={(event) => set('title', event.target.value)} maxLength={200} />
        </div>

        {item.item_type === 'media' && draft.itemType === 'media' && (
          <EditItemMediaField
            plan={plan}
            item={item}
            baseRevision={baseRevision}
            onSaved={(revision) => {
              setBaseRevision(revision);
              setMediaSaved(true);
            }}
            draftTitle={draft.title}
            draftLength={draft.length}
            onUseMediaDetails={(details) => setDraft((current) => ({ ...current, title: details.title, length: details.length ?? current.length }))}
          />
        )}

        {draft.itemType === 'song' && (
          <div className="space-y-3 rounded-xl border border-app-border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm">
                <span className="text-slate-500 dark:text-slate-400">{t('editItem.songLabel')} </span>
                <span className="font-medium">{song.data?.title ?? item.song?.title ?? t('editItem.noneChosen')}</span>
              </p>
              <Button type="button" variant="secondary" onClick={() => setChangingSong((open) => !open)} aria-expanded={changingSong}>
                {changingSong ? t('editItem.keepSong') : t('editItem.changeSong')}
              </Button>
            </div>
            {changingSong && (
              <SongSearchList
                searchLabel={t('editItem.findSong')}
                placeholder={t('editItem.searchPlaceholder')}
                text={songQuery}
                onTextChange={setSongQuery}
                settledText={settledSongQuery}
                songs={songListSource(songs)}
                onPick={(candidate) => {
                  setDraft((current) => withSong(current, candidate));
                  setChangingSong(false);
                }}
                pickLabel={(candidate) => t('editItem.useSong', { title: candidate.title })}
                planDate={plan.service_date}
                compact
                autoFocus
                emptyText={t('addItem.noSongs')}
                now={now}
              />
            )}

            <div>
              <label className="label" htmlFor="edit-item-arrangement">{t('editItem.arrangement')}</label>
              <Select
                id="edit-item-arrangement"
                value={draft.arrangementId ?? ''}
                onChange={(value) => set('arrangementId', value || null)}
                disabled={song.isLoading}
                options={[
                  { value: '', label: defaultArrangementName ? t('editItem.songDefaultNamed', { name: defaultArrangementName }) : t('editItem.songDefault') },
                  ...arrangements.map((arrangement) => ({
                    value: arrangement.id,
                    label: arrangement.song_key
                      ? t(arrangement.is_default ? 'editItem.arrangementWithKeyDefault' : 'editItem.arrangementWithKey', { name: arrangement.name, key: arrangement.song_key })
                      : arrangement.is_default
                        ? t('editItem.arrangementDefault', { name: arrangement.name })
                        : arrangement.name,
                  })),
                  ...(draft.arrangementId && !song.isLoading && !arrangements.some((a) => a.id === draft.arrangementId)
                    ? [{ value: draft.arrangementId, label: t('editItem.unavailableArrangement') }]
                    : []),
                ]}
              />
              {draft.arrangementId && !song.isLoading && !arrangements.some((a) => a.id === draft.arrangementId) && (
                <p className="mt-1 text-xs text-rose-700">{t('editItem.arrangementGone')}</p>
              )}
            </div>

            <div>
              <label className="label" htmlFor="edit-item-key">{t('editItem.serviceKey')}</label>
              <KeySelect
                id="edit-item-key"
                value={draft.keyOverride}
                onChange={(value) => set('keyOverride', value)}
                placeholder={chosenArrangement?.song_key ? t('editItem.arrangementKeyNamed', { key: chosenArrangement.song_key }) : t('editItem.arrangementKey')}
                resetLabel={t('editItem.useArrangementKey')}
              />
              {!!labeledKeys.data?.keys.length && <div className="mt-2">
                <label className="label" htmlFor="edit-item-labeled-key">{t('editItem.labeledKey')}</label>
                <Select
                  id="edit-item-labeled-key"
                  value={draft.keyOverride && labeledKeys.data.keys.some((k) => k.song_key === draft.keyOverride) ? draft.keyOverride : ''}
                  onChange={(value) => set('keyOverride', value || null)}
                  options={[
                    { value: '', label: t('editItem.labeledKeyNone') },
                    ...labeledKeys.data.keys.map((k) => ({
                      value: k.song_key,
                      label: [k.label, k.song_key, ...(k.capo ? [t('editItem.capo', { capo: k.capo })] : []), ...(k.vocal_label ? [k.vocal_label] : [])].join(' · '),
                    })),
                  ]}
                />
              </div>}
              <ErrorNotice error={labeledKeys.error} />
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{chosenArrangement?.song_key ? t('editItem.planOnlyKeyHint', { key: chosenArrangement.song_key }) : t('editItem.planOnlyKeyHintOwnKey')}</p>
            </div>

            <fieldset>
              <legend className="label">{t('editItem.sequence')}</legend>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={draft.inheritSequence} onChange={(event) => setDraft((current) =>
                  withInheritSequence(current, event.target.checked, chosenArrangement?.sequence ?? []))} />
                {chosenArrangement?.sequence.length
                  ? t('editItem.useArrangementSequence', { sequence: chosenArrangement.sequence.join(', ') })
                  : t('editItem.useArrangementSequenceNone')}
              </label>
              {!draft.inheritSequence && (
                <div className="mt-2">
                  <label className="sr-only" htmlFor="edit-item-sequence">{t('editItem.sequenceLabel')}</label>
                  <input id="edit-item-sequence" className="input" value={draft.sequence} onChange={(event) => set('sequence', event.target.value)} placeholder="Intro, V1, C, V2, C" aria-describedby="edit-item-sequence-help" />
                  <p id="edit-item-sequence-help" className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t('editItem.sequenceHelp')}</p>
                  {sectionLabels.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {sectionLabels.map((label) => (
                        <button key={label} type="button" className="rounded bg-slate-100 px-2 py-0.5 text-xs hover:bg-slate-200" onClick={() => set('sequence', appendSequenceStep(draft.sequence, label))}>
                          + {label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </fieldset>
          </div>
        )}

        {draft.itemType !== 'header' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="edit-item-length">{t('editItem.length')}</label>
              <input id="edit-item-length" className="input" value={draft.length} onChange={(event) => set('length', event.target.value)} placeholder="4:30" inputMode="numeric" />
            </div>
            <div>
              <label className="label" htmlFor="edit-item-segment">{t('editItem.when')}</label>
              <ChoiceSelect id="edit-item-segment" className="input" value={draft.segment} options={PLAN_ITEM_SEGMENTS} optionLabel={(segment) => t(`segment.${segment}`)} onChange={(segment) => set('segment', segment)} />
            </div>
          </div>
        )}

        {draft.itemType !== 'header' && (
          <div>
            <label className="label" htmlFor="edit-item-description">{t('editItem.description')}</label>
            <textarea id="edit-item-description" className="input" rows={2} maxLength={4000} value={draft.description} onChange={(event) => set('description', event.target.value)} />
          </div>
        )}

        {draft.itemType !== 'header' && (
          <ItemDetailsEditor value={draft.details} onChange={(value) => set('details', value)} />
        )}

        <ItemTimesPicker
          times={serviceTimes}
          mode={timesMode}
          onModeChange={setTimesMode}
          selected={draft.timeIds}
          onSelectedChange={(ids) => set('timeIds', ids)}
          describe={describeTime}
        />

        {draft.itemType !== 'header' && (
          <fieldset>
            <legend className="label">{t('editItem.leader')}</legend>
            <div className="flex flex-wrap gap-4 text-sm">
              {(['none', 'person', 'position'] as const).map((mode) => (
                <label key={mode} className="flex items-center gap-1.5">
                  <input type="radio" name="leader-mode" checked={draft.leaderMode === mode} onChange={() => set('leaderMode', mode)} />
                  {t(`editItem.leaderMode.${mode}`)}
                </label>
              ))}
            </div>
            {draft.leaderMode === 'person' && (
              <div className="mt-2">
                <SearchCombobox
                  label={t('editItem.personWhoLeads')}
                  hideLabel
                  value={draft.leaderPersonId}
                  onChange={(id) => set('leaderPersonId', id)}
                  options={personChoices.options}
                  suggested={personChoices.suggested}
                  suggestedLabel={t('editItem.onThisPlan')}
                  restLabel={t('editItem.everyone')}
                  placeholder={t('editItem.searchPerson')}
                />
              </div>
            )}
            {draft.leaderMode === 'position' && (
              <>
                <div className="mt-2">
                  <SearchableSelect
                    label={t('editItem.positionWhoLeads')}
                    hideLabel
                    value={draft.leaderPositionId}
                    onChange={(id) => set('leaderPositionId', id)}
                    options={positionChoices.options}
                    suggested={positionChoices.suggested}
                    suggestedLabel={t('editItem.staffedOnThisPlan')}
                    placeholder={t('editItem.searchPosition')}
                  />
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t('editItem.positionFollowsHint')}</p>
              </>
            )}
          </fieldset>
        )}

        <ErrorNotice error={formError} />
        {stale ? (
          <div role="alert" className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-600/20">
            <p>{t('editItem.stale')}</p>
            <Button type="button" variant="secondary" className="mt-2" onClick={() => void reloadLatest()}>
              {t('editItem.loadLatest')}
            </Button>
          </div>
        ) : (
          <ErrorNotice error={save.error} />
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          {!dirty && <span className="mr-auto text-xs text-slate-500 dark:text-slate-400">{t(mediaSaved ? 'editItem.mediaSavedNoOtherChanges' : 'editItem.noChanges')}</span>}
          <Button type="button" variant="secondary" onClick={close}>{t('common:actions.cancel')}</Button>
          <Button type="submit" loading={save.isPending} disabled={!dirty || stale}>{t('common:actions.saveChanges')}</Button>
        </div>
      </form>
      {confirm.dialog}
    </Modal>
  );
};
