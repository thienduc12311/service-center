import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CALENDAR_LAYERS,
  type CalendarLayer,
  type CalendarLayerEvent,
  type CalendarLayersRequest,
  type CalendarScopedFeedCreated,
  type CreateScopedFeedRequest,
} from '@service-center/shared';
import { api } from '../../lib/api';
import { keys, useServiceTypes, useTeams } from '../../hooks/queries';
import { useAuth } from '../../providers/AuthProvider';
import { Button, ChoiceSelect, ErrorNotice, Modal, Select } from '../ui';
import { Icon } from '../icons';

/** Where a scoped feed draws its plans from. */
type FeedScope = CreateScopedFeedRequest['scope_type'];
const FEED_SCOPES: readonly FeedScope[] = ['team', 'service_type'];

/** Opt-in layers for one team (null = none chosen); the server decides which the viewer may see. */
export const useCalendarLayers = (query: CalendarLayersRequest | null) => {
  const { organizationId } = useAuth();
  return useQuery({
    queryKey: keys.calendarLayers(organizationId, query),
    queryFn: organizationId && query ? () => api.calendarLayers(query) : skipToken,
  });
};

export const layerLabel = (event: CalendarLayerEvent, t: TFunction<'scheduling'>): string =>
  t(`layers.event.${event.layer}`, { name: event.person_name });

export interface LayerTogglesProps {
  teamId: string;
  layers: readonly CalendarLayer[];
  onChange: (layers: CalendarLayer[]) => void;
}

export const LayerToggles = ({ teamId, layers, onChange }: LayerTogglesProps) => {
  const { t } = useTranslation('scheduling');
  return (
    <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-600 disabled:opacity-60 dark:text-slate-300" disabled={!teamId}>
      <legend className="sr-only">{t('layers.legend')}</legend>
      {CALENDAR_LAYERS.map((layer) => (
        <label key={layer} className="flex items-center gap-1.5">
          <input
            type="checkbox"
            className="size-4 rounded border-slate-300 accent-brand-600 dark:border-slate-600"
            checked={layers.includes(layer)}
            onChange={(event) => onChange(event.target.checked ? [...layers, layer] : layers.filter((l) => l !== layer))}
          />
          {t(`layers.label.${layer}`)}
        </label>
      ))}
      {!teamId && (
        <span className="inline-flex items-center gap-1 text-xs text-slate-400 dark:text-slate-500">
          <Icon name="info" className="size-3.5" />
          {t('layers.chooseTeam')}
        </span>
      )}
    </fieldset>
  );
};

/**
 * Service-type and team subscriptions. The URL is shown once; rotating gives
 * a new one and the old stops working. Calendar apps decide when they refresh.
 */
