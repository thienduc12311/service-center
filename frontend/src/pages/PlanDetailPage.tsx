import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ApiError,
  LocalizedError,
  computePlanSchedule,
  itemNoteCounts as countItemNotes,
  movedItemIds,
  isAdmin,
  nextOccurrence,
  pickPlanNeighbours,
  planNeighbourQueries,
  selectServiceTime,
  serviceTimesOf,
  serviceSongBookDocumentFromPlan,
  type AssignmentDetail,
  type PlanDetail,
  type PlanItemDetail,
  type SongBookAttachmentsByItem,
  canOpenPlanChat,
} from '@service-center/shared';
import { api } from '../lib/api';
import { useSongBookPdfExport } from '../hooks/chart-export';
import { keys, useInvalidatePlan, useInvalidatePlans, usePlan, usePlanNotes, usePlans, useTeams, useTemplateApplications } from '../hooks/queries';
import { useAuth } from '../providers/AuthProvider';
import { useLanguage } from '../i18n';
import { Button, EmptyState, ErrorNotice, Loading, Menu, MenuItem, Notice, Tabs, useConfirmDialog } from '../components/ui';
import { Icon } from '../components/icons';
import { MessageComposerModal } from '../components/collaboration/MessageComposerModal';
import { PlanWorkspaceHeader } from '../components/plan/PlanWorkspaceHeader';
import { PlanSidebar } from '../components/plan/PlanSidebar';
import { OrderTab } from '../components/plan/OrderTab';
import { TeamsTab } from '../components/plan/TeamsTab';
import { PlanDeliveryPanel } from '../components/plan/PlanDeliveryPanel';
import { RehearseTab } from '../components/plan/RehearseTab';
import { StageTab } from '../components/stage/StageTab';
import { AttendanceTab } from '../components/plan/AttendanceTab';
import { ShareTab } from '../components/plan/ShareTab';
import { PlanFilesTab } from '../components/files/PlanFilesTab';
import { AddItemModal } from '../components/plan/AddItemModal';
import { SongBrowserPanel } from '../components/plan/SongBrowserPanel';
import { INSERT_AT_END, advanceInsertPoint, type OrderInsertPoint } from '../components/plan/insertPoint';
import { EditItemModal } from '../components/plan/EditItemModal';
import { useOptimisticReorder } from '../components/plan/useOrderMutations';
import { PrintOrderModal } from '../components/plan/PrintOrderModal';
import { SongBookExportModal } from '../components/plan/SongBookExportModal';
import { SchedulePeopleModal } from '../components/plan/SchedulePeopleModal';
import { EditTimesModal } from '../components/plan/EditTimesModal';
import { AssignmentTimesModal } from '../components/plan/AssignmentTimesModal';
import { ItemDiscussionModal } from '../components/collaboration/ItemDiscussionModal';
import { ImportTemplateModal } from '../components/plan/ImportTemplateModal';
import { CopyPlanModal } from '../components/plan/CopyPlanModal';
import { ApplyTemplateModal } from '../components/templates/ApplyTemplateModal';
import { SaveTemplateModal } from '../components/templates/SaveTemplateModal';
import { DeliveryOutcomeNotice } from '../components/plan/DeliveryOutcomeNotice';
import { PublishPlanModal } from '../components/plan/PublishPlanModal';
import { OpportunityPanel, type SignupSetupOption } from '../components/plan/OpportunityPanel';
import { PLAN_TABS, buildPlanTeams, type PlanTab } from '../components/plan/types';
import { useFormatters } from '../i18n';

/**
 * Reserve room for the 26rem drawer and 1rem gap. The shell's 2rem content
 * padding and centering within the area beside the 16rem rail already count.
 */
const SONG_BROWSER_ROOM = 'xl:pr-[max(0px,calc(25rem_-_max(0px,calc((100vw_-_96rem)_/_2))))]';

const PLAN_CHAT_RESTRICTED = new LocalizedError({ key: 'plans:planDetail.errors.planChatRestricted' });

/** Which dialog, if any, is on top of the workspace. */
type PlanDialog = 'add-item' | 'schedule-people' | 'edit-times' | 'import-template' | 'apply-template' | 'save-template' | 'print-order' | 'publish' | 'copy-plan' | 'song-book';

