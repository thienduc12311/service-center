import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useInfiniteQuery, useMutation, useMutationState, useQuery, useQueryClient, type DefaultError, type InfiniteData, type MutationStatus } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import {
  chatStartableTeams,
  conversationAccess,
  conversationMessageActions,
  conversationMessageState,
  conversationReadMark,
  CONVERSATION_PAGE_SIZE,
  CONVERSATION_SEARCH_MIN,
  CONVERSATION_THREAD_POLL_MS,
  mergeConversationPages,
  type ConversationDetail,
  type ConversationMessage,
  type ConversationReportReason,
  type ConversationSummary,
  type DiscussionPage,
} from '@service-center/shared';
import { api, getStoredOrganizationId } from '../lib/api';
import { supabase } from '../lib/supabase';
import { keys, useConversation, useConversations, useMentionCandidates, useTeams } from '../hooks/queries';
import { scopedQuery, useQueryScope } from '../hooks/scopedQuery';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { matchesSearch } from '../lib/search';
import { useAuth } from '../providers/AuthProvider';
import { useErrorText, useFormatters, type Formatters } from '../i18n';
import { Badge, Button, ChoiceSelect, EmptyState, ErrorNotice, ListErrorNotice, listFailed, Modal, Notice, PageHeader, Select, SkeletonList, Spinner, useConfirmDialog } from '../components/ui';
import { Icon } from '../components/icons';
import { DiscussionComposer, type DiscussionSubmission } from '../components/collaboration/DiscussionComposer';
import { DiscussionEntry } from '../components/collaboration/DiscussionEntry';

// Match the lg breakpoint used by the chat sidebar.
const twoPanes = () => window.matchMedia('(min-width: 64rem)');
const subscribeToPaneWidth = (notify: () => void) => {
  const media = twoPanes();
  media.addEventListener('change', notify);
  return () => media.removeEventListener('change', notify);
};
const showBothPanes = () => twoPanes().matches;

const REPORT_REASONS: readonly ConversationReportReason[] = ['spam', 'harassment', 'inappropriate', 'safety', 'other'];

const conversationLabel = (conversation: ConversationSummary, t: TFunction<'messages'>, format: Formatters): string =>
  conversation.kind === 'plan' && conversation.service_date
    ? t('chatPage.planConversation', { title: conversation.title, date: format.date(conversation.service_date) })
    : conversation.title;

interface ReportModalProps {
  conversationId: string;
  message: ConversationMessage;
  onClose: () => void;
  /** Block the author too, once the report is in. */
  onBlock: () => void;
}

const ReportModal = ({ conversationId, message, onClose, onBlock }: ReportModalProps) => {
  const { t } = useTranslation(['messages', 'common']);
  const [reason, setReason] = useState<ConversationReportReason>('inappropriate');
  const [details, setDetails] = useState('');
  const report = useMutation({ mutationFn: () => api.reportConversationMessage(conversationId, message.id, { reason, details: details || undefined }) });
  return (
    <Modal open title={t('reportModal.title')} onClose={onClose}>
      {report.isSuccess ? (
        <>
          <Notice tone="success">{t('reportModal.thanks')}</Notice>
          <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
            {t('mobileChat.blockAfterReport', { name: message.author_name ?? t('common:fallback.someone') })}
          </p>
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="danger" onClick={onBlock}>{t('mobileChat.block')}</Button>
            <Button onClick={onClose}>{t('common:actions.done')}</Button>
          </div>
        </>
      ) : (
        <div className="space-y-3 text-sm">
          <p className="surface-inset whitespace-pre-wrap break-words px-3 py-2 text-slate-600 dark:text-slate-300">{message.body}</p>
          <ChoiceSelect className="input" value={reason} options={REPORT_REASONS} optionLabel={(value) => t(`reportModal.reasons.${value}`)} onChange={setReason} aria-label={t('reportModal.reason')} />
          <textarea className="input" rows={3} maxLength={1000} placeholder={t('reportModal.detailsPlaceholder')} value={details} onChange={(event) => setDetails(event.target.value)} />
          <ErrorNotice error={report.error} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>{t('common:actions.cancel')}</Button>
            <Button loading={report.isPending} onClick={() => report.mutate()}>{t('reportModal.submit')}</Button>
          </div>
        </div>
      )}
    </Modal>
  );
};

interface ConversationThreadProps {
  conversationId: string;
}