export const ScopedFeedsPanel = () => {
  const { organizationId } = useAuth();
  const { t } = useTranslation(['scheduling', 'common']);
  const queryClient = useQueryClient();
  const feeds = useQuery({ queryKey: keys.scopedFeeds(organizationId), queryFn: () => api.scopedCalendarFeeds() });
  const teams = useTeams();
  const serviceTypes = useServiceTypes();
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState<CreateScopedFeedRequest>({ scope_type: 'team', include_rehearsals: true, layers: [] });
  const [created, setCreated] = useState<CalendarScopedFeedCreated | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: keys.scopedFeeds(organizationId) });

  const create = useMutation({
    mutationFn: () => api.createScopedCalendarFeed(draft),
    onSuccess: async (result) => {
      setCreating(false);
      setCreated(result);
      await refresh();
    },
  });
  const rotate = useMutation({
    mutationFn: (feedId: string) => api.rotateScopedCalendarFeed(feedId),
    onSuccess: async (result) => {
      setCreated(result);
      await refresh();
    },
  });
  const revoke = useMutation({ mutationFn: (feedId: string) => api.revokeScopedCalendarFeed(feedId), onSuccess: refresh });

  return (
    <section aria-labelledby="feeds-heading" className="card space-y-4 p-5 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-200">
            <Icon name="calendar" className="size-[18px]" />
          </span>
          <div className="min-w-0">
            <h2 id="feeds-heading" className="font-semibold text-slate-900 dark:text-white">{t('feeds.heading')}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t('feeds.help')}</p>
          </div>
        </div>
        <Button variant="secondary" size="sm" icon="plus" onClick={() => setCreating(true)}>{t('feeds.newFeed')}</Button>
      </div>
      <ul className="row-list">
        {(feeds.data ?? []).length === 0 && (
          <li className="surface-inset px-3 py-3 text-center text-slate-500 dark:text-slate-400">{t('feeds.empty')}</li>
        )}
        {(feeds.data ?? []).map((feed) => (
          <li key={feed.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <span className="min-w-0 text-slate-700 dark:text-slate-200">
              {[
                feed.label ?? feed.scope_name ?? t('feeds.fallbackName'),
                feed.scope_type === 'team' ? t('feeds.scopeTeam') : t('feeds.scopeServiceType'),
                feed.include_rehearsals ? t('feeds.withRehearsals') : null,
                feed.layers.length
                  ? feed.layers.map((layer) => t(`layers.label.${layer}`)).join(t('common:format.listSeparator'))
                  : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
            <span className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => rotate.mutate(feed.id)}>{t('feeds.newLink')}</Button>
              <Button variant="ghost" size="sm" icon="trash" onClick={() => revoke.mutate(feed.id)}>{t('common:actions.remove')}</Button>
            </span>
          </li>
        ))}
      </ul>
      <ErrorNotice error={feeds.error ?? rotate.error ?? revoke.error} />

      <Modal
        open={creating}
        title={t('feeds.createTitle')}
        onClose={() => setCreating(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreating(false)}>{t('common:actions.cancel')}</Button>
            <Button loading={create.isPending} onClick={() => create.mutate()}>{t('common:actions.create')}</Button>
          </>
        }
      >
        <div className="space-y-4 text-sm">
          <label className="field">
            {t('feeds.scopeLabel')}
            <ChoiceSelect
              className="input"
              value={draft.scope_type}
              options={FEED_SCOPES}
              optionLabel={(scope) => t(`feeds.scopeOption.${scope}`)}
              onChange={(scope) => setDraft({ scope_type: scope, include_rehearsals: draft.include_rehearsals, layers: [] })}
            />
          </label>
          {draft.scope_type === 'team' ? (
            <label className="field">
              {t('feeds.teamLabel')}
              <Select
                value={draft.team_id ?? ''}
                onChange={(team_id) => setDraft({ ...draft, team_id })}
                options={[
                  { value: '', label: t('feeds.choose') },
                  ...(teams.data ?? []).map((team) => ({ value: team.id, label: team.name, dotColor: team.color })),
                ]}
              />
            </label>
          ) : (
            <label className="field">
              {t('feeds.serviceTypeLabel')}
              <Select
                value={draft.service_type_id ?? ''}
                onChange={(service_type_id) => setDraft({ ...draft, service_type_id })}
                options={[
                  { value: '', label: t('feeds.choose') },
                  ...(serviceTypes.data ?? []).map((st) => ({ value: st.id, label: st.name })),
                ]}
              />
            </label>
          )}
          <label className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              className="size-4 rounded border-slate-300 accent-brand-600 dark:border-slate-600"
              checked={draft.include_rehearsals ?? true}
              onChange={(e) => setDraft({ ...draft, include_rehearsals: e.target.checked })}
            />
            {t('feeds.includeRehearsals')}
          </label>
          {draft.scope_type === 'team' && (
            <div className="surface-inset p-3">
              <p className="mb-2 text-slate-600 dark:text-slate-300">{t('feeds.layersHint')}</p>
              <LayerToggles teamId={draft.team_id ?? ''} layers={draft.layers ?? []} onChange={(layers) => setDraft({ ...draft, layers })} />
            </div>
          )}
          <label className="field">
            {t('feeds.nameLabel')}
            <input className="input" maxLength={80} value={draft.label ?? ''} onChange={(e) => setDraft({ ...draft, label: e.target.value || null })} />
          </label>
          <ErrorNotice error={create.error} />
        </div>
      </Modal>

      <Modal open={Boolean(created)} title={t('feeds.linkTitle')} onClose={() => setCreated(null)}>
        {created && (
          <div className="space-y-2 text-sm">
            <p>{t('feeds.linkOnce')}</p>
            <input className="input font-mono text-xs" readOnly value={created.url} onFocus={(event) => event.target.select()} aria-label={t('feeds.urlLabel')} />
            <a className="inline-flex items-center gap-1 font-medium text-brand-700 underline dark:text-brand-200" href={created.webcal_url}>
              <Icon name="calendar" className="size-4" />{t('feeds.openInApp')}</a>
          </div>
        )}
      </Modal>
    </section>
  );
};