/** Publishing a plan, and whether to ask the people released on it. */
interface PublishVariables {
  planId: string;
  notify: boolean;
}

/** Asking a plan's released people once; the key makes a retry safe. */
interface NotifyVariables {
  planId: string;
  idempotencyKey: string;
}

/** Removing one item, made against the order revision it was seen at. */
interface RemoveItemVariables {
  planId: string;
  itemId: string;
  revision: number;
}

/** Releasing exactly the reviewed assignments of a plan. */
interface ReleaseVariables {
  planId: string;
  assignments: AssignmentDetail[];
}

/** How many people one position of a plan needs. */
interface SetNeedVariables {
  planId: string;
  positionId: string;
  needed: number;
}

export const PlanDetailPage = () => {
  const { planId } = useParams<{ planId: string }>();
  const { t } = useTranslation(['plans', 'common']);
  const { locale } = useLanguage();
  const format = useFormatters();
  const { can, canAnywhere, user, organizationId, role } = useAuth();
  const navigate = useNavigate();
  const invalidatePlan = useInvalidatePlan(planId);
  const invalidatePlans = useInvalidatePlans();
  const confirm = useConfirmDialog();

  const plan = usePlan(planId);
  const teams = useTeams();
  // F04: which requests were committed over a conflict (RLS shows only teams I schedule).
  const overrides = useQuery({
    queryKey: keys.conflictOverrides(organizationId, planId ?? ''),
    queryFn: planId ? () => api.planConflictOverrides(planId) : skipToken,
    enabled: Boolean(planId) && canAnywhere('scheduling.manage'),
  });
  // F10: which template revisions this plan's content came from.
  const templateApplications = useTemplateApplications(planId, canAnywhere('plans.edit'));
  const overrideReasons = useMemo(
    () => new Map((overrides.data ?? []).flatMap((row) => (row.assignment_id ? [[row.assignment_id, row.reason] as const] : []))),
    [overrides.data],
  );

  const [tab, setTab] = useState<PlanTab>('order');
  const [dialog, setDialog] = useState<PlanDialog | null>(null);
  const [showAllTeams, setShowAllTeams] = useState(false);
  const [editingNeeds, setEditingNeeds] = useState(false);
  const [editingTimesFor, setEditingTimesFor] = useState<AssignmentDetail | null>(null);
  const [discussingId, setDiscussingId] = useState<string | null>(null);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  /** The song browser: open or not, and where its songs go. */
  const [songBrowserOpen, setSongBrowserOpen] = useState(false);
  const [songInsertPoint, setSongInsertPoint] = useState<OrderInsertPoint>(INSERT_AT_END);
  /** Where the header / item form adds. */
  const [otherInsertPoint, setOtherInsertPoint] = useState<OrderInsertPoint>(INSERT_AT_END);
  /** F11: which service time the order is timed against; null = the first. */
  const [timeId, setTimeId] = useState<string | null>(null);
  const [composing, setComposing] = useState(false);
  const queryClient = useQueryClient();
  const openChat = useMutation({
    mutationFn: (id: string) => api.openConversation({ kind: 'plan', target_id: id }),
    onSuccess: async (conversation) => {
      await queryClient.invalidateQueries({ queryKey: keys.conversations(organizationId) });
      navigate(`/chat/${conversation.id}`);
    },
  });
  const notes = usePlanNotes(planId ?? '');
  const itemNoteCounts = useMemo(() => countItemNotes(notes.data?.notes ?? []), [notes.data]);

  // The ‹ › arrows: the plans either side of this one in its service type
  // (MOB-012 shared reads, so web and native step to the same plans).
  const neighbourQueries = plan.data ? planNeighbourQueries(plan.data) : null;
  const before = usePlans(neighbourQueries?.before ?? {}, Boolean(neighbourQueries));
  const after = usePlans(neighbourQueries?.after ?? {}, Boolean(neighbourQueries));

  const neighbours = useMemo(
    () => pickPlanNeighbours(planId ?? '', before.data?.data ?? [], after.data?.data ?? []),
    [after.data, before.data, planId],
  );

  // ADR-0006: publishing asks everyone released and never notified. The key
  // travels with the request so a retry never asks twice.
  const publish = useMutation({
    mutationFn: ({ planId: id, notify }: PublishVariables) =>
      api.updatePlan(id, { status: 'published', notify, idempotency_key: crypto.randomUUID() }),
    onSuccess: async () => {
      setDialog(null);
      await invalidatePlan(true);
    },
  });
  const unpublish = useMutation({
    mutationFn: (id: string) => api.updatePlan(id, { status: 'draft' }),
    onSuccess: async () => {
      publish.reset();
      await invalidatePlan(true);
    },
  });

  // The key travels with the request, so a retried request is answered with
  // the first one's outcomes instead of notifying everyone twice.
  const notify = useMutation({
    mutationFn: ({ planId: id, idempotencyKey }: NotifyVariables) => api.notifyPlan(id, { idempotency_key: idempotencyKey }),
    onSuccess: () => invalidatePlan(true),
  });

  // F11: order changes carry the revision they were made against; a stale
  // one is refused, and the refreshed order is shown instead.
  // Shown at once and rolled back if the save fails (drag-and-drop and the arrows).
  const reorder = useOptimisticReorder(planId ?? '');
  const songBookPdf = useSongBookPdfExport();

  const removeItem = useMutation({
    mutationFn: ({ planId: id, itemId, revision }: RemoveItemVariables) =>
      api.deletePlanItem(id, itemId, revision),
    onSettled: () => invalidatePlan(false),
  });

  // Exactly the reviewed ids; a repeated click is a no-op on the server.
  const release = useMutation({
    mutationFn: ({ planId: id, assignments }: ReleaseVariables) =>
      api.releaseAssignments(id, {
        assignment_ids: assignments.map((assignment) => assignment.id),
        expected_revisions: assignments.map((assignment) => ({
          assignment_id: assignment.id,
          request_revision: assignment.request_revision,
        })),
        notify: true,
        idempotency_key: crypto.randomUUID(),
      }),
    onSuccess: () => invalidatePlan(true),
  });

  const removeAssignment = useMutation({
    mutationFn: (assignmentId: string) => api.deleteAssignment(assignmentId),
    onSuccess: () => invalidatePlan(true),
  });

  const respond = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'confirmed' | 'declined' }) =>
      api.respondToAssignment(id, { status }),
    onSuccess: () => invalidatePlan(true),
  });

  const setNeed = useMutation({
    mutationFn: ({ planId: id, positionId, needed }: SetNeedVariables) =>
      api.setPlanPositionNeeds(id, { needs: [{ position_id: positionId, needed }] }),
    onSuccess: () => invalidatePlan(false),
  });

  const removePlan = useMutation({
    mutationFn: (id: string) => api.deletePlan(id),
    onSuccess: async () => {
      await invalidatePlans();
      navigate('/plans', { replace: true });
    },
  });

  /** "+" adds the next plan in the service type's rhythm, with the times shifted to match. */
  const addNextPlan = useMutation({
    mutationFn: async (current: PlanDetail) => {
      const start = nextOccurrence(
        current.service_date,
        current.service_type?.recurrence ?? 'weekly',
      );
      const offsetMs = start.getTime() - new Date(current.service_date).getTime();
      const shift = (iso: string): string => new Date(new Date(iso).getTime() + offsetMs).toISOString();

      return api.createPlan({
        title: current.title,
        service_type_id: current.service_type_id,
        service_date: start.toISOString(),
        location: current.location,
        status: 'draft',
        times: current.times.map((time) => ({
          kind: time.kind,
          name: time.name,
          starts_at: shift(time.starts_at),
          ends_at: shift(time.ends_at),
        })),
      });
    },
    onSuccess: async (created) => {
      await invalidatePlans();
      navigate(`/plans/${created.id}`);
    },
  });

  const everyTeam = useMemo(
    () =>
      plan.data
        ? buildPlanTeams({ plan: plan.data, teams: teams.data ?? [], includeEveryTeam: true })
        : [],
    [plan.data, teams.data],
  );

  const serviceTeams = useMemo(
    () =>
      plan.data
        ? buildPlanTeams({ plan: plan.data, teams: teams.data ?? [], includeEveryTeam: false })
        : [],
    [plan.data, teams.data],
  );

  /** "My Teams": the ones I'm a member of, or am scheduled on for this plan. */
  const myTeams = useMemo(() => {
    const me = user?.profile.id;
    if (!me) return [];
    return everyTeam.filter(
      (view) =>
        view.team.members.some((member) => member.user_id === me) ||
        [...view.positions.flatMap((position) => position.scheduled), ...view.unpositioned].some(
          (assignment) => assignment.user_id === me,
        ),
    );
  }, [everyTeam, user]);

  const organization = user?.memberships.find((membership) => membership.organization.id === organizationId)?.organization;
  const timeZone = organization?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const serviceTimes = useMemo(() => serviceTimesOf(plan.data?.times ?? []), [plan.data?.times]);
  const selectedTime = plan.data ? (selectServiceTime(plan.data.times, timeId) ?? selectServiceTime(plan.data.times)) : null;
  const schedule = useMemo(
    () => computePlanSchedule({ items: plan.data?.items ?? [], time: selectedTime ?? null }),
    [plan.data?.items, selectedTime],
  );
  const positionNames = useMemo(() => {
    const names = new Map<string, string>();
    for (const team of teams.data ?? []) for (const position of team.positions) names.set(position.id, position.name);
    for (const position of plan.data?.plan_positions ?? []) names.set(position.id, position.name);
    return names;
  }, [teams.data, plan.data?.plan_positions]);

  if (plan.isLoading) return <Loading />;
  if (plan.error) return <ErrorNotice error={plan.error} />;
  if (!plan.data || !planId) return <EmptyState icon="plans" title={t('planDetail.notFound')} />;

  const detail = plan.data;
  const discussing = detail.items.find((item) => item.id === discussingId) ?? null;
  const target = { serviceTypeId: detail.service_type_id };
  const canEditPlan = can('plans.edit', target);
  const canScheduleTeam = (teamId: string): boolean => can('scheduling.manage', { ...target, teamId });
  // Only offer the chat to people the server will let in (leaders and people scheduled on the plan).
  const canChat = canOpenPlanChat(canEditPlan || can('scheduling.manage', target), detail.assignments, user?.profile.id, detail.viewer_is_adult_person);
  const canSchedule = can('scheduling.manage', target) || (teams.data ?? []).some((team) => canScheduleTeam(team.id));
  const organizationName =
    user?.memberships.find((membership) => membership.organization.id === organizationId)
      ?.organization.name ?? t('common:app.name');
  const allAssignments = everyTeam.flatMap((view) => [...view.positions.flatMap((position) => position.scheduled), ...view.unpositioned]);
  const currentPersonId = allAssignments.find((assignment) => assignment.user_id === user?.profile.id)?.person_id ?? null;
  const signupOptions: SignupSetupOption[] = everyTeam.flatMap((view) => view.positions.map((position) => ({
    teamId: view.team.id,
    teamName: view.team.name,
    positionId: position.position.id,
    positionName: position.position.name,
    needed: position.needed,
    canManage: canScheduleTeam(view.team.id),
  })));

  const orderBusy = reorder.isPending || removeItem.isPending || plan.isFetching;
  const move = (index: number, direction: -1 | 1) => {
    const ids = movedItemIds(detail.items.map((item) => item.id), index, direction);
    if (!ids || orderBusy) return;
    reorder.mutate({ itemIds: ids, revision: detail.content_revision });
  };
  const reorderTo = (ids: string[]) => {
    if (orderBusy) return;
    reorder.mutate({ itemIds: ids, revision: detail.content_revision });
  };

  const confirmRemove = (item: PlanItemDetail) => {
    const notesOnItem = itemNoteCounts.get(item.id) ?? 0;
    const question = notesOnItem > 0
      ? t('planDetail.removeItemWithNotesConfirm', { title: item.title, count: notesOnItem })
      : t('planDetail.removeItemConfirm', { title: item.title });
    void confirm.ask({
      title: t('common:actions.remove'),
      message: question,
      confirmLabel: t('common:actions.remove'),
      onConfirm: () => removeItem.mutate({ planId, itemId: item.id, revision: detail.content_revision }),
    });
  };
  const orderError = reorder.error ?? removeItem.error;
  const orderStale = orderError instanceof ApiError && orderError.code === 'plan_revision_stale';
  const editingItem = detail.items.find((item) => item.id === editingItemId) ?? null;

  const openNeededPositions = () => {
    setTab('teams');
    setEditingNeeds(true);
  };

  const songBook = dialog === 'song-book' ? serviceSongBookDocumentFromPlan({ plan: detail, organizationName, timeZone, locale }) : null;
  const exportSongBook = (attachments: SongBookAttachmentsByItem) => {
    if (!songBook || songBookPdf.isExporting) return;
    songBookPdf.download({ book: songBook, attachments });
    setDialog(null);
  };
  const skippedSongBookFiles = songBookPdf.result?.skipped ?? [];

  const openSongBrowser = (point: OrderInsertPoint) => {
    setSongInsertPoint(point);
    setSongBrowserOpen(true);
  };
  const openAddOther = (point: OrderInsertPoint) => {
    setOtherInsertPoint(point);
    setDialog('add-item');
  };

  return (
    <div className={songBrowserOpen ? SONG_BROWSER_ROOM : undefined}>
      <PlanWorkspaceHeader
        plan={detail}
        organizationName={organizationName}
        canManage={canEditPlan}
        canNotify={canSchedule}
        previousPlanId={neighbours.previous}
        nextPlanId={neighbours.next}
        creatingNextPlan={addNextPlan.isPending}
        onCreateNextPlan={() => addNextPlan.mutate(detail)}
        onExportSongBook={() => {
          if (!songBookPdf.isExporting) setDialog('song-book');
        }}
        exportingSongBook={songBookPdf.isExporting}
        onTogglePublished={() => {
          if (detail.status === 'published') unpublish.mutate(planId);
          else setDialog('publish');
        }}
        onNotify={() => notify.mutate({ planId, idempotencyKey: crypto.randomUUID() })}
        onCopy={() => setDialog('copy-plan')}
        deleting={removePlan.isPending}
        onDelete={() => {
          if (removePlan.isPending) return;
          void confirm.ask({
            title: t('header.deletePlan'),
            message: t('planDetail.deleteConfirm', { title: detail.title }),
            confirmLabel: t('common:actions.delete'),
            onConfirm: () => removePlan.mutate(planId),
          });
        }}
      />

      <div className="mt-5 space-y-3">
        <ErrorNotice
          error={
            unpublish.error ??
            notify.error ??
            (orderStale ? null : orderError) ??
            respond.error ??
            release.error ??
            setNeed.error ??
            addNextPlan.error ??
            removePlan.error ??
            songBookPdf.error
          }
        />
        {skippedSongBookFiles.length > 0 && (
          <Notice tone="warning">
            {t('planDetail.songBookSkippedFiles', {
              count: skippedSongBookFiles.length,
              files: skippedSongBookFiles.map((file) => t('planDetail.songBookSkippedFile', { fileTitle: file.fileTitle, songTitle: file.songTitle })).join('; '),
            })}
          </Notice>
        )}
        {detail.status === 'draft' && (canSchedule || canEditPlan) && (
          <Notice tone="info">{t('planDetail.draftBanner')}</Notice>
        )}
        {notify.isSuccess && <DeliveryOutcomeNotice result={notify.data} canRetry={isAdmin(role)} />}
        {publish.data?.publish_notification && (
          <DeliveryOutcomeNotice result={publish.data.publish_notification} canRetry={isAdmin(role)} />
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Button icon="play" onClick={() => navigate(`/plans/${planId}/live`)}>
            {t('planDetail.live')}
          </Button>
          {canChat && (
            <Button variant="secondary" icon="chat" loading={openChat.isPending} onClick={() => openChat.mutate(planId)}>
              {t('planDetail.planChat')}
            </Button>
          )}
          {canSchedule && (
            <Button variant="secondary" icon="mail" onClick={() => setComposing(true)}>
              {t('planDetail.messagePeople')}
            </Button>
          )}
          {canEditPlan && (
            <Menu label={t('plansPage.templates')} icon="document" align="left">
              {(close) => (
                <>
                  <MenuItem icon="sparkle" onClick={() => { close(); setDialog('apply-template'); }}>
                    {t('planDetail.applyTemplate')}
                  </MenuItem>
                  <MenuItem icon="upload" onClick={() => { close(); setDialog('save-template'); }}>
                    {t('planDetail.saveAsTemplate')}
                  </MenuItem>
                </>
              )}
            </Menu>
          )}
        </div>
        {templateApplications.data && templateApplications.data.length > 0 && (
          <p className="inline-flex items-start gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Icon name="document" className="mt-px size-3.5 shrink-0" />
            <span>
              {t('planDetail.fromTemplates', {
                templates: format.list(
                  templateApplications.data.map((applied) =>
                    t(applied.template_kind === 'section' ? 'planDetail.templateEntrySection' : 'planDetail.templateEntry', {
                      name: applied.template_name,
                      revision: applied.template_revision,
                    }),
                  ),
                ),
              })}
            </span>
          </p>
        )}
        <ErrorNotice error={openChat.error ? PLAN_CHAT_RESTRICTED : null} />
      </div>

      <div className={`mt-8 grid gap-8 border-t border-app-border pt-6 ${
        songBrowserOpen ? '' : 'lg:grid-cols-[17rem_minmax(0,1fr)] xl:grid-cols-[18rem_minmax(0,1fr)]'
      }`}>
        <PlanSidebar
          plan={detail}
          canEditPlan={canEditPlan}
          canSchedule={canSchedule}
          myTeams={myTeams}
          everyTeam={everyTeam}
          showAllTeams={showAllTeams}
          onToggleAllTeams={() => setShowAllTeams((current) => !current)}
          onEditTimes={() => setDialog('edit-times')}
          onImportTemplate={() => setDialog('import-template')}
          onAddPeople={() => setDialog('schedule-people')}
          onEditNeededPositions={openNeededPositions}
        />

        <div className={`order-first min-w-0 ${songBrowserOpen ? '' : 'lg:order-last'}`}>
          {/* F14: stage layouts are for the plan's editors and leaders (RLS decides). */}
          {/* F16: attendance for team schedulers; public sharing for the plan's editors. */}
          <Tabs
            className="mb-5"
            label={detail.title}
            value={tab}
            onChange={setTab}
            items={PLAN_TABS.filter(
              (value) =>
                (value !== 'stage' || canEditPlan || can('scheduling.manage', target)) &&
                (value !== 'attendance' || canSchedule) &&
                (value !== 'share' || canEditPlan),
            ).map((value) => ({ value, label: t(`tabs.${value}`) }))}
          />

          {tab === 'order' && (
            <>
              {orderStale && (
                <Notice tone="warning" className="mb-4">
                  {t('planDetail.orderStale')}
                </Notice>
              )}
              <OrderTab
                plan={detail}
                canManage={canEditPlan}
                schedule={schedule}
                timeZone={timeZone}
                serviceTimes={serviceTimes}
                selectedTimeId={selectedTime?.id ?? null}
                onSelectTime={setTimeId}
                positionNames={positionNames}
                busy={orderBusy}
                dimmed={removeItem.isPending}
                onAddSongs={openSongBrowser}
                onAddOther={openAddOther}
                insertPoint={songBrowserOpen ? songInsertPoint : null}
                onEditItem={(item) => setEditingItemId(item.id)}
                onMoveItem={move}
                onReorderItems={reorderTo}
                onRemoveItem={confirmRemove}
                onPrint={() => setDialog('print-order')}
                onDiscussItem={(item) => setDiscussingId(item.id)}
                itemNoteCounts={itemNoteCounts}
              />
            </>
          )}

          {tab === 'teams' && (
            <div className="space-y-6">
            <OpportunityPanel planId={planId} options={signupOptions} assignments={allAssignments} times={plan.data?.times ?? []} currentPersonId={currentPersonId} />
            <TeamsTab
              teams={showAllTeams ? everyTeam : serviceTeams}
              canScheduleTeam={canScheduleTeam}
              canEditPlan={canEditPlan}
              onRelease={(assignments) => release.mutate({ planId, assignments })}
              releasing={release.isPending}
              currentUserId={user?.profile.id ?? null}
              editingNeeds={editingNeeds && (canEditPlan || canSchedule)}
              onEditingNeedsChange={setEditingNeeds}
              onNeedChange={(positionId, needed) => setNeed.mutate({ planId, positionId, needed })}
              onAddPeople={() => setDialog('schedule-people')}
              onRemoveAssignment={(assignmentId) => removeAssignment.mutate(assignmentId)}
              onRespond={(id, status) => respond.mutate({ id, status })}
              onEditTimes={setEditingTimesFor}
              overrideReasons={overrideReasons}
              showAllTeams={showAllTeams}
              onToggleAllTeams={() => setShowAllTeams((current) => !current)}
            />
            {canSchedule && <PlanDeliveryPanel planId={planId} />}
            </div>
          )}

          {tab === 'rehearse' && <RehearseTab plan={detail} />}

          {tab === 'files' && <PlanFilesTab plan={detail} />}
          {tab === 'stage' && <StageTab plan={detail} />}
          {tab === 'attendance' && <AttendanceTab plan={detail} />}
          {tab === 'share' && <ShareTab plan={detail} />}
        </div>
      </div>

      {editingItem && (
        <EditItemModal
          key={editingItem.id}
          plan={detail}
          item={editingItem}
          teams={teams.data ?? []}
          onClose={() => setEditingItemId(null)}
          timeZone={timeZone}
        />
      )}
      {songBook && (
        <SongBookExportModal planId={planId} book={songBook} onExport={exportSongBook} onClose={() => setDialog(null)} />
      )}
      {dialog === 'print-order' && (
        <PrintOrderModal
          plan={detail}
          organizationName={organizationName}
          timeZone={timeZone}
          serviceTimes={serviceTimes}
          initialTimeId={selectedTime?.id ?? null}
          positionNames={positionNames}
          onClose={() => setDialog(null)}
        />
      )}
      {songBrowserOpen && canEditPlan && (
        <SongBrowserPanel
          plan={detail}
          insertPoint={songInsertPoint}
          onInsertPointChange={setSongInsertPoint}
          onAddOther={() => openAddOther(songInsertPoint)}
          onClose={() => setSongBrowserOpen(false)}
        />
      )}
      {dialog === 'add-item' && (
        <AddItemModal
          open
          planId={planId}
          insertPoint={otherInsertPoint}
          // Added from the song browser's spot: the next song follows the new item.
          onAdded={(itemId) => {
            if (songBrowserOpen) setSongInsertPoint(advanceInsertPoint(otherInsertPoint, itemId));
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'publish' && (
        <PublishPlanModal
          open
          planId={detail.id}
          publishing={publish.isPending}
          error={publish.error}
          onClose={() => {
            setDialog(null);
            publish.reset();
          }}
          onPublish={(notifyPeople) => publish.mutate({ planId, notify: notifyPeople })}
        />
      )}
      {dialog === 'schedule-people' && (
        <SchedulePeopleModal
          open
          planId={planId}
          serviceTypeId={detail.service_type_id}
          onClose={() => setDialog(null)}
        />
      )}
      {editingTimesFor && (
        <AssignmentTimesModal
          plan={detail}
          assignment={detail.assignments.find((assignment) => assignment.id === editingTimesFor.id) ?? null}
          onClose={() => setEditingTimesFor(null)}
        />
      )}
      {dialog === 'edit-times' && (
        <EditTimesModal
          open
          plan={detail}
          onClose={() => setDialog(null)}
        />
      )}
      {composing && (
        <MessageComposerModal
          plan={detail}
          teams={(teams.data ?? []).filter((team) => canScheduleTeam(team.id))}
          onClose={() => setComposing(false)}
        />
      )}
      {discussing && (
        <ItemDiscussionModal planId={planId} item={discussing} onClose={() => setDiscussingId(null)} />
      )}
      {dialog === 'import-template' && (
        <ImportTemplateModal
          open
          plan={detail}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'apply-template' && <ApplyTemplateModal plan={detail} onClose={() => setDialog(null)} />}
      {dialog === 'copy-plan' && canEditPlan && <CopyPlanModal plan={detail} onClose={() => setDialog(null)} />}
      {dialog === 'save-template' && (
        <SaveTemplateModal
          plan={detail}
          onClose={() => setDialog(null)}
          onSaved={(templateId) => navigate(`/plans/templates?template=${templateId}`)}
        />
      )}
      {confirm.dialog}
    </div>
  );
};