interface OutgoingMessage extends DiscussionSubmission {
  replyToId: string | null;
  createdAt: string;
}

/** One send of an outgoing message, as the mutation cache tracks it. */
interface SendAttempt {
  draft: OutgoingMessage;
  status: MutationStatus;
  error: DefaultError | null;
}

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

const isOutgoingMessage = (value: unknown): value is OutgoingMessage =>
  typeof value === 'object' && value !== null
  && 'id' in value && typeof value.id === 'string'
  && 'body' in value && typeof value.body === 'string'
  && 'mentionIds' in value && isStringArray(value.mentionIds)
  && 'replyToId' in value && (value.replyToId === null || typeof value.replyToId === 'string')
  && 'createdAt' in value && typeof value.createdAt === 'string';

/** Where the thread was scrolled before older messages were added above it. */
interface ScrollAnchor {
  height: number;
  top: number;
}

const ConversationThread = ({ conversationId }: ConversationThreadProps) => {
  const { t } = useTranslation(['messages', 'common']);
  const format = useFormatters();
  const errorText = useErrorText();
  const { session } = useAuth();
  const { org: organizationId, authorization } = useQueryScope();
  const client = useQueryClient();
  const detail = useConversation(conversationId);
  const threadKey = detail.queryKey;
  const searchKey = [...threadKey, 'search'] as const;
  const accountId = session?.user.id;
  const sendKey = ['conversation-send', organizationId, accountId, conversationId];
  const candidates = useMentionCandidates(detail.data ? { conversation_id: conversationId } : null);
  const [replyTo, setReplyTo] = useState<ConversationMessage | null>(null);
  const [reporting, setReporting] = useState<ConversationMessage | null>(null);
  const [search, setSearch] = useState('');
  // Ask once typing settles, and keep the last results on screen meanwhile.
  const searchTerm = useDebouncedValue(search.trim());
  const results = useQuery({
    ...scopedQuery([...searchKey, searchTerm], authorization, [conversationId]),
    queryFn: () => api.conversationMessages(conversationId, { q: searchTerm, limit: 30 }),
    enabled: Boolean(detail.data && !detail.error) && searchTerm.length >= CONVERSATION_SEARCH_MIN,
    refetchInterval: CONVERSATION_THREAD_POLL_MS,
  });
  const [historyStart, setHistoryStart] = useState<string | null>(null);
  const historyPrefix = [...threadKey, 'history'] as const;
  const historyKey = [...historyPrefix, historyStart] as const;
  const older = useInfiniteQuery({
    queryKey: historyKey,
    queryFn: ({ pageParam }) => api.conversationMessages(conversationId, { before: pageParam, limit: CONVERSATION_PAGE_SIZE }),
    initialPageParam: historyStart ?? undefined,
    getNextPageParam: (page) => page.next_before ?? undefined,
    enabled: Boolean(historyStart && detail.data && !detail.error),
    retry: false,
  });
  const olderMessages = older.data?.pages.flatMap((page) => page.data) ?? [];
  const scrollAnchor = useRef<ScrollAnchor | null>(null);
  const patchOlder = (message: ConversationMessage) => {
    client.setQueryData<InfiniteData<DiscussionPage<ConversationMessage>>>(historyKey, (current) => current && ({
      ...current,
      pages: current.pages.map((page) => ({
        ...page,
        data: page.data.map((known) => known.id === message.id ? message : known),
      })),
    }));
  };
  const refreshList = () => client.invalidateQueries({ queryKey: keys.conversations(organizationId) });
  const refresh = () => Promise.all([
    refreshList(),
    client.invalidateQueries({ queryKey: threadKey }),
  ]);

  const send = useMutation({
    mutationKey: sendKey,
    networkMode: 'always',
    mutationFn: (draft: OutgoingMessage) => api.postConversationMessage(conversationId, {
      id: draft.id, body: draft.body, reply_to_id: draft.replyToId, mention_person_ids: draft.mentionIds,
    }),
    onSuccess: async ({ item }) => {
      // A read that started before the save can still contain the old thread.
      const { data } = await supabase.auth.getSession();
      if (!accountId || data.session?.user.id !== accountId || getStoredOrganizationId() !== organizationId) return;
      await client.cancelQueries({ queryKey: threadKey, exact: true });
      client.setQueryData<ConversationDetail>(threadKey, (current) => {
        if (!current || current.messages.data.some((message) => message.id === item.id)) return current;
        return { ...current, messages: { ...current.messages, data: mergeConversationPages(current.messages.data, [item]) } };
      });
      void refresh();
    },
    onError: () => {
      // A lost response may still have committed the message.
      void refresh();
    },
  });
  const sendAttempts = useMutationState({
    filters: { mutationKey: sendKey, exact: true, predicate: (mutation) => mutation.state.variables !== undefined },
    select: ({ state }): SendAttempt | null =>
      isOutgoingMessage(state.variables) ? { draft: state.variables, status: state.status, error: state.error } : null,
  });
  const confirmedIds = new Set(detail.data?.messages.data.map((message) => message.id));
  const latestAttempts = new Map<string, SendAttempt>();
  for (const attempt of sendAttempts) if (attempt) latestAttempts.set(attempt.draft.id, attempt);
  const outgoing = [...latestAttempts.values()].filter(({ draft, status }) =>
    !confirmedIds.has(draft.id) && (status === 'pending' || status === 'error'));
  const latestOutgoing = outgoing.at(-1)?.draft.id;
  const newest = detail.data?.messages.data.at(-1)?.created_at;
  const scroller = useRef<HTMLDivElement>(null);
  // The pane scrolls on its own, so keep the newest message in view.
  useEffect(() => {
    const element = scroller.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [newest, latestOutgoing, detail.isLoading]);
  useEffect(() => {
    // Reading the thread moves the read position forward (never back), up to the newest message shown.
    const mark = conversationReadMark(detail.data?.messages.data ?? [], detail.data?.conversation.unread_count ?? 0, null);
    if (mark) void api.markConversationRead(conversationId, mark).then(refreshList);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, newest]);
  // Older messages go in above: keep the ones the reader was looking at where they were.
  useLayoutEffect(() => {
    const element = scroller.current;
    const anchor = scrollAnchor.current;
    if (!element || !anchor) return;
    element.scrollTop = anchor.top + (element.scrollHeight - anchor.height);
    scrollAnchor.current = null;
  }, [olderMessages.length]);

  const mute = useMutation({ mutationFn: (muted: boolean) => api.muteConversation(conversationId, muted), onSuccess: refresh });
  const remove = useMutation({
    mutationFn: (message: ConversationMessage) => api.deleteConversationMessage(conversationId, message.id),
    onSuccess: (message) => { patchOlder(message); return refresh(); },
  });
  const restore = useMutation({
    mutationFn: (message: ConversationMessage) => api.restoreConversationMessage(conversationId, message.id),
    onSuccess: (message) => { patchOlder(message); return refresh(); },
  });
  const block = useMutation({
    mutationFn: (message: ConversationMessage) => api.blockUser(message.author_id),
    onSuccess: async ({ blocked_id }) => {
      setReporting(null);
      setReplyTo((message) => message?.author_id === blocked_id ? null : message);
      // An in-flight read may still contain messages from before the block.
      await client.cancelQueries({ queryKey: threadKey });
      const withoutBlocked = (page: DiscussionPage<ConversationMessage>): DiscussionPage<ConversationMessage> => ({
        ...page,
        data: page.data.filter((message) => message.author_id !== blocked_id),
      });
      client.setQueryData<ConversationDetail>(threadKey, (current) => current && ({
        ...current,
        messages: withoutBlocked(current.messages),
      }));
      client.setQueriesData<DiscussionPage<ConversationMessage>>({ queryKey: searchKey }, (page) => page && withoutBlocked(page));
      client.setQueriesData<InfiniteData<DiscussionPage<ConversationMessage>>>(
        { queryKey: historyPrefix },
        (current) => current && ({ ...current, pages: current.pages.map(withoutBlocked) }),
      );
      void client.invalidateQueries({ queryKey: keys.all(organizationId) });
    },
  });
  const confirm = useConfirmDialog();
  const confirmBlock = (message: ConversationMessage) => {
    const name = message.author_name ?? t('common:fallback.someone');
    void confirm.ask({
      title: t('mobileChat.blockTitle', { name }),
      message: t('mobileChat.blockMessage', { name }),
      confirmLabel: t('mobileChat.block'),
      icon: 'ban',
      onConfirm: () => block.mutate(message),
    });
  };
  const resolve = useMutation({
    mutationFn: (input: { reportId: string; action: 'dismiss' | 'hide' }) => api.resolveConversationReport(conversationId, input.reportId, { action: input.action }),
    onSuccess: refresh,
  });

  if (detail.isLoading) return <div className="p-4"><SkeletonList rows={4} /></div>;
  const unavailable = [detail.error, older.error, results.error].some((error) => conversationAccess(error) === 'unavailable');
  if (!detail.data || unavailable) {
    return (
      <div className="grid flex-1 place-items-center p-4">
        <EmptyState
          compact
          icon="chat"
          title={t('conversation.notAvailableTitle')}
          description={t('conversation.notAvailableDescription')}
        />
      </div>
    );
  }
  const { conversation, messages, reports } = detail.data;
  const thread = mergeConversationPages(olderMessages, messages.data);
  const byId = new Map(thread.map((message) => [message.id, message]));
  const searching = search.trim().length >= CONVERSATION_SEARCH_MIN;
  // Results for exactly what is typed, not the previous search kept on screen.
  const searchSettled = searching && searchTerm === search.trim() && results.isSuccess && !results.isPlaceholderData;
  const shown = searching ? results.data?.data ?? [] : thread;
  const canLoadOlder = historyStart ? !older.data || older.hasNextPage : Boolean(messages.next_before);
  const loadOlder = () => {
    const element = scroller.current;
    if (element) scrollAnchor.current = { height: element.scrollHeight, top: element.scrollTop };
    if (!historyStart) setHistoryStart(messages.next_before);
    else if (!older.data) void older.refetch();
    else void older.fetchNextPage();
  };
  const shownOutgoing = searching ? [] : outgoing;
  const quoteFor = (parentId: string | null) => {
    if (!parentId) return null;
    const parent = byId.get(parentId);
    if (!parent) return null;
    return parent.body
      ? t('conversation.quote', { author: parent.author_name ?? t('common:fallback.someone'), body: parent.body })
      : t('conversation.quoteRemoved', { author: parent.author_name ?? t('common:fallback.someone') });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-app-border px-4 py-3">
        <Link
          to="/chat"
          className="-ml-1 grid size-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 lg:hidden dark:hover:bg-slate-800"
          aria-label={t('common:actions.back')}
        >
          <Icon name="chevronLeft" className="size-4" />
        </Link>
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-200">
          <Icon name={conversation.kind === 'plan' ? 'plans' : 'team'} className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold text-slate-900 dark:text-white">{conversationLabel(conversation, t, format)}</h2>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500 dark:text-slate-400">{t(`conversation.kinds.${conversation.kind}`)}</span>
            {conversation.plan_id && <Link className="font-medium text-brand-600 hover:underline dark:text-brand-200" to={`/plans/${conversation.plan_id}`}>{t('conversation.openPlan')}</Link>}
          </div>
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <div className="relative min-w-0 flex-1 sm:w-48 sm:flex-none">
            <Icon name="search" className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-slate-400" />
            <input className="input h-9 pl-8 text-sm" placeholder={t('conversation.searchPlaceholder')} value={search} onChange={(event) => setSearch(event.target.value)} aria-label={t('conversation.searchLabel')} />
          </div>
          <Button variant="secondary" icon="bell" loading={mute.isPending} onClick={() => mute.mutate(!conversation.muted)}>
            {conversation.muted ? t('conversation.unmute') : t('conversation.mute')}
          </Button>
        </div>
      </div>

      <div ref={scroller} className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {conversation.can_moderate && reports.length > 0 && (
          <section className="mb-4 rounded-xl bg-amber-50 p-3 text-sm ring-1 ring-inset ring-amber-600/20 dark:bg-amber-500/10 dark:ring-amber-500/25">
            <h3 className="mb-2 flex items-center gap-2 font-medium text-amber-900 dark:text-amber-200">
              <Icon name="alert" className="size-4" />
              {t('conversation.reportsHeading', { count: reports.length })}
            </h3>
            <ul className="space-y-2">
              {reports.map((report) => (
                <li key={report.id} className="rounded-lg bg-white p-3 ring-1 ring-amber-600/10 dark:bg-slate-900 dark:ring-amber-500/20">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {report.message_author_name
                      ? t('conversation.reportLine', {
                          reporter: report.reporter_name ?? t('common:fallback.someone'),
                          author: report.message_author_name,
                          reason: t(`reportModal.reasons.${report.reason}`),
                        })
                      : t('conversation.reportLineNoAuthor', {
                          reporter: report.reporter_name ?? t('common:fallback.someone'),
                          reason: t(`reportModal.reasons.${report.reason}`),
                        })}
                  </p>
                  {report.details && <p className="text-xs text-slate-600 dark:text-slate-300">{t('conversation.reportDetails', { details: report.details })}</p>}
                  <p className="my-2 text-slate-700 dark:text-slate-200">{report.message_body || <em className="text-slate-400">{t('conversation.alreadyRemoved')}</em>}</p>
                  <div className="flex gap-2">
                    <Button variant="danger" size="sm" onClick={() => resolve.mutate({ reportId: report.id, action: 'hide' })}>{t('conversation.hideMessage')}</Button>
                    <Button variant="secondary" size="sm" onClick={() => resolve.mutate({ reportId: report.id, action: 'dismiss' })}>{t('conversation.dismiss')}</Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="mb-3 empty:hidden">
          <ErrorNotice error={remove.error ?? restore.error ?? resolve.error ?? mute.error ?? block.error ?? older.error ?? results.error ?? detail.error} />
        </div>
        {!searching && canLoadOlder && (
          <div className="mb-3 flex flex-col items-center gap-2 text-xs text-slate-400">
            <span>{t('conversation.showingLatest', { count: thread.length })}</span>
            <Button variant="secondary" size="sm" loading={older.isFetching} onClick={loadOlder}>
              {t('conversation.loadOlder')}
            </Button>
          </div>
        )}
        {searching && results.data?.next_before && (
          <p className="mb-3 text-center text-xs text-slate-400">{t('conversation.searchNewestMatches', { count: shown.length })}</p>
        )}
        {searching && shown.length === 0 && !searchSettled && !results.isError ? (
          <p role="status" className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500 dark:text-slate-400">
            <Spinner className="size-4" />
            {t('conversation.searching')}
          </p>
        ) : shown.length === 0 && shownOutgoing.length === 0 ? (
          <EmptyState compact icon={searching ? 'search' : 'chat'} title={searching ? t('conversation.noMatches') : t('conversation.noMessages')} />
        ) : (
          <ul className="space-y-1">
            {shown.map((message) => {
              const state = conversationMessageState(message);
              const removed = state === 'hidden' ? t('conversation.hiddenByModerator') : state === 'deleted' ? t('conversation.messageDeleted') : null;
              const allowed = conversationMessageActions(message, conversation);
              return (
                <DiscussionEntry
                  key={message.id}
                  variant="bubble"
                  mine={message.is_mine}
                  authorName={message.author_name}
                  body={message.body}
                  createdAt={message.created_at}
                  editedAt={message.edited_at}
                  removedLabel={removed}
                  mentions={message.mentions}
                  showMentionOutcomes={message.is_mine}
                  quote={quoteFor(message.reply_to_id)}
                  canEdit={allowed.edit}
                  onSaveEdit={async (body) => {
                    patchOlder(await api.editConversationMessage(conversationId, message.id, { body }));
                    await refresh();
                  }}
                  authorActions={[
                    ...(allowed.report ? [{ label: t('authorMenu.report'), icon: 'flag' as const, onClick: () => setReporting(message) }] : []),
                    ...(allowed.block
                      ? [{ label: t('authorMenu.block', { name: message.author_name ?? t('common:fallback.someone') }), icon: 'ban' as const, danger: true, onClick: () => confirmBlock(message) }]
                      : []),
                  ]}
                  authorMenuHint={t('authorMenu.hint', { name: message.author_name ?? t('common:fallback.someone') })}
                  actions={[
                    ...(allowed.reply ? [{ label: t('conversation.reply'), onClick: () => setReplyTo(message) }] : []),
                    ...(allowed.delete
                      ? [{
                          label: t('common:actions.delete'),
                          danger: true,
                          onClick: () => {
                            void confirm.ask({
                              title: t('common:actions.delete'),
                              message: t('conversation.deleteConfirm'),
                              confirmLabel: t('common:actions.delete'),
                              onConfirm: () => remove.mutate(message),
                            });
                          },
                        }]
                      : []),
                    ...(allowed.restore ? [{ label: t('common:actions.restore'), onClick: () => restore.mutate(message) }] : []),
                  ]}
                />
              );
            })}
            {shownOutgoing.map(({ draft, status, error }) => (
              <DiscussionEntry
                key={draft.id}
                variant="bubble"
                mine
                authorName={null}
                body={draft.body}
                createdAt={draft.createdAt}
                editedAt={null}
                removedLabel={null}
                mentions={[]}
                showMentionOutcomes={false}
                quote={quoteFor(draft.replyToId)}
                canEdit={false}
                status={status === 'pending' ? (
                  <span role="status" className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t('delivery.status.sending')}</span>
                ) : (
                  <span role="status" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                    {t('composer.notSent', { reason: errorText(error) })}
                  </span>
                )}
                actions={status === 'error' ? [{
                  label: t('common:actions.retry'),
                  onClick: () => send.mutate(draft),
                }] : []}
              />
            ))}
          </ul>
        )}
      </div>

      <div className="sticky bottom-0 border-t border-app-border bg-app-surface px-4 pt-3 pb-3">
        <DiscussionComposer
          candidates={candidates.data ?? []}
          placeholder={t('conversation.composerPlaceholder', { name: conversation.title })}
          submitLabel={t('common:actions.send')}
          context={replyTo
            ? replyTo.author_name
              ? t('conversation.replyingTo', { name: replyTo.author_name })
              : t('conversation.replyingToUnknown')
            : null}
          onClearContext={() => setReplyTo(null)}
          onSubmit={(draft) => {
            setSearch('');
            send.mutate({ ...draft, replyToId: replyTo?.id ?? null, createdAt: new Date().toISOString() });
          }}
        />
        <p className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-400">
          <Icon name="info" className="size-3.5 shrink-0" />
          {t('conversation.privacyNote')}
        </p>
      </div>
      {reporting && <ReportModal conversationId={conversationId} message={reporting} onClose={() => setReporting(null)} onBlock={() => confirmBlock(reporting)} />}
      {confirm.dialog}
    </div>
  );
};

/** Team and plan conversations the signed-in person currently belongs to. */
export const ChatPage = () => {
  const { t } = useTranslation(['messages', 'common']);
  const format = useFormatters();
  const { conversationId } = useParams<{ conversationId: string }>();
  const navigate = useNavigate();
  const { user, can, organizationId } = useAuth();
  const { authorization } = useQueryScope();
  const client = useQueryClient();
  const wide = useSyncExternalStore(subscribeToPaneWidth, showBothPanes);
  const conversations = useConversations(!conversationId || wide);
  const teams = useTeams();
  const myId = user?.profile.id;
  const startable = chatStartableTeams(teams.data ?? [], myId, (team) =>
    can('scheduling.manage', { teamId: team.id, serviceTypeId: team.service_type_id })
    || can('teams.manage', { teamId: team.id, serviceTypeId: team.service_type_id }));
  const open = useMutation({
    mutationFn: (teamId: string) => api.openConversation({ kind: 'team', target_id: teamId }),
    onSuccess: async (conversation) => {
      await client.invalidateQueries({ queryKey: keys.conversations(organizationId) });
      navigate(`/chat/${conversation.id}`);
    },
  });

  const [listSearch, setListSearch] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const loaded = conversations.data ?? [];
  // Filters the conversations loaded so far; the list endpoint has no search.
  const filtering = unreadOnly || listSearch.trim().length > 0;
  const list = loaded.filter((conversation) =>
    (!unreadOnly || conversation.unread_count > 0)
    && matchesSearch(listSearch, [conversation.title, conversationLabel(conversation, t, format)]));

  return (
    <div>
      <PageHeader title={t('chatPage.title')} subtitle={t('chatPage.subtitle')} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-6">
        <aside className={`card flex min-h-0 flex-col overflow-hidden lg:h-[calc(100dvh-14rem)] lg:min-h-[28rem] ${conversationId ? 'hidden lg:flex' : ''}`}>
          <div className="space-y-2 border-b border-app-border p-3">
            <Select
              value=""
              aria-label={t('chatPage.openTeamChat')}
              placeholder={t('chatPage.openTeamChatOption')}
              onChange={(value) => { if (value) open.mutate(value); }}
              options={[
                { value: '', label: t('chatPage.openTeamChatOption') },
                ...startable.map((team) => ({ value: team.id, label: team.name, dotColor: team.color })),
              ]}
            />
            {loaded.length > 0 && (
              <div className="flex items-center gap-2">
                <div className="relative min-w-0 flex-1">
                  <Icon name="search" className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    className="input h-9 pl-8 text-sm"
                    value={listSearch}
                    onChange={(event) => setListSearch(event.target.value)}
                    placeholder={t('chatPage.searchPlaceholder')}
                    aria-label={t('chatPage.searchLabel')}
                  />
                </div>
                <button
                  type="button"
                  aria-pressed={unreadOnly}
                  onClick={() => setUnreadOnly(!unreadOnly)}
                  className={`h-9 shrink-0 rounded-xl px-3 text-sm font-medium ring-1 ring-inset transition ${
                    unreadOnly
                      ? 'bg-brand-50 text-brand-700 ring-brand-200 dark:bg-brand-500/15 dark:text-brand-200 dark:ring-brand-500/30'
                      : 'text-slate-600 ring-slate-300 hover:bg-slate-50 dark:text-slate-300 dark:ring-slate-700 dark:hover:bg-slate-800'
                  }`}
                >
                  {t('chatPage.unreadOnly')}
                </button>
              </div>
            )}
            {filtering && conversations.hasNextPage && (
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('chatPage.filterScope', { count: loaded.length })}</p>
            )}
            <ErrorNotice error={open.error ?? (listFailed(conversations) ? null : conversations.error)} />
          </div>
          {conversations.isLoading ? (
            <div className="p-3"><SkeletonList rows={4} /></div>
          ) : listFailed(conversations) ? (
            <div className="p-3"><ListErrorNotice query={conversations} /></div>
          ) : loaded.length === 0 ? (
            <EmptyState compact icon="chat" title={t('chatPage.noConversations')} />
          ) : list.length === 0 && !conversations.hasNextPage ? (
            <EmptyState compact icon="search" title={unreadOnly && !listSearch.trim() ? t('chatPage.noUnread') : t('chatPage.noMatches')} />
          ) : (
            <ul className="scrollbar-thin min-h-0 flex-1 space-y-0.5 overflow-y-auto p-2">
              {list.map((conversation) => {
                const current = conversation.id === conversationId;
                return (
                  <li key={conversation.id}>
                    <Link
                      to={`/chat/${conversation.id}`}
                      aria-current={current ? 'page' : undefined}
                      className={`flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm transition ${
                        current
                          ? 'bg-brand-50 ring-1 ring-inset ring-brand-100 dark:bg-brand-500/15 dark:ring-brand-500/25'
                          : 'hover:bg-slate-100 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <span
                        className={`grid size-9 shrink-0 place-items-center rounded-xl ${
                          current ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        <Icon name={conversation.kind === 'plan' ? 'plans' : 'team'} className="size-4" />
                      </span>
                      <span
                        className={`min-w-0 flex-1 truncate ${
                          conversation.unread_count > 0 ? 'font-semibold text-slate-900 dark:text-white' : 'text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {conversationLabel(conversation, t, format)}
                      </span>
                      {conversation.muted && (
                        <span title={t('chatPage.muted')} aria-label={t('chatPage.muted')} className="text-slate-400">
                          <Icon name="bell" className="size-3.5 opacity-60" />
                        </span>
                      )}
                      {conversation.open_reports > 0 && <Badge tone="bg-amber-50 text-amber-800 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/25">{t('chatPage.reports', { count: conversation.open_reports })}</Badge>}
                      {conversation.unread_count > 0 && (
                        <span className="min-w-5 rounded-full bg-brand-600 px-1.5 text-center text-xs font-semibold text-white tabular-nums" aria-label={t('chatPage.unread', { count: conversation.unread_count })}>
                          {conversation.unread_count}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
              {list.length === 0 && (
                <li className="px-2 py-4 text-center text-sm text-slate-500 dark:text-slate-400">
                  {unreadOnly && !listSearch.trim() ? t('chatPage.noUnread') : t('chatPage.noMatches')}
                </li>
              )}
              {conversations.hasNextPage && (
                <li>
                  <Button variant="secondary" className="w-full" loading={conversations.isFetchingNextPage} onClick={() => void conversations.fetchNextPage()}>
                    {t('chatPage.loadMore')}
                  </Button>
                </li>
              )}
            </ul>
          )}
        </aside>
        <section className={`card flex min-h-[28rem] min-w-0 flex-col overflow-hidden lg:h-[calc(100dvh-14rem)] ${conversationId ? '' : 'hidden lg:flex'}`}>
          {conversationId ? <ConversationThread
            key={JSON.stringify([organizationId, authorization, conversationId])}
            conversationId={conversationId}
          /> : (
            <div className="grid flex-1 place-items-center p-6">
              <EmptyState compact icon="chat" title={t('chatPage.choose')} />
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
