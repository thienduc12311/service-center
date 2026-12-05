import type { ArrangementMaterials, LabeledKeyInput, LabeledKey, DuplicateArrangementInput, DuplicateArrangementCommit, DuplicateArrangementPreview, SongMergeInput, SongMergeCommit, SongMergePreview } from '../schemas/arrangement-curation.js';
import type { ImportPreviewRequest, ImportSaveRequest, ImportPreview, ImportJobDetail, ImportJob, ImportCommitRequest } from '../schemas/imports.js';
import type { SongBulkPreview } from '../types/song-curation.js';
import type { SongBulkPreviewInput, SongArchiveInput, SongBulkCommitInput } from '../schemas/song.js';
import type {
  ApiCredentialSummary,
  CreatedApiCredential,
  CreatedWebhookEndpoint,
  IntegrationStatus,
  WebhookDeliveryListItem,
  WebhookEndpointSummary,
} from '../types/integrations.js';
import type { CreateApiCredentialRequest, CreateWebhookEndpointInput, SetWebhookEnabledInput } from '../schemas/integrations.js';
import type { LanguagePreferenceResponse, UpdateLanguagePreferenceInput } from '../schemas/language.js';
import type { AccountDeletionPlan, AccountDeletionResult, AuthConfig, BlockedUser, UserBlockRow } from '../types/account.js';
import type { AppleTokenInput } from '../schemas/account.js';
import type {
  AdminUserDetail,
  AdminUserDeletionResult,
  AdminUserSummary,
  MyPlatformAdminInvitation,
  PlatformAdminInvitation,
  PlatformAdminRoster,
} from '../types/platform-users.js';
import type { InvitePlatformAdminRequest } from '../schemas/platform-users.js';
import type { AppVersionPolicy } from './app-version.js';
import type { PlatformUserBlockRow } from '../types/database.js';
import type {
  AdminChurchApplication,
  AdminOrganizationDetail,
  AdminOrganizationSummary,
  AdminOverview,
  AdminSession,
  ChurchApplication,
  ChurchApplicationStatus,
  ChurchCreationPolicy,
  OrganizationPlatformControls,
  OrganizationStorageUsage,
  PlatformAccessGrant,
  PlatformAuditPage,
  PlatformSettings,
} from '../types/platform-admin.js';
import type {
  AdminActivityRequest,
  AdminCreateChurchRequest,
  EnterOrganizationRequest,
  SubmitChurchApplicationRequest,
  UpdateChurchApplicationRequest,
  UpdatePlatformSettingsInput,
} from '../schemas/platform-admin.js';
import type {
  ChurchJoinRequest,
  ChurchJoinRequestApproval,
  ChurchJoinRequestQueue,
  ChurchLookup,
  MyChurchJoinRequest,
} from '../types/church-join-requests.js';
import type {
  CreateChurchJoinRequestRequest,
  DeclineChurchJoinRequestRequest,
} from '../schemas/church-join-requests.js';
/**
 * Typed client for the Express API. Shared verbatim by the web app and the
 * React Native app — the only difference is how each supplies the access token.
 */

import type {
  FileDetail,
  FileDocument,
  FileDownload,
  FileFinalizeResult,
  FileLinkSummary,
  FileOwnerKind,
  FileSummary,
  FileUploadIntent,
  ParentFiles,
  PlanFiles,
} from '../types/files.js';
import type {
  ArchiveFileInput,
  CreateFileDocumentRequest,
  CreateFileLinkRequest,
  CreateFileUploadIntentRequest,
  FileDownloadRequest,
  LinkFileToPlanRequest,
  SaveFileDocumentVersionInput,
  SetFileLinkPinInput,
  UpdateFileLinkUrlInput,
  UpdateFileRequest,
} from '../schemas/files.js';
import type {
  ArchiveMediaInput,
  CreateMediaInput,
  CreatePlanStageLayoutInput,
  CreateStageTemplateRequest,
  ListMediaRequest,
  OfflinePackRequestInput,
  SetFilePlaybackRightsInput,
  SetPlanItemMediaInput,
  UpdateMediaInput,
  UpdatePlanStageLayoutInput,
  UpdateStageTemplateInput,
} from '../schemas/media.js';
import type { OfflinePackPlan, RehearsalManifest } from '../types/rehearsal.js';
import type {
  AttendanceBatchResult,
  AttendanceHistoryEntry,
  AttendanceSheet,
  CalendarLayerEvent,
  CalendarScopedFeedCreated,
  CalendarScopedFeedSummary,
  ParticipationReport,
  PersonCalendarSharingRow,
  PlanPublicationView,
  ReportExportDownload,
  ReportExportSummary,
  ReportKind,
  RunTimesReport,
  ScheduleReport,
  ServiceTypePublicLinks,
  SongUsageReport,
  StaffingReport,
  PublicPlanProjection,
  PublicSetListLinkRow,
} from '../types/reports.js';
import type {
  CalendarLayersRequest,
  CreateScopedFeedRequest,
  PersonCalendarSharingInput,
  PublishPlanRequest,
  RecordAttendanceRequest,
  ReportFiltersRequest,
  RequestReportExportRequest,
  SetPublicLinkInput,
} from '../schemas/reports.js';
import type {
  MediaDetail,
  MediaList,
  MediaSummary,
  PlanStageLayouts,
  PlanStageLayoutView,
  StageLayoutTemplateList,
  StageLayoutTemplateRow,
} from '../types/media.js';
import type {
  AvailabilityAudienceMember,
  AvailabilityRequestDetail,
  AvailabilityRequestSummary,
  AvailabilityReviewStatus,
  CombinedSchedule,
  CopyAvailabilityResult,
  CreateAvailabilityRequestResult,
  DelegatedResponseResult,
  DelegatedSchedule,
  DelegationSummary,
  MyAvailabilityRequest,
  PreferenceWarning,
  SchedulingPreferenceRow,
  UserScheduleSettingsRow,
} from '../types/availability.js';
import type {
  CombinedScheduleQuery,
  CopyAvailabilityRequest,
  CreateAvailabilityRequestInput,
  DelegatedRespondInput,
  GrantDelegationRequest,
  PreferenceWarningsInput,
  PreviewAvailabilityRequestInput,
  SaveSchedulingPreferenceRequest,
  ScheduleSettingsInput,
} from '../schemas/availability.js';
import type {
  ArrangementRow,
  AssignmentOwnerChangeRow,
  AssignmentRow,
  PersonEligibilityRecordRow,
  ServiceTypeFolderRow,
  BlockoutRow,
  OrganizationMemberRow,
  OrganizationRow,
  PlanItemRow,
  PlanItemSaveResult,
  PlanOrderClearResult,
  PlanRow,
  ProfileRow,
  ServiceTypeRow,
  SongRow,
  SongbookRow,
  TeamPositionRow,
  TeamRow,
} from '../types/database.js';
import type {
  AccessMember,
  AccessMoveChange,
  CapabilityExplanation,
  EffectiveAccess,
  RealtimeResourceTopics,
  RealtimeTopicKey,
  FolderTree,
  ScopeAccess,
  TeamCandidate,
  TeamEligibilityEntry,
  TeamPolicySettings,
  CalendarEvent,
  AssignmentNotificationSendResult,
  CreateAssignmentsResult,
  PlanPublishPreview,
  UpdatePlanResult,
  AssignmentResponseCommitResult,
  AssignmentResponseReview,
  AssignmentReleasePreview,
  AssignmentRespondPreview,
  AssignmentRespondResult,
  CalendarFeedTokenResponse,
  ClearReadNotificationsResult,
  CurrentUser,
  DeliveryList,
  DeliveryListItem,
  DeliveryTransportStatus,
  DeviceRegistration,
  ImportPlanContentsResult,
  InvitationPreview,
  MyScheduleEntry,
  NotificationFeed,
  NotificationFeedItem,
  Paginated,
  PersonDetail,
  PlanDetail,
  PlanPositionNeed,
  PlanSummary,
  RosterPerson,
  RosterPersonPage,
  SchedulingConflict,
  ServiceTypeSetupResult,
  SongChart,
  SongListItem,
  SongScheduleEntry,
  SongWithArrangements,
  SongbookDetail,
  TeamWithPositions,
  UnreadNotificationCount,
  AffectedAssignmentPreview,
  BlockoutSaveResult,
  BlockoutSeriesDetail,
  BlockoutSeriesSaveResult,
  BlockoutOccurrencePreview,
} from '../types/domain.js';
import type {
  AffectedAssignmentsPreviewInput,
  CreateBlockoutInput,
  CreateBlockoutSeriesInput,
  MaintainBlockoutSeriesInput,
  PreviewBlockoutSeriesInput,
  UpdateBlockoutInput,
} from '../schemas/blockout.js';
import type { CreatePlanItemRequest, UpdatePlanItemRequest, UpdatePlanRequest } from '../schemas/plan.js';
import type { AddedPlanItem, SavedPlanItem, SongLastUse } from '../types/plan-item-details.js';
import type { PlanScheduleResponse } from '../types/plan-order.js';
import type { LivePlanRuns, LiveRunHistory, LiveRunState } from '../types/live.js';
import type { CorrectLiveRunTimeInput, CreateLiveRunRequest, LiveRunActionInput } from '../schemas/live.js';
import type { RealtimeResourceTopicsInput } from '../schemas/realtime.js';
import type { CreatePersonInput, UpdatePersonInput } from '../schemas/people.js';
import type {
  IdentityReconciliation,
  InvitationAcceptResult,
  PersonDeliveryReadiness,
  GlobalSearchResults,
  PersonRosterEvent,
  PersonTagGroupRow,
  RosterBulkApplyResult,
  RosterBulkPreview,
  RosterTagCatalog,
} from '../types/roster.js';
import type {
  CreateGuestInput,
  CreatePlanPositionRequest,
  DeliveryReadinessInput,
  ResolveReconciliationInput,
  ApplyRosterBulkRequest,
  CreateTagGroupRequest,
  ListPeoplePageRequest,
  PreviewRosterBulkRequest,
  SetTagGroupInput,
} from '../schemas/roster.js';
import type {
  ChartQuery,
  CreateArrangementInput,
  CreateSongInput,
  SongScheduleQuery,
  UpdateArrangementInput,
  UpdateSongInput,
} from '../schemas/song.js';
import type { ServiceTypePayload } from '../schemas/organization.js';
import type {
  AssignmentConflictOverrideRow,
  AttendanceConflict,
  ConflictCheckResult,
  PlanTimeImpact,
} from '../types/attendance.js';
import type {
  ApprovedSwapRow,
  OpportunityClaimRow,
  OpportunityClaimDetail,
  ReplacementOfferRow,
  ReplacementRequestDetail,
  ReplacementRequestRow,
  SignupOpportunity,
  SignupOpportunityRow,
} from '../types/opportunities.js';
import type {
  ActOnApprovedSwapInput,
  ActOnReplacementOfferInput,
  CancelReplacementRequestInput,
  CancelSignupClaimInput,
  ClaimSignupOpportunityInput,
  CreateApprovedSwapInput,
  CreateReplacementRequestInput,
  CreateSignupOpportunityInput,
  DecideSignupClaimInput,
  IssueReplacementOfferInput,
  UpdateSignupOpportunityInput,
} from '../schemas/opportunities.js';
import type {
  CheckAssignmentConflictsRequest,
  PreviewPlanTimesRequest,
  SetAssignmentAttendanceRequest,
} from '../schemas/attendance.js';
import type { ServiceTypeSetupPayload } from '../schemas/service-type.js';
import type {
  DuplicatePlanRequest,
  ImportPlanContentsRequest,
  SetPlanPositionNeedsInput,
} from '../schemas/plan.js';
import type { ListDeliveriesRequest, NotifyPlanInput } from '../schemas/delivery.js';
import type {
  PlanGenerationPreview,
  PlanGenerationResult,
  PlanTemplateApplicationRow,
  PlanTemplateDetail,
  PlanTemplateSummary,
  ReschedulePreview,
  RescheduleResult,
  TemplateApplyPreviewResult,
  TemplateApplyResult,
} from '../types/plan-templates.js';
import type {
  ApplyTemplateRequest,
  CreatePlanTemplateRequest,
  DuplicatePlanTemplateRequest,
  GeneratePlansRequest,
  ListPlanTemplatesRequest,
  PlanSeriesRequest,
  PreviewTemplateApplyRequest,
  RescheduleCommitRequest,
  ReschedulePreviewRequest,
  UpdatePlanTemplateRequest,
} from '../schemas/plan-templates.js';
import type {
  ConversationDetail,
  ConversationListPage,
  ConversationMessage,
  ConversationReport,
  ConversationSummary,
  DiscussionPage,
  MentionCandidate,
  MessageAudiencePreview,
  MessageTemplateList,
  MessageTemplateRow,
  NoteCategoryRow,
  OperationalMessageDetail,
  OperationalMessageSummary,
  PlanItemComment,
  PlanItemThread,
  PlanNote,
  PlanNotesResponse,
  PostDiscussionResult,
  SendOperationalMessageResult,
} from '../types/collaboration.js';
import type {
  ConversationMessagesQuery,
  CreateNoteCategoryInput,
  DiscussionPageQuery,
  ListConversationsRequest,
  ListOperationalMessagesQuery,
  OpenConversationInput,
  PostConversationMessageInput,
  PostItemCommentInput,
  PreviewOperationalMessageInput,
  ReportConversationMessageInput,
  ResolveConversationReportInput,
  RetryOperationalMessageInput,
  SaveMessageTemplateInput,
  SavePlanNoteInput,
  SendOperationalMessageInput,
  UpdateNoteCategoryInput,
} from '../schemas/collaboration.js';
import { CONVERSATIONS_PAGE_SIZE } from '../schemas/collaboration.js';
import type {
  CreateReleaseBatchRequest,
  ListPreparedRequestsQuery,
  ListReleaseBatchesQuery,
  ReleaseBatchPreviewInput,
  ReminderPolicyScopeQuery,
  UpdateReminderPreferencesInput,
  UpsertReminderPolicyRequest,
} from '../schemas/reminders.js';
import type {
  PlanDeliveryHistory,
  PreparedRequestListItem,
  ReleaseBatchPreview,
  ReleaseBatchResult,
  ReleaseBatchSummary,
  ReminderPolicyRow,
  ReminderPolicyScopeView,
  ReminderPreferences,
} from '../types/reminders.js';
import type {
  ArchiveServiceTypeInput,
  CopyServiceTypeRequest,
  CreateFolderRequest,
  EligibilityRecordInput,
  ExplainCapabilityQuery,
  MoveFolderRequest,
  MoveServiceTypeRequest,
  ReleaseAssignmentsPreviewInput,
  ReleaseAssignmentsRequest,
  ReplaceScopeGrantsInput,
  RosterVisibilityInput,
  SetResponseOwnerInput,
  UpdateFolderInput,
  UpdateMemberAccessInput,
} from '../schemas/access.js';
import type {
  PreviewAssignmentResponsesInput,
  RespondToAssignmentNotificationRequest,
  RespondToAssignmentRequest,
  RespondToAssignmentSnapshotsRequest,
} from '../schemas/assignment.js';
import type {
  ListNotificationsQuery,
  MarkNotificationsReadInput,
  RegisterDeviceInput,
  RevokeDeviceRegistrationInput,
} from '../schemas/notification.js';
import type {
  CreatePositionPayload,
  CreateTeamPayload,
  UpdatePositionPayload,
  UpdateTeamPayload,
} from '../schemas/team.js';
import type {
  StaffingMatrixCommitResult,
  StaffingMatrixPage,
  StaffingMatrixPreview,
  StaffingMatrixSavedView,
} from '../types/staffing-matrix.js';
import type {
  CommitStaffingMatrixInput,
  PreviewStaffingMatrixInput,
  SaveStaffingMatrixViewInput,
  StaffingMatrixQueryInput,
} from '../schemas/staffing-matrix.js';
import type {
  RotationPreviewEntry,
  StaffingProposal,
  StaffingProposalCommitResult,
  TeamRotation,
} from '../types/staffing-proposals.js';
import type {
  CommitStaffingProposalInput,
  CreateStaffingProposalInput,
  CreateTeamRotationInput,
  RecomputeStaffingProposalInput,
  RotationPreviewQuery,
  UpdateTeamRotationInput,
} from '../schemas/staffing-proposals.js';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** True when the caller should be bounced to the sign-in screen. */
  get isAuthError(): boolean {
    return this.status === 401;
  }
}

/**
 * For deletes whose goal is "this is gone": the server answers 404 when there
 * was nothing to delete, which a retry, a second tab or a sign-out cleanup
 * must not show as a failure.
 */
const settleIfGone = async (call: Promise<void>): Promise<void> => {
  try {
    await call;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return;
    throw error;
  }
};

export interface ApiRequestContext {
  accessToken: string | null;
  organizationId?: string | null;
  /** Opaque caller metadata returned to onUnauthorized for stale-request checks. */
  metadata?: Readonly<Record<string, unknown>>;
}

interface ApiClientOptionsBase {
  baseUrl: string;
  /** Active organization, sent as X-Organization-Id. */
  getOrganizationId?: () => string | null;
  fetchImpl?: typeof fetch;
  onUnauthorized?: (context: ApiRequestContext) => void;
}

export type ApiClientOptions = ApiClientOptionsBase &
  (
    | {
        /** Called before every request; return null when signed out. */
        getAccessToken: () => Promise<string | null> | string | null;
        getRequestContext?: never;
      }
    | {
        /**
         * Atomically captures authentication and organization for one request.
         * Prefer this when either value can change while an async token read is in progress.
         */
        getRequestContext: () => Promise<ApiRequestContext> | ApiRequestContext;
        getAccessToken?: never;
      }
  );

type Query = Record<string, string | number | boolean | null | undefined>;

const buildQuery = (query?: Query): string => {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    params.set(key, String(value));
  }
  const str = params.toString();
  return str ? `?${str}` : '';
};

/** Report filters travel as a query string: lists comma-joined. */
export const reportFiltersQuery = (filters: ReportFiltersRequest): Query => ({
  from: filters.from,
  to: filters.to,
  service_type_ids: filters.service_type_ids?.length ? filters.service_type_ids.join(',') : undefined,
  team_ids: filters.team_ids?.length ? filters.team_ids.join(',') : undefined,
  plan_statuses: filters.plan_statuses?.length ? filters.plan_statuses.join(',') : undefined,
  assignment_statuses: filters.assignment_statuses?.length ? filters.assignment_statuses.join(',') : undefined,
  include_archived_people: filters.include_archived_people,
  include_rehearsals: filters.include_rehearsals,
});

/** Report path segment for each kind. */
const REPORT_PATHS: Record<ReportKind, string> = {
  staffing: 'staffing',
  participation: 'participation',
  song_usage: 'song-usage',
  run_times: 'run-times',
  schedule: 'schedule',
};

/** Pins one call to a church instead of the client's current one. */
export interface RequestScope {
  organizationId: string;
}

export class ServiceCenterApi {
  private readonly baseUrl: string;

  constructor(private readonly options: ApiClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/$/, '');
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
    query?: Query,
    scope?: RequestScope,
  ): Promise<T> {
    const fetchImpl = this.options.fetchImpl ?? globalThis.fetch;
    const context = this.options.getRequestContext
      ? await this.options.getRequestContext()
      : {
          accessToken: (await this.options.getAccessToken?.()) ?? null,
          organizationId: this.options.getOrganizationId?.() ?? null,
        };
    const token = context.accessToken;
    // An explicitly scoped call never follows a church switch made while it was being prepared.
    const orgId = scope?.organizationId ?? context.organizationId;

    const headers: Record<string, string> = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    if (orgId) headers['X-Organization-Id'] = orgId;

    const response = await fetchImpl(
      `${this.baseUrl}${path}${buildQuery(query)}`,
      { method, headers, body: body === undefined ? undefined : JSON.stringify(body) },
    );

    if (response.status === 204) return undefined as T;

    const text = await response.text();
    const payload = text ? safeJson(text) : null;

    if (!response.ok) {
      if (response.status === 401) this.options.onUnauthorized?.(context);
      const err = (payload ?? {}) as { error?: string; code?: string; details?: unknown };
      throw new ApiError(
        response.status,
        err.error ?? `Request failed with status ${response.status}`,
        err.code,
        err.details,
      );
    }
    return payload as T;
  }

  /** Same authentication as `request`, for text bodies (CSV). */
  private async requestText(path: string, query?: Query): Promise<string> {
    const fetchImpl = this.options.fetchImpl ?? globalThis.fetch;
    const context = this.options.getRequestContext
      ? await this.options.getRequestContext()
      : {
          accessToken: (await this.options.getAccessToken?.()) ?? null,
          organizationId: this.options.getOrganizationId?.() ?? null,
        };
    const headers: Record<string, string> = { Accept: 'text/csv' };
    if (context.accessToken) headers.Authorization = `Bearer ${context.accessToken}`;
    if (context.organizationId) headers['X-Organization-Id'] = context.organizationId;
    const response = await fetchImpl(`${this.baseUrl}${path}${buildQuery(query)}`, {
      method: 'GET',
      headers,
    });
    const text = await response.text();
    if (!response.ok) {
      if (response.status === 401) this.options.onUnauthorized?.(context);
      const err = (safeJson(text) ?? {}) as { error?: string; code?: string; details?: unknown };
      throw new ApiError(response.status, err.error ?? `Request failed with status ${response.status}`, err.code, err.details);
    }
    return text;
  }

  // ------------------------------------------------------------- account --
  /** Public: which social sign-in buttons to show. */
  authConfig = () => this.request<AuthConfig>('GET', '/api/v1/auth-config');
  me = () => this.request<CurrentUser>('GET', '/api/v1/me');
  updateMe = (body: Partial<Pick<ProfileRow, 'full_name' | 'phone' | 'avatar_url'>>) =>
    this.request<ProfileRow>('PATCH', '/api/v1/me', body);
  /** The caller's saved language in the active church (X-Organization-Id); null = Automatic. */
  getLanguagePreference = (scope?: RequestScope) =>
    this.request<LanguagePreferenceResponse>('GET', '/api/v1/me/language-preference', undefined, undefined, scope);
  /** Saves only the caller's own language in the given (or active) church. */
  updateLanguagePreference = (body: UpdateLanguagePreferenceInput, scope?: RequestScope) =>
    this.request<LanguagePreferenceResponse>('PATCH', '/api/v1/me/language-preference', body, undefined, scope);
  /** What deleting the account would do; `can_delete` is false while an organization would be left without an owner. */
  accountDeletionPlan = () => this.request<AccountDeletionPlan>('GET', '/api/v1/me/account-deletion');
  /** Permanently deletes the caller's account (and any organization they are the only member of). Sign out afterwards. */
  deleteAccount = () => this.request<AccountDeletionResult>('DELETE', '/api/v1/me', { confirm: true });
  /** After a Sign in with Apple, so deleting the account can revoke Apple's access. Best effort. */
  saveAppleToken = (input: AppleTokenInput) => this.request<{ stored: boolean }>('POST', '/api/v1/me/apple-token', input);
  /** People the caller blocked, newest first. */
  blockedUsers = () => this.request<BlockedUser[]>('GET', '/api/v1/me/blocks');
  /** Hides this person's messages and comments from the caller and stops their notifications. Idempotent. */
  blockUser = (userId: string) => this.request<UserBlockRow>('PUT', `/api/v1/me/blocks/${encodeURIComponent(userId)}`);
  unblockUser = (userId: string) =>
    settleIfGone(this.request<void>('DELETE', `/api/v1/me/blocks/${encodeURIComponent(userId)}`));

  // ------------------------------------------------------ organizations --
  listOrganizations = () =>
    this.request<Array<{ organization: OrganizationRow; role: OrganizationMemberRow['role'] }>>(
      'GET',
      '/api/v1/organizations',
    );
  createOrganization = (body: { name: string; slug: string; timezone?: string; logo_url?: string | null }) =>
    this.request<OrganizationRow>('POST', '/api/v1/organizations', body);
  updateOrganization = (id: string, body: Partial<OrganizationRow>) =>
    this.request<OrganizationRow>('PATCH', `/api/v1/organizations/${id}`, body);
  /** Whether the app offers "Create a church" or "Apply for a church". */
  churchCreationPolicy = () => this.request<ChurchCreationPolicy>('GET', '/api/v1/organizations/creation-policy');
  /** The active church's media usage against its quota. */
  organizationStorage = () => this.request<OrganizationStorageUsage>('GET', '/api/v1/organization-storage');

  // ------------------------------------------------- church applications --
  /** The caller's applications, newest first. */
  myChurchApplications = () => this.request<ChurchApplication[]>('GET', '/api/v1/church-applications');
  submitChurchApplication = (body: SubmitChurchApplicationRequest) =>
    this.request<ChurchApplication>('POST', '/api/v1/church-applications', body);
  /** Only while pending. */
  updateChurchApplication = (id: string, body: UpdateChurchApplicationRequest) =>
    this.request<ChurchApplication>('PATCH', `/api/v1/church-applications/${encodeURIComponent(id)}`, body);
  withdrawChurchApplication = (id: string) =>
    this.request<ChurchApplication>('POST', `/api/v1/church-applications/${encodeURIComponent(id)}/withdraw`);

  // ------------------------------------------------ church join requests --
  /** An active church by its URL slug (404 `church_not_found` otherwise). */
  findChurchBySlug = (slug: string) =>
    this.request<ChurchLookup>('GET', '/api/v1/church-join-requests/lookup', undefined, { slug });
  /** The caller's join requests, newest first. */
  myChurchJoinRequests = () => this.request<MyChurchJoinRequest[]>('GET', '/api/v1/church-join-requests');
  requestToJoinChurch = (body: CreateChurchJoinRequestRequest) =>
    this.request<MyChurchJoinRequest>('POST', '/api/v1/church-join-requests', body);
  /** Only while pending. */
  withdrawChurchJoinRequest = (id: string) =>
    this.request<MyChurchJoinRequest>('POST', `/api/v1/church-join-requests/${encodeURIComponent(id)}/withdraw`);
  /** Owners: the active church's pending and recently decided requests. */
  churchJoinRequests = () => this.request<ChurchJoinRequestQueue>('GET', '/api/v1/people/join-requests');
  /** Owners: invites the requester (the normal invitation). Safe to retry. */
  approveChurchJoinRequest = (id: string) =>
    this.request<ChurchJoinRequestApproval>('POST', `/api/v1/people/join-requests/${encodeURIComponent(id)}/approve`);
  declineChurchJoinRequest = (id: string, body: DeclineChurchJoinRequestRequest = {}) =>
    this.request<ChurchJoinRequest>('POST', `/api/v1/people/join-requests/${encodeURIComponent(id)}/decline`, body);

  // ---------------------------------------------------- platform admin ----
  // Super admins only; every route except adminSession needs two-factor login.
  adminSession = () => this.request<AdminSession>('GET', '/api/v1/admin/session');
  adminOverview = () => this.request<AdminOverview>('GET', '/api/v1/admin/overview');
  adminOrganizations = () => this.request<AdminOrganizationSummary[]>('GET', '/api/v1/admin/organizations');
  adminOrganization = (id: string) =>
    this.request<AdminOrganizationDetail>('GET', `/api/v1/admin/organizations/${encodeURIComponent(id)}`);
  adminCreateChurch = (body: AdminCreateChurchRequest) =>
    this.request<AdminOrganizationSummary>('POST', '/api/v1/admin/organizations', body);
  /** Null returns the church to the platform default. */
  adminSetOrganizationQuota = (id: string, storageQuotaBytes: number | null) =>
    this.request<OrganizationPlatformControls>('PUT', `/api/v1/admin/organizations/${encodeURIComponent(id)}/quota`, {
      storage_quota_bytes: storageQuotaBytes,
    });
  adminDisableOrganization = (id: string, reason: string) =>
    this.request<OrganizationPlatformControls>('POST', `/api/v1/admin/organizations/${encodeURIComponent(id)}/disable`, { reason });
  adminEnableOrganization = (id: string) =>
    this.request<OrganizationPlatformControls>('POST', `/api/v1/admin/organizations/${encodeURIComponent(id)}/enable`);
  /** Enter the church as a temporary owner (8 hours unless asked otherwise). */
  adminEnterOrganization = (id: string, body: EnterOrganizationRequest = {}) =>
    this.request<PlatformAccessGrant>('POST', `/api/v1/admin/organizations/${encodeURIComponent(id)}/access`, body);
  adminExitOrganization = (id: string) =>
    settleIfGone(this.request<void>('DELETE', `/api/v1/admin/organizations/${encodeURIComponent(id)}/access`));
  adminChurchApplications = (status?: ChurchApplicationStatus) =>
    this.request<AdminChurchApplication[]>('GET', '/api/v1/admin/church-applications', undefined, { status });
  adminChurchApplication = (id: string) =>
    this.request<AdminChurchApplication>('GET', `/api/v1/admin/church-applications/${encodeURIComponent(id)}`);
  adminUpdateChurchApplication = (id: string, body: UpdateChurchApplicationRequest) =>
    this.request<AdminChurchApplication>('PATCH', `/api/v1/admin/church-applications/${encodeURIComponent(id)}`, body);
  /** Creates the church; the applicant becomes its owner. */
  adminApproveChurchApplication = (id: string, slug: string) =>
    this.request<AdminChurchApplication>('POST', `/api/v1/admin/church-applications/${encodeURIComponent(id)}/approve`, { slug });
  adminRejectChurchApplication = (id: string, reason: string) =>
    this.request<AdminChurchApplication>('POST', `/api/v1/admin/church-applications/${encodeURIComponent(id)}/reject`, { reason });
  adminSettings = () => this.request<PlatformSettings>('GET', '/api/v1/admin/settings');
  adminUpdateSettings = (body: UpdatePlatformSettingsInput) =>
    this.request<PlatformSettings>('PATCH', '/api/v1/admin/settings', body);
  adminActivity = (query: AdminActivityRequest = {}) =>
    this.request<PlatformAuditPage>('GET', '/api/v1/admin/activity', undefined, query as Query);
  adminUsers = () => this.request<AdminUserSummary[]>('GET', '/api/v1/admin/users');
  adminUser = (id: string) => this.request<AdminUserDetail>('GET', `/api/v1/admin/users/${encodeURIComponent(id)}`);
  /** Bans the login and ends every session; church memberships stay. */
  adminBlockUser = (id: string, reason: string) =>
    this.request<PlatformUserBlockRow>('POST', `/api/v1/admin/users/${encodeURIComponent(id)}/block`, { reason });
  adminUnblockUser = (id: string) =>
    this.request<void>('POST', `/api/v1/admin/users/${encodeURIComponent(id)}/unblock`);
  /** 409 `account_deletion_blocked` (details: the churches) while a church would be left without an owner. */
  adminDeleteUser = (id: string, confirmEmail: string) =>
    this.request<AdminUserDeletionResult>('DELETE', `/api/v1/admin/users/${encodeURIComponent(id)}`, {
      confirm_email: confirmEmail,
    });
  adminPlatformAdmins = () => this.request<PlatformAdminRoster>('GET', '/api/v1/admin/admins');
  adminInvitePlatformAdmin = (body: InvitePlatformAdminRequest) =>
    this.request<PlatformAdminInvitation>('POST', '/api/v1/admin/admins/invitations', body);
  adminRevokePlatformAdminInvitation = (id: string) =>
    this.request<void>('DELETE', `/api/v1/admin/admins/invitations/${encodeURIComponent(id)}`);
  adminRevokePlatformAdmin = (userId: string) =>
    this.request<void>('DELETE', `/api/v1/admin/admins/${encodeURIComponent(userId)}`);
  /** Works without being a super admin: the signed-in person's own open invitation, or null. */
  myPlatformAdminInvitation = () => this.request<MyPlatformAdminInvitation | null>('GET', '/api/v1/admin/invitation');
  acceptPlatformAdminInvitation = (id: string) =>
    this.request<void>('POST', `/api/v1/admin/invitation/${encodeURIComponent(id)}/accept`);

  /** Archived people are left out unless asked for. */
  listPeople = (query?: { include_archived?: boolean }) =>
    this.request<RosterPerson[]>('GET', '/api/v1/people', undefined, query as Query);
  /**
   * One keyset page of the People list, with `total`. Accent-insensitive
   * multi-word `q` and `team_id` make it the source for people pickers too.
   */
  listPeoplePage = (query?: ListPeoplePageRequest) =>
    this.request<RosterPersonPage>('GET', '/api/v1/people/page', undefined, query as Query);
  getPerson = (personId: string) => this.request<PersonDetail>('GET', `/api/v1/people/${personId}`);
  createPerson = (body: CreatePersonInput) => this.request<PersonDetail>('POST', '/api/v1/people', body);
  updatePerson = (personId: string, body: UpdatePersonInput) =>
    this.request<PersonDetail>('PATCH', `/api/v1/people/${personId}`, body);
  deletePerson = (personId: string) => this.request<void>('DELETE', `/api/v1/people/${personId}`);
  /** Gives an existing has-login member a full roster record. */
  convertMember = (userId: string) =>
    this.request<PersonDetail>('POST', `/api/v1/people/from-member/${userId}`);
  invitePerson = (personId: string, body: { email?: string; role?: string }) =>
    this.request<
      | { linked: true; invited: false }
      | { linked: false; invited: true; invite_url: string }
    >('POST', `/api/v1/people/${personId}/invitations`, body);

  // ------------------------------------------------------ roster (F02) --
  archivePerson = (personId: string) =>
    this.request<PersonDetail>('POST', `/api/v1/people/${personId}/archive`, {});
  restorePerson = (personId: string) =>
    this.request<PersonDetail>('POST', `/api/v1/people/${personId}/restore`, {});
  rosterAudit = (query?: { person_id?: string; limit?: number }) =>
    this.request<PersonRosterEvent[]>('GET', '/api/v1/people/audit', undefined, query as Query);
  rosterTagCatalog = () => this.request<RosterTagCatalog>('GET', '/api/v1/people/tag-catalog');
  createTagGroup = (body: CreateTagGroupRequest) =>
    this.request<PersonTagGroupRow>('POST', '/api/v1/people/tag-groups', body);
  updateTagGroup = (groupId: string, body: Partial<CreateTagGroupRequest>) =>
    this.request<PersonTagGroupRow>('PATCH', `/api/v1/people/tag-groups/${groupId}`, body);
  deleteTagGroup = (groupId: string) => this.request<void>('DELETE', `/api/v1/people/tag-groups/${groupId}`);
  setTagGroup = (body: SetTagGroupInput) =>
    this.request<RosterTagCatalog>('PUT', '/api/v1/people/tag-catalog', body);
  previewRosterBulk = (body: PreviewRosterBulkRequest) =>
    this.request<RosterBulkPreview>('POST', '/api/v1/people/bulk/preview', body);
  applyRosterBulk = (body: ApplyRosterBulkRequest) =>
    this.request<RosterBulkApplyResult>('POST', '/api/v1/people/bulk/apply', body);
  /** A minimal no-login Person, created while staffing (schedulers or people managers). */
  createGuest = (body: CreateGuestInput) => this.request<RosterPerson>('POST', '/api/v1/people/guests', body);
  /** Whether requests can reach these People (login / email / active), never the address. */
  deliveryReadiness = (body: DeliveryReadinessInput) =>
    this.request<PersonDeliveryReadiness[]>('POST', '/api/v1/people/readiness', body);
  /** Possible duplicate identities awaiting an administrator's decision. */
  identityReconciliations = () =>
    this.request<IdentityReconciliation[]>('GET', '/api/v1/people/reconciliations');
  resolveIdentityReconciliation = (id: string, body: ResolveReconciliationInput) =>
    this.request<IdentityReconciliation>('POST', `/api/v1/people/reconciliations/${id}/resolve`, body);
  createPlanPosition = (planId: string, body: CreatePlanPositionRequest) =>
    this.request<TeamPositionRow>('POST', `/api/v1/plans/${planId}/positions`, body);
  deletePlanPosition = (planId: string, positionId: string) =>
    this.request<void>('DELETE', `/api/v1/plans/${planId}/positions/${positionId}`);
  /** Permission-filtered search across people, teams, positions, plans, songs and media. */
  search = (query: { q: string; limit?: number }) =>
    this.request<GlobalSearchResults>('GET', '/api/v1/search', undefined, query as Query);

  updateMember = (userId: string, body: { role?: string; status?: string }) =>
    this.request<OrganizationMemberRow>('PATCH', `/api/v1/people/members/${userId}`, body);
  /** Already removed (a double submit) counts as done. */
  removeMember = (userId: string) =>
    settleIfGone(this.request<void>('DELETE', `/api/v1/people/members/${encodeURIComponent(userId)}`));

  // -------------------------------------------------- mobile app version
  /** Public: the oldest mobile version each platform still supports. */
  appVersionPolicy = () => this.request<AppVersionPolicy>('GET', '/api/v1/app-version');

  // -------------------------------------------------- invitation acceptance
  previewInvitation = (token: string) =>
    this.request<InvitationPreview>('GET', `/api/v1/invitations/${token}`);
  acceptInvitation = (token: string, body: { password?: string }) =>
    this.request<InvitationAcceptResult>(
      'POST',
      `/api/v1/invitations/${token}/accept`,
      body,
    );

  // ------------------------------------------------------ service types --
  /** Archived service types are left out unless asked for. */
  listServiceTypes = (query?: { include_archived?: boolean }) =>
    this.request<ServiceTypeRow[]>('GET', '/api/v1/service-types', undefined, query);
  createServiceType = (body: ServiceTypePayload) =>
    this.request<ServiceTypeRow>('POST', '/api/v1/service-types', body);
  updateServiceType = (id: string, body: Partial<ServiceTypePayload>) =>
    this.request<ServiceTypeRow>('PATCH', `/api/v1/service-types/${id}`, body);
  deleteServiceType = (id: string) => this.request<void>('DELETE', `/api/v1/service-types/${id}`);
  /** The three-step setup wizard: service type + first plan + its teams, in one call. */
  setUpServiceType = (body: ServiceTypeSetupPayload) =>
    this.request<ServiceTypeSetupResult>('POST', '/api/v1/service-types/setup', body);

  // -------------------------------------------------------------- teams --
  listTeams = () => this.request<TeamWithPositions[]>('GET', '/api/v1/teams');
  getTeam = (id: string) => this.request<TeamWithPositions>('GET', `/api/v1/teams/${id}`);
  createTeam = (body: CreateTeamPayload) =>
    this.request<TeamWithPositions>('POST', '/api/v1/teams', body);
  updateTeam = (id: string, body: UpdateTeamPayload) =>
    this.request<TeamRow>('PATCH', `/api/v1/teams/${id}`, body);
  deleteTeam = (id: string) => this.request<void>('DELETE', `/api/v1/teams/${id}`);
  addPosition = (teamId: string, body: CreatePositionPayload) =>
    this.request<TeamPositionRow>('POST', `/api/v1/teams/${teamId}/positions`, body);
  updatePosition = (teamId: string, positionId: string, body: UpdatePositionPayload) =>
    this.request<TeamPositionRow>('PATCH', `/api/v1/teams/${teamId}/positions/${positionId}`, body);
  deletePosition = (teamId: string, positionId: string) =>
    this.request<void>('DELETE', `/api/v1/teams/${teamId}/positions/${positionId}`);
  addTeamMember = (teamId: string, body: { person_id?: string; user_id?: string; position_id?: string | null }) =>
    this.request<void>('POST', `/api/v1/teams/${teamId}/members`, body);
  removeTeamMember = (teamId: string, membershipId: string) =>
    this.request<void>('DELETE', `/api/v1/teams/${teamId}/members/${membershipId}`);

  previewImport = (body: ImportPreviewRequest) => this.request<ImportPreview>('POST', '/api/v1/imports/preview', body);
  saveImport = (body: ImportSaveRequest) => this.request<ImportJobDetail>('POST', '/api/v1/imports', body);
  listImports = () => this.request<ImportJob[]>('GET', '/api/v1/imports');
  getImport = (id: string) => this.request<ImportJobDetail>('GET', `/api/v1/imports/${id}`);
  commitImport = (id: string, body: ImportCommitRequest) => this.request<ImportJobDetail>('POST', `/api/v1/imports/${id}/commit`, body);

  // -------------------------------------------------------------- songs --
  previewSongBulk = (body: SongBulkPreviewInput) =>
    this.request<SongBulkPreview>('POST', '/api/v1/songs/bulk/preview', body);
  commitSongBulk = (body: SongBulkCommitInput) =>
    this.request<SongBulkPreview>('POST', '/api/v1/songs/bulk', body);
  getArrangementMaterials = (id: string) => this.request<ArrangementMaterials>('GET', `/api/v1/arrangements/${id}/materials`);
  saveArrangementKey = (id: string, body: LabeledKeyInput) => this.request<LabeledKey>('POST', `/api/v1/arrangements/${id}/keys`, body);
  previewArrangementDuplicate = (id: string, body: DuplicateArrangementInput) => this.request<DuplicateArrangementPreview>('POST', `/api/v1/arrangements/${id}/duplicate/preview`, body);
  duplicateArrangement = (id: string, body: DuplicateArrangementCommit) => this.request<{ arrangement_id: string; operation_id: string }>('POST', `/api/v1/arrangements/${id}/duplicate`, body);
  getSongDuplicates = (id: string) => this.request<{ id: string; title: string; reason: 'title' | 'ccli' }[]>('GET', `/api/v1/songs/${id}/duplicates`);
  previewSongMerge = (body: SongMergeInput) => this.request<SongMergePreview>('POST', '/api/v1/songs/merge/preview', body);
  mergeSongs = (body: SongMergeCommit) => this.request<{ winner_id: string; loser_id: string; operation_id: string }>('POST', '/api/v1/songs/merge', body);
  archiveSong = (id: string, body: SongArchiveInput) =>
    this.request<SongRow>('POST', `/api/v1/songs/${id}/archive`, body);
  archiveArrangement = (id: string, body: SongArchiveInput) =>
    this.request<ArrangementRow>('POST', `/api/v1/arrangements/${id}/archive`, body);
  listSongs = (query?: Query) =>
    this.request<Paginated<SongListItem>>('GET', '/api/v1/songs', undefined, query);
  getSong = (id: string) => this.request<SongWithArrangements>('GET', `/api/v1/songs/${id}`);
  /** Creates the song and its first arrangement in one call. */
  createSong = (body: CreateSongInput) =>
    this.request<SongWithArrangements>('POST', '/api/v1/songs', body);
  updateSong = (id: string, body: UpdateSongInput) =>
    this.request<SongRow>('PATCH', `/api/v1/songs/${id}`, body);
  deleteSong = (id: string) => this.request<void>('DELETE', `/api/v1/songs/${id}`);
  /** The most recent services the song was scheduled in, newest first. */
  getSongSchedule = (id: string, query?: Partial<SongScheduleQuery>) =>
    this.request<SongScheduleEntry[]>('GET', `/api/v1/songs/${id}/schedule`, undefined, {
      limit: query?.limit,
      arrangement_id: query?.arrangement_id,
    });
  createArrangement = (songId: string, body: CreateArrangementInput) =>
    this.request<ArrangementRow>('POST', `/api/v1/songs/${songId}/arrangements`, body);
  updateArrangement = (id: string, body: UpdateArrangementInput) =>
    this.request<ArrangementRow>('PATCH', `/api/v1/arrangements/${id}`, body);
  deleteArrangement = (id: string) => this.request<void>('DELETE', `/api/v1/arrangements/${id}`);
  /**
   * Transposes and/or converts the chart server-side, so web and native render
   * identical output for the same request.
   */
  getChart = (arrangementId: string, query?: Partial<ChartQuery>) =>
    this.request<SongChart>(
      'GET',
      `/api/v1/arrangements/${arrangementId}/chart`,
      undefined,
      query as Query,
    );

  // -------------------------------------------------------------- plans --
  /** Ordered by (service_date, id) in the requested direction; see `planBrowserQuery`. */
  listPlans = (query?: Query) =>
    this.request<Paginated<PlanSummary>>('GET', '/api/v1/plans', undefined, query);
  getPlan = (id: string) => this.request<PlanDetail>('GET', `/api/v1/plans/${id}`);
  createPlan = (body: Record<string, unknown>) =>
    this.request<PlanDetail>('POST', '/api/v1/plans', body);
  /** With `status: 'published'` it also asks everyone released and never notified (ADR-0006). */
  updatePlan = (id: string, body: UpdatePlanRequest) =>
    this.request<UpdatePlanResult>('PATCH', `/api/v1/plans/${id}`, body);
  /** Who publishing this plan would email, and who has no address (ADR-0006). */
  planPublishPreview = (id: string) =>
    this.request<PlanPublishPreview>('GET', `/api/v1/plans/${id}/publish-preview`);
  deletePlan = (id: string) => this.request<void>('DELETE', `/api/v1/plans/${id}`);
  duplicatePlan = (id: string, body: DuplicatePlanRequest) =>
    this.request<PlanDetail>('POST', `/api/v1/plans/${id}/duplicate`, body);
  /** Copies another plan's order/needs/team into this one in one transaction. */
  importPlanContents = (planId: string, body: ImportPlanContentsRequest) =>
    this.request<ImportPlanContentsResult>('POST', `/api/v1/plans/${planId}/import`, body);

  // F10 saved templates, sections and bounded generation.
  planTemplates = (query: ListPlanTemplatesRequest = {}) =>
    this.request<PlanTemplateSummary[]>('GET', '/api/v1/plan-templates', undefined, query as Query);
  planTemplate = (templateId: string, revision?: number) =>
    this.request<PlanTemplateDetail>('GET', `/api/v1/plan-templates/${templateId}`, undefined, { revision });
  createPlanTemplate = (body: CreatePlanTemplateRequest) =>
    this.request<PlanTemplateDetail>('POST', '/api/v1/plan-templates', body);
  updatePlanTemplate = (templateId: string, body: UpdatePlanTemplateRequest) =>
    this.request<PlanTemplateDetail>('PATCH', `/api/v1/plan-templates/${templateId}`, body);
  archivePlanTemplate = (templateId: string, archived: boolean) =>
    this.request<PlanTemplateDetail>('POST', `/api/v1/plan-templates/${templateId}/archive`, { archived });
  /** A new template from this one's current revision (409 `template_copy_unavailable` asks before leaving staffing out). */
  duplicatePlanTemplate = (templateId: string, body: DuplicatePlanTemplateRequest) =>
    this.request<PlanTemplateDetail>('POST', `/api/v1/plan-templates/${templateId}/duplicate`, body);
  planTemplateApplications = (planId: string) =>
    this.request<PlanTemplateApplicationRow[]>('GET', `/api/v1/plans/${planId}/template-applications`);
  previewApplyTemplate = (planId: string, body: PreviewTemplateApplyRequest) =>
    this.request<TemplateApplyPreviewResult>('POST', `/api/v1/plans/${planId}/apply-template/preview`, body);
  applyTemplate = (planId: string, body: ApplyTemplateRequest) =>
    this.request<TemplateApplyResult>('POST', `/api/v1/plans/${planId}/apply-template`, body);
  previewPlanGeneration = (body: PlanSeriesRequest) =>
    this.request<PlanGenerationPreview>('POST', '/api/v1/plans/generate/preview', body);
  generatePlans = (body: GeneratePlansRequest) =>
    this.request<PlanGenerationResult>('POST', '/api/v1/plans/generate', body);
  previewReschedule = (body: ReschedulePreviewRequest) =>
    this.request<ReschedulePreview>('POST', '/api/v1/plans/reschedule/preview', body);
  reschedulePlans = (body: RescheduleCommitRequest) =>
    this.request<RescheduleResult>('POST', '/api/v1/plans/reschedule', body);

  /**
   * Appends an item to the order (not revision-checked: it never overwrites
   * another item). With `idempotency_key`, a retry returns the item the first
   * attempt made. The response adds the plan's new revision.
   */
  addPlanItem = (planId: string, body: CreatePlanItemRequest) =>
    this.request<AddedPlanItem>('POST', `/api/v1/plans/${planId}/items`, body);
  /**
   * The song's most recent earlier use in this plan's service type and how
   * many of its item notes the caller can read; null when it was not used.
   */
  songLastUse = (planId: string, songId: string) =>
    this.request<SongLastUse | null>('GET', `/api/v1/plans/${planId}/songs/${songId}/last-use`);
  /**
   * F11: edits an item in place. Pass `expected_revision` (the plan's
   * `content_revision`) so a competing edit is a 409 rather than overwritten.
   * The response is the saved row plus the plan's new revision.
   */
  updatePlanItem = (planId: string, itemId: string, body: UpdatePlanItemRequest) =>
    this.request<SavedPlanItem>('PATCH', `/api/v1/plans/${planId}/items/${itemId}`, body);
  deletePlanItem = (planId: string, itemId: string, expectedRevision?: number) =>
    this.request<void>(
      'DELETE',
      `/api/v1/plans/${planId}/items/${itemId}${expectedRevision === undefined ? '' : `?expected_revision=${expectedRevision}`}`,
    );
  /**
   * Removes every item in the order in one step (with their notes, comments
   * and file links). With a revision, a stale order is a 409; while the plan
   * runs live it is a 409 `live_run_active`.
   */
  clearPlanItems = (planId: string, expectedRevision?: number) =>
    this.request<PlanOrderClearResult>(
      'DELETE',
      `/api/v1/plans/${planId}/items${expectedRevision === undefined ? '' : `?expected_revision=${expectedRevision}`}`,
    );
  /** Replaces the staffing need for every position sent; others are left alone. */
  setPlanPositionNeeds = (planId: string, body: SetPlanPositionNeedsInput) =>
    this.request<PlanPositionNeed[]>('PUT', `/api/v1/plans/${planId}/position-needs`, body);
  /** The full order in one transaction; with a revision, a stale order is a 409. */
  reorderPlanItems = (planId: string, itemIds: string[], expectedRevision?: number) =>
    this.request<PlanItemRow[]>('PUT', `/api/v1/plans/${planId}/items/order`, {
      item_ids: itemIds,
      ...(expectedRevision === undefined ? {} : { expected_revision: expectedRevision }),
    });
  /** F11: planned item times for one service time (derived, never stored). */
  planSchedule = (planId: string, timeId?: string) =>
    this.request<PlanScheduleResponse>(
      'GET',
      `/api/v1/plans/${planId}/schedule${timeId ? `?time_id=${encodeURIComponent(timeId)}` : ''}`,
    );

  // -------------------------------------------------------------- files --
  /** F13: the files one parent owns (readers see only what their audience allows). */
  files = (ownerKind: FileOwnerKind, ownerId: string) =>
    this.request<ParentFiles>('GET', '/api/v1/files', undefined, { owner_kind: ownerKind, owner_id: ownerId });
  /** Every file a plan uses: its own, its items', its songs'/arrangements' and linked defaults. */
  planFiles = (planId: string) => this.request<PlanFiles>('GET', `/api/v1/plans/${planId}/files`);
  file = (fileId: string) => this.request<FileDetail>('GET', `/api/v1/files/${fileId}`);
  /**
   * Step 1 of an upload (new file or replacement): returns one exact upload
   * target. PUT the bytes there, then `finalizeFile`. Retrying with the same
   * idempotency key returns the same intent.
   */
  createFileUploadIntent = (body: CreateFileUploadIntentRequest) =>
    this.request<FileUploadIntent>('POST', '/api/v1/files/upload-intents', body);
  /** Step 3: verifies the stored bytes; idempotent. Only `outcome: 'ready'` is a file version. */
  finalizeFile = (fileId: string, versionId: string) =>
    this.request<FileFinalizeResult>('POST', `/api/v1/files/${fileId}/finalize`, { version_id: versionId });
  /** Cancels an unfinished upload; a new file that never finished is removed. */
  abandonFileUpload = (fileId: string, versionId: string) =>
    this.request<{ file_removed: boolean }>('POST', `/api/v1/files/${fileId}/abandon`, { version_id: versionId });
  createFileLink = (body: CreateFileLinkRequest) => this.request<FileSummary>('POST', '/api/v1/files/links', body);
  updateFileLinkUrl = (fileId: string, body: UpdateFileLinkUrlInput) =>
    this.request<FileSummary>('PUT', `/api/v1/files/${fileId}/link`, body);
  createFileDocument = (body: CreateFileDocumentRequest) =>
    this.request<FileSummary>('POST', '/api/v1/files/documents', body);
  fileDocument = (fileId: string, versionId?: string) =>
    this.request<FileDocument>('GET', `/api/v1/files/${fileId}/document`, undefined, versionId ? { version_id: versionId } : undefined);
  /** Saves the text as a new version. */
  saveFileDocumentVersion = (fileId: string, body: SaveFileDocumentVersionInput) =>
    this.request<FileSummary>('PUT', `/api/v1/files/${fileId}/document`, body);
  updateFile = (fileId: string, body: UpdateFileRequest) => this.request<FileSummary>('PATCH', `/api/v1/files/${fileId}`, body);
  archiveFile = (fileId: string, body: ArchiveFileInput) =>
    this.request<FileSummary>('POST', `/api/v1/files/${fileId}/archive`, body);
  /** Permanent; refused (409 `file_in_use`) while any plan links the file. */
  deleteFile = (fileId: string, expectedRevision: number) =>
    this.request<void>('DELETE', `/api/v1/files/${fileId}`, { expected_revision: expectedRevision });
  /**
   * A short-lived link (rechecked against current access every time) or the
   * external address of a link file. Ask again when it expires.
   */
  fileDownload = (fileId: string, body: FileDownloadRequest = {}) =>
    this.request<FileDownload>('POST', `/api/v1/files/${fileId}/download`, body);
  linkFileToPlan = (planId: string, body: LinkFileToPlanRequest) =>
    this.request<FileLinkSummary>('POST', `/api/v1/plans/${planId}/file-links`, body);
  setFileLinkPin = (linkId: string, body: SetFileLinkPinInput) =>
    this.request<FileLinkSummary>('PATCH', `/api/v1/file-links/${linkId}`, body);
  /** Removes the plan reference only; the source file stays. */
  unlinkFile = (linkId: string) => this.request<void>('DELETE', `/api/v1/file-links/${linkId}`);
  /** F14: whether readers may save a copy of an upload (`stream_only` = play only). */
  setFilePlaybackRights = (fileId: string, body: SetFilePlaybackRightsInput) =>
    this.request<FileSummary>('PUT', `/api/v1/files/${fileId}/playback-rights`, body);

  // ---------------------------------------------------------- rehearsal --
  /**
   * F14: the plan's permitted materials in order, with charts in the service
   * key. Holds no file URLs: ask `fileDownload(file_id, { version_id })`
   * when playing. Re-read after `expires_at`.
   */
  rehearsalManifest = (planId: string) =>
    this.request<RehearsalManifest>('GET', `/api/v1/plans/${planId}/rehearsal-manifest`);
  /** F14 Pass C: downloadable entries with short-lived URLs for an explicit offline pack. */
  rehearsalOfflinePack = (planId: string, body: OfflinePackRequestInput = {}) =>
    this.request<OfflinePackPlan>('POST', `/api/v1/plans/${planId}/rehearsal-manifest/offline-pack`, body);

  // ------------------------------------------------------ F16 attendance --
  /** Who is scheduled at one plan time, deduplicated per Person, with their record. */
  attendanceSheet = (planId: string, planTimeId?: string) =>
    this.request<AttendanceSheet>('GET', `/api/v1/plans/${planId}/attendance`, undefined, { plan_time_id: planTimeId });
  /** One reviewed batch: all marks apply or none do. */
  recordAttendance = (planId: string, body: RecordAttendanceRequest) =>
    this.request<AttendanceBatchResult>('POST', `/api/v1/plans/${planId}/attendance`, body);
  attendanceHistory = (planId: string, planTimeId: string, personId: string) =>
    this.request<AttendanceHistoryEntry[]>('GET', `/api/v1/plans/${planId}/attendance/history`, undefined, {
      plan_time_id: planTimeId,
      person_id: personId,
    });

  // --------------------------------------------------------- F16 reports --
  staffingReport = (filters: ReportFiltersRequest) =>
    this.request<StaffingReport>('GET', '/api/v1/reports/staffing', undefined, reportFiltersQuery(filters));
  participationReport = (filters: ReportFiltersRequest) =>
    this.request<ParticipationReport>('GET', '/api/v1/reports/participation', undefined, reportFiltersQuery(filters));
  songUsageReport = (filters: ReportFiltersRequest) =>
    this.request<SongUsageReport>('GET', '/api/v1/reports/song-usage', undefined, reportFiltersQuery(filters));
  runTimesReport = (filters: ReportFiltersRequest) =>
    this.request<RunTimesReport>('GET', '/api/v1/reports/run-times', undefined, reportFiltersQuery(filters));
  scheduleReport = (filters: ReportFiltersRequest) =>
    this.request<ScheduleReport>('GET', '/api/v1/reports/schedule', undefined, reportFiltersQuery(filters));
  /** The same report as CSV (filters, timezone, generation time and definitions in the header). */
  reportCsv = (kind: ReportKind, filters: ReportFiltersRequest) =>
    this.requestText(`/api/v1/reports/${REPORT_PATHS[kind]}`, { ...reportFiltersQuery(filters), format: 'csv' });
  reportExports = () => this.request<ReportExportSummary[]>('GET', '/api/v1/reports/exports');
  requestReportExport = (body: RequestReportExportRequest) =>
    this.request<ReportExportSummary>('POST', '/api/v1/reports/exports', body);
  retryReportExport = (exportId: string) =>
    this.request<ReportExportSummary>('POST', `/api/v1/reports/exports/${exportId}/retry`, {});
  /** A fresh short-lived URL; access is re-checked every time. */
  reportExportDownload = (exportId: string) =>
    this.request<ReportExportDownload>('POST', `/api/v1/reports/exports/${exportId}/download`, {});

  // ------------------------------------------------ F16 calendar extension --
  calendarLayers = (query: CalendarLayersRequest) =>
    this.request<CalendarLayerEvent[]>('GET', '/api/v1/calendar/layers', undefined, {
      team_id: query.team_id,
      from: query.from,
      to: query.to,
      layers: query.layers.join(','),
    });
  scopedCalendarFeeds = () => this.request<CalendarScopedFeedSummary[]>('GET', '/api/v1/calendar/feeds');
  createScopedCalendarFeed = (body: CreateScopedFeedRequest) =>
    this.request<CalendarScopedFeedCreated>('POST', '/api/v1/calendar/feeds', body);
  /** New token, same scope; the old URL stops working. */
  rotateScopedCalendarFeed = (feedId: string) =>
    this.request<CalendarScopedFeedCreated>('POST', `/api/v1/calendar/feeds/${feedId}/rotate`, {});
  revokeScopedCalendarFeed = (feedId: string) => this.request<void>('DELETE', `/api/v1/calendar/feeds/${feedId}`);
  personCalendarSharing = (personId: string) =>
    this.request<PersonCalendarSharingRow>('GET', `/api/v1/people/${personId}/calendar-sharing`);
  setPersonCalendarSharing = (personId: string, body: PersonCalendarSharingInput) =>
    this.request<PersonCalendarSharingRow>('PUT', `/api/v1/people/${personId}/calendar-sharing`, body);

  // ------------------------------------------------------ F16 publication --
  planPublication = (planId: string) =>
    this.request<PlanPublicationView>('GET', `/api/v1/plans/${planId}/publication`);
  publishPlan = (planId: string, body: PublishPlanRequest) =>
    this.request<PlanPublicationView>('PUT', `/api/v1/plans/${planId}/publication`, body);
  revokePlanPublication = (planId: string, expectedRevision: number) =>
    this.request<PlanPublicationView>('DELETE', `/api/v1/plans/${planId}/publication`, { expected_revision: expectedRevision });
  servicePublicLinks = (serviceTypeId: string) =>
    this.request<ServiceTypePublicLinks>('GET', `/api/v1/service-types/${serviceTypeId}/public-links`);
  setServicePublicLink = (serviceTypeId: string, body: SetPublicLinkInput) =>
    this.request<PublicSetListLinkRow>('POST', `/api/v1/service-types/${serviceTypeId}/public-links`, body);
  /** Anonymous: the allowlisted projection only. */
  publicPlan = (slug: string) => this.request<PublicPlanProjection>('GET', `/api/v1/public/plans/${slug}`);
  publicSetList = (slug: string) => this.request<PublicPlanProjection>('GET', `/api/v1/public/set-lists/${slug}`);

  // -------------------------------------------------------------- media --
  mediaList = (query: ListMediaRequest = {}) =>
    this.request<MediaList>('GET', '/api/v1/media', undefined, {
      ...(query.q ? { q: query.q } : {}),
      ...(query.include_archived ? { include_archived: 'true' } : {}),
    });
  media = (mediaId: string) => this.request<MediaDetail>('GET', `/api/v1/media/${mediaId}`);
  createMedia = (body: CreateMediaInput) => this.request<MediaDetail>('POST', '/api/v1/media', body);
  updateMedia = (mediaId: string, body: UpdateMediaInput) =>
    this.request<MediaDetail>('PATCH', `/api/v1/media/${mediaId}`, body);
  archiveMedia = (mediaId: string, body: ArchiveMediaInput) =>
    this.request<MediaSummary>('POST', `/api/v1/media/${mediaId}/archive`, body);
  deleteMedia = (mediaId: string, expectedRevision: number) =>
    this.request<void>('DELETE', `/api/v1/media/${mediaId}`, { expected_revision: expectedRevision });
  /** Links (or clears) a bundle on a regular order item, with the plan's revision. */
  setPlanItemMedia = (planId: string, itemId: string, body: SetPlanItemMediaInput) =>
    this.request<PlanItemSaveResult>('PUT', `/api/v1/plans/${planId}/items/${itemId}/media`, body);

  // ------------------------------------------------------- stage layouts --
  stageTemplates = () => this.request<StageLayoutTemplateList>('GET', '/api/v1/stage-templates');
  createStageTemplate = (body: CreateStageTemplateRequest) =>
    this.request<StageLayoutTemplateRow>('POST', '/api/v1/stage-templates', body);
  updateStageTemplate = (templateId: string, body: UpdateStageTemplateInput) =>
    this.request<StageLayoutTemplateRow>('PATCH', `/api/v1/stage-templates/${templateId}`, body);
  deleteStageTemplate = (templateId: string, expectedRevision: number) =>
    this.request<void>('DELETE', `/api/v1/stage-templates/${templateId}`, { expected_revision: expectedRevision });
  planStageLayouts = (planId: string) =>
    this.request<PlanStageLayouts>('GET', `/api/v1/plans/${planId}/stage-layouts`);
  createPlanStageLayout = (planId: string, body: CreatePlanStageLayoutInput) =>
    this.request<PlanStageLayoutView>('POST', `/api/v1/plans/${planId}/stage-layouts`, body);
  /** A 409 `layout_revision_stale` means someone else saved first: nothing was applied. */
  updatePlanStageLayout = (planId: string, layoutId: string, body: UpdatePlanStageLayoutInput) =>
    this.request<PlanStageLayoutView>('PATCH', `/api/v1/plans/${planId}/stage-layouts/${layoutId}`, body);
  deletePlanStageLayout = (planId: string, layoutId: string, expectedRevision: number) =>
    this.request<void>('DELETE', `/api/v1/plans/${planId}/stage-layouts/${layoutId}`, { expected_revision: expectedRevision });

  // --------------------------------------------------------------- live --
  /** F12: the plan's service times, each with its current run, and every run (newest first). */
  liveRuns = (planId: string) => this.request<LivePlanRuns>('GET', `/api/v1/plans/${planId}/runs`);
  /** Creates (or, with the same idempotency key, returns) the run of one service time; the caller holds control. */
  createLiveRun = (planId: string, body: CreateLiveRunRequest) =>
    this.request<LiveRunState>('POST', `/api/v1/plans/${planId}/runs`, body);
  /** Authoritative state plus the server clock; poll it and derive timers locally. */
  liveRunState = (runId: string) => this.request<LiveRunState>('GET', `/api/v1/runs/${runId}/state`);
  /**
   * One serialized command. A 409 (`run_revision_stale`, `run_control_lost`,
   * `run_control_held`, `run_state`) means nothing was applied: reload state.
   */
  liveRunAction = (runId: string, body: LiveRunActionInput) =>
    this.request<LiveRunState>('POST', `/api/v1/runs/${runId}/actions`, body);
  liveRunHistory = (runId: string) => this.request<LiveRunHistory>('GET', `/api/v1/runs/${runId}/history`);
  /** Appends an audited correction to one recorded time of an ended run. */
  correctLiveRunTime = (runId: string, body: CorrectLiveRunTimeInput) =>
    this.request<LiveRunHistory>('POST', `/api/v1/runs/${runId}/corrections`, body);

  // --------------------------------------------------------- scheduling --
  createAssignments = (planId: string, body: Record<string, unknown>) =>
    this.request<CreateAssignmentsResult>(
      'POST',
      `/api/v1/plans/${planId}/assignments`,
      body,
    );
  updateAssignment = (id: string, body: Record<string, unknown>) =>
    this.request<AssignmentRow>('PATCH', `/api/v1/assignments/${id}`, body);
  /** F04: change which times existing requests cover (expected revisions required). */
  setAssignmentAttendance = (planId: string, body: SetAssignmentAttendanceRequest) =>
    this.request<{ updated: AssignmentRow[] }>('PUT', `/api/v1/plans/${planId}/assignment-times`, body);
  /** F04: what a proposed full time list would do to requests, before saving it. */
  previewPlanTimes = (planId: string, body: PreviewPlanTimesRequest) =>
    this.request<PlanTimeImpact>('POST', `/api/v1/plans/${planId}/times/preview`, body);
  /** F04: requests committed over a conflict on this plan, with reasons. */
  planConflictOverrides = (planId: string) =>
    this.request<AssignmentConflictOverrideRow[]>('GET', `/api/v1/plans/${planId}/conflict-overrides`);
  deleteAssignment = (id: string) => this.request<void>('DELETE', `/api/v1/assignments/${id}`);
  respondToAssignment = (id: string, body: RespondToAssignmentRequest) =>
    this.request<AssignmentRow>('POST', `/api/v1/assignments/${id}/respond`, body);
  previewAssignmentResponses = (body: PreviewAssignmentResponsesInput) =>
    this.request<AssignmentResponseReview[]>('POST', '/api/v1/assignments/responses/preview', body);
  respondToAssignmentSnapshots = (body: RespondToAssignmentSnapshotsRequest) =>
    this.request<AssignmentResponseCommitResult>('POST', '/api/v1/assignments/responses/commit', body);
  notifyPlan = (planId: string, body: NotifyPlanInput = {}) =>
    this.request<AssignmentNotificationSendResult>('POST', `/api/v1/plans/${planId}/notify`, body);

  /** Releases exactly the reviewed prepared requests, notifying in the same transaction. */
  previewAssignmentRelease = (planId: string, body: ReleaseAssignmentsPreviewInput) =>
    this.request<AssignmentReleasePreview>('POST', `/api/v1/plans/${planId}/release/preview`, body);
  releaseAssignments = (planId: string, body: ReleaseAssignmentsRequest) =>
    this.request<{ released: AssignmentRow[] }>('POST', `/api/v1/plans/${planId}/release`, body);
  setResponseOwner = (body: SetResponseOwnerInput) =>
    this.request<AssignmentRow[]>('PUT', '/api/v1/assignments/response-owner', body);
  responseOwnerHistory = (assignmentId: string) =>
    this.request<AssignmentOwnerChangeRow[]>('GET', `/api/v1/assignments/${assignmentId}/response-owner-history`);

  // --------------------------------------- openings and replacements (F07) --
  listSignupOpportunities = (query?: { plan_id?: string }) =>
    this.request<SignupOpportunity[]>('GET', '/api/v1/opportunities', undefined, query);
  getSignupOpportunity = (id: string) => this.request<SignupOpportunity>('GET', `/api/v1/opportunities/${id}`);
  createSignupOpportunity = (planId: string, body: CreateSignupOpportunityInput) =>
    this.request<SignupOpportunityRow>('POST', `/api/v1/plans/${planId}/opportunities`, body);
  updateSignupOpportunity = (id: string, body: UpdateSignupOpportunityInput) =>
    this.request<SignupOpportunityRow>('PATCH', `/api/v1/opportunities/${id}`, body);
  claimSignupOpportunity = (id: string, body: ClaimSignupOpportunityInput) =>
    this.request<OpportunityClaimRow>('POST', `/api/v1/opportunities/${id}/claim`, body);
  decideSignupClaim = (id: string, body: DecideSignupClaimInput) =>
    this.request<OpportunityClaimRow>('POST', `/api/v1/opportunity-claims/${id}/decision`, body);
  cancelSignupClaim = (id: string, body: CancelSignupClaimInput) =>
    this.request<OpportunityClaimRow>('POST', `/api/v1/opportunity-claims/${id}/cancel`, body);
  listSignupClaims = (query?: { plan_id?: string }) =>
    this.request<OpportunityClaimDetail[]>('GET', '/api/v1/opportunity-claims', undefined, query);
  listReplacementRequests = () => this.request<ReplacementRequestDetail[]>('GET', '/api/v1/replacement-requests');
  createReplacementRequest = (body: CreateReplacementRequestInput) =>
    this.request<ReplacementRequestRow>('POST', '/api/v1/replacement-requests', body);
  cancelReplacementRequest = (id: string, body: CancelReplacementRequestInput) =>
    this.request<ReplacementRequestRow>('POST', `/api/v1/replacement-requests/${id}/cancel`, body);
  issueReplacementOffer = (id: string, body: IssueReplacementOfferInput) =>
    this.request<ReplacementOfferRow>('POST', `/api/v1/replacement-requests/${id}/offers`, body);
  actOnReplacementOffer = (id: string, body: ActOnReplacementOfferInput) =>
    this.request<ReplacementOfferRow>('POST', `/api/v1/replacement-offers/${id}/action`, body);
  listApprovedSwaps = () => this.request<ApprovedSwapRow[]>('GET', '/api/v1/approved-swaps');
  createApprovedSwap = (body: CreateApprovedSwapInput) =>
    this.request<ApprovedSwapRow>('POST', '/api/v1/approved-swaps', body);
  actOnApprovedSwap = (id: string, body: ActOnApprovedSwapInput) =>
    this.request<ApprovedSwapRow>('POST', `/api/v1/approved-swaps/${id}/action`, body);

  // ---------------------------------------------------- staffing matrix --
  staffingMatrix = (body: StaffingMatrixQueryInput) =>
    this.request<StaffingMatrixPage>('POST', '/api/v1/staffing-matrix/query', body);
  previewStaffingMatrix = (body: PreviewStaffingMatrixInput) =>
    this.request<StaffingMatrixPreview>('POST', '/api/v1/staffing-matrix/preview', body);
  commitStaffingMatrix = (body: CommitStaffingMatrixInput) =>
    this.request<StaffingMatrixCommitResult>('POST', '/api/v1/staffing-matrix/commit', body);
  staffingMatrixViews = () =>
    this.request<StaffingMatrixSavedView[]>('GET', '/api/v1/staffing-matrix/views');
  saveStaffingMatrixView = (body: SaveStaffingMatrixViewInput) =>
    this.request<StaffingMatrixSavedView>('POST', '/api/v1/staffing-matrix/views', body);
  deleteStaffingMatrixView = (id: string) =>
    this.request<void>('DELETE', `/api/v1/staffing-matrix/views/${id}`);

  // ------------------------------------------------ staffing proposals --
  /** F06: capture a snapshot and run the deterministic engine. Creates no requests. */
  createStaffingProposal = (body: Partial<CreateStaffingProposalInput> & Pick<CreateStaffingProposalInput, 'plan_ids' | 'team_ids'>) =>
    this.request<StaffingProposal>('POST', '/api/v1/scheduling/proposals', body);
  staffingProposals = () => this.request<StaffingProposal[]>('GET', '/api/v1/scheduling/proposals');
  staffingProposal = (id: string) => this.request<StaffingProposal>('GET', `/api/v1/scheduling/proposals/${id}`);
  recomputeStaffingProposal = (id: string, body: RecomputeStaffingProposalInput) =>
    this.request<StaffingProposal>('POST', `/api/v1/scheduling/proposals/${id}/recompute`, body);
  refreshStaffingProposal = (id: string) =>
    this.request<StaffingProposal>('POST', `/api/v1/scheduling/proposals/${id}/refresh`, {});
  /** Creates the reviewed choices as prepared requests; release is a separate action. */
  commitStaffingProposal = (id: string, body: CommitStaffingProposalInput) =>
    this.request<StaffingProposalCommitResult>('POST', `/api/v1/scheduling/proposals/${id}/commit`, body);

  // ---------------------------------------------------------- rotations --
  rotations = (query: { team_id?: string; include_archived?: boolean } = {}) =>
    this.request<TeamRotation[]>('GET', `/api/v1/rotations${buildQuery({
      team_id: query.team_id, include_archived: query.include_archived ? 'true' : undefined,
    })}`);
  rotation = (id: string) => this.request<TeamRotation>('GET', `/api/v1/rotations/${id}`);
  createRotation = (body: CreateTeamRotationInput) => this.request<TeamRotation>('POST', '/api/v1/rotations', body);
  updateRotation = (id: string, body: UpdateTeamRotationInput) => this.request<TeamRotation>('PUT', `/api/v1/rotations/${id}`, body);
  archiveRotation = (id: string, expectedRevision: number) =>
    this.request<void>('POST', `/api/v1/rotations/${id}/archive`, { expected_revision: expectedRevision });
  previewRotation = (id: string, query: RotationPreviewQuery) =>
    this.request<RotationPreviewEntry[]>('GET', `/api/v1/rotations/${id}/preview${buildQuery(query)}`);

  // ------------------------------------------------------------- access --
  /** The caller's effective access in the active organization. */
  /** The organization's Realtime topic key; `scope` pins the church so a switch mid-request can't swap keys. */
  realtimeKey = (scope?: RequestScope) =>
    this.request<RealtimeTopicKey>('GET', '/api/v1/realtime/key', undefined, undefined, scope);
  /** Topic names for the resources the caller may currently subscribe to (absent = no access). */
  realtimeTopics = (body: RealtimeResourceTopicsInput) =>
    this.request<RealtimeResourceTopics>('POST', '/api/v1/realtime/topics', body);
  myAccess = () => this.request<EffectiveAccess>('GET', '/api/v1/access/me');
  /** Administrators: every member's role, access mode and explicit grants. */
  listAccessMembers = () => this.request<AccessMember[]>('GET', '/api/v1/access/members');
  memberAccess = (userId: string) => this.request<EffectiveAccess>('GET', `/api/v1/access/members/${userId}`);
  updateMemberAccess = (userId: string, body: UpdateMemberAccessInput) =>
    this.request<AccessMember>('PATCH', `/api/v1/access/members/${userId}`, body);
  explainAccess = (query: ExplainCapabilityQuery) =>
    this.request<CapabilityExplanation>('GET', '/api/v1/access/explain', undefined, query as unknown as Query);
  organizationAccess = () => this.request<ScopeAccess>('GET', '/api/v1/access/organization');
  replaceOrganizationAccess = (body: ReplaceScopeGrantsInput) =>
    this.request<ScopeAccess>('PUT', '/api/v1/access/organization', body);
  serviceTypeAccess = (id: string) => this.request<ScopeAccess>('GET', `/api/v1/service-types/${id}/access`);
  replaceServiceTypeAccess = (id: string, body: ReplaceScopeGrantsInput) =>
    this.request<ScopeAccess>('PUT', `/api/v1/service-types/${id}/access`, body);
  teamAccess = (id: string) => this.request<ScopeAccess>('GET', `/api/v1/teams/${id}/access`);
  replaceTeamAccess = (id: string, body: ReplaceScopeGrantsInput) =>
    this.request<ScopeAccess>('PUT', `/api/v1/teams/${id}/access`, body);
  folderAccess = (id: string) => this.request<ScopeAccess>('GET', `/api/v1/folders/${id}/access`);
  replaceFolderAccess = (id: string, body: ReplaceScopeGrantsInput) =>
    this.request<ScopeAccess>('PUT', `/api/v1/folders/${id}/access`, body);

  // ------------------------------------------------------------ folders --
  folderTree = () => this.request<FolderTree>('GET', '/api/v1/folders');
  createFolder = (body: CreateFolderRequest) => this.request<ServiceTypeFolderRow>('POST', '/api/v1/folders', body);
  updateFolder = (id: string, body: UpdateFolderInput) =>
    this.request<ServiceTypeFolderRow>('PATCH', `/api/v1/folders/${id}`, body);
  deleteFolder = (id: string) => this.request<void>('DELETE', `/api/v1/folders/${id}`);
  previewFolderMove = (id: string, parentId: string | null) =>
    this.request<AccessMoveChange[]>('GET', `/api/v1/folders/${id}/move-preview`, undefined, { parent_id: parentId ?? undefined });
  moveFolder = (id: string, body: MoveFolderRequest) =>
    this.request<ServiceTypeFolderRow>('POST', `/api/v1/folders/${id}/move`, body);
  setLandingFolder = (folderId: string | null) =>
    this.request<void>('PUT', '/api/v1/folders/landing', { folder_id: folderId });
  previewServiceTypeMove = (id: string, folderId: string | null) =>
    this.request<AccessMoveChange[]>('GET', `/api/v1/service-types/${id}/move-preview`, undefined, { folder_id: folderId ?? undefined });
  moveServiceType = (id: string, body: MoveServiceTypeRequest) =>
    this.request<ServiceTypeRow>('POST', `/api/v1/service-types/${id}/move`, body);
  archiveServiceType = (id: string, body: ArchiveServiceTypeInput) =>
    this.request<ServiceTypeRow>('POST', `/api/v1/service-types/${id}/archive`, body);
  copyServiceType = (id: string, body: CopyServiceTypeRequest) =>
    this.request<ServiceTypeRow>('POST', `/api/v1/service-types/${id}/copy`, body);
  serviceTypeTeams = (id: string) => this.request<string[]>('GET', `/api/v1/service-types/${id}/teams`);
  replaceServiceTypeTeams = (id: string, teamIds: string[]) =>
    this.request<string[]>('PUT', `/api/v1/service-types/${id}/teams`, { team_ids: teamIds });

  // ------------------------------------------------------ team policies --
  teamPolicies = (teamId: string) => this.request<TeamPolicySettings>('GET', `/api/v1/teams/${teamId}/policies`);
  replaceTeamTagRules = (teamId: string, tags: string[]) =>
    this.request<TeamPolicySettings>('PUT', `/api/v1/teams/${teamId}/tag-rules`, { tags });
  replaceRelatedTeams = (teamId: string, teamIds: string[]) =>
    this.request<TeamPolicySettings>('PUT', `/api/v1/teams/${teamId}/related-teams`, { team_ids: teamIds });
  teamCandidates = (teamId: string) => this.request<TeamCandidate[]>('GET', `/api/v1/teams/${teamId}/candidates`);
  teamEligibility = (teamId: string) =>
    this.request<TeamEligibilityEntry[]>('GET', `/api/v1/teams/${teamId}/eligibility`);
  personTags = (personId: string) => this.request<string[]>('GET', `/api/v1/people/${personId}/tags`);
  replacePersonTags = (personId: string, tags: string[]) =>
    this.request<string[]>('PUT', `/api/v1/people/${personId}/tags`, { tags });
  listEligibilityRecords = (userId: string) =>
    this.request<PersonEligibilityRecordRow[]>('GET', `/api/v1/people/members/${userId}/eligibility`);
  recordEligibility = (body: EligibilityRecordInput) =>
    this.request<PersonEligibilityRecordRow>('POST', '/api/v1/people/eligibility', body);
  setRosterVisibility = (body: RosterVisibilityInput) =>
    this.request<RosterVisibilityInput>('PUT', '/api/v1/access/roster-visibility', body);

  // --------------------------------------------------------- deliveries --
  deliveryStatus = () => this.request<DeliveryTransportStatus>('GET', '/api/v1/deliveries/status');
  listDeliveries = (query?: ListDeliveriesRequest) =>
    this.request<DeliveryList>('GET', '/api/v1/deliveries', undefined, query as Query);
  /** Re-queues a failed or uncertain delivery (administrators only). */
  retryDelivery = (id: string) =>
    this.request<DeliveryListItem>('POST', `/api/v1/deliveries/${id}/retry`, {});

  // ------------------------------------- F17 developer API and webhooks --
  /** Administrators only: what is configured for external integrations. */
  integrationStatus = () => this.request<IntegrationStatus>('GET', '/api/v1/integrations/status');
  apiCredentials = () => this.request<ApiCredentialSummary[]>('GET', '/api/v1/integrations/credentials');
  /** The secret is in this response only (null when the request key was replayed). */
  createApiCredential = (body: CreateApiCredentialRequest) =>
    this.request<CreatedApiCredential>('POST', '/api/v1/integrations/credentials', body);
  revokeApiCredential = (id: string) =>
    this.request<ApiCredentialSummary>('POST', `/api/v1/integrations/credentials/${id}/revoke`, {});
  webhookEndpoints = () => this.request<WebhookEndpointSummary[]>('GET', '/api/v1/integrations/webhooks');
  /** The signing secret is in this response only (null when the request key was replayed). */
  createWebhookEndpoint = (body: CreateWebhookEndpointInput) =>
    this.request<CreatedWebhookEndpoint>('POST', '/api/v1/integrations/webhooks', body);
  setWebhookEndpointEnabled = (id: string, body: SetWebhookEnabledInput) =>
    this.request<WebhookEndpointSummary>('POST', `/api/v1/integrations/webhooks/${id}/enabled`, body);
  revokeWebhookEndpoint = (id: string) =>
    this.request<WebhookEndpointSummary>('POST', `/api/v1/integrations/webhooks/${id}/revoke`, {});
  sendWebhookTest = (id: string) =>
    this.request<WebhookDeliveryListItem>('POST', `/api/v1/integrations/webhooks/${id}/test`, {});
  webhookDeliveries = (id: string, limit = 25) =>
    this.request<WebhookDeliveryListItem[]>('GET', `/api/v1/integrations/webhooks/${id}/deliveries`, undefined, { limit });
  retryWebhookDelivery = (deliveryId: string) =>
    this.request<WebhookDeliveryListItem>('POST', `/api/v1/integrations/webhook-deliveries/${deliveryId}/retry`, {});

  // ---------------------------------------------- F08 release/reminders --
  /** Prepared requests on upcoming plans the caller may release. */
  listPreparedRequests = (query?: Partial<ListPreparedRequestsQuery>) =>
    this.request<PreparedRequestListItem[]>('GET', '/api/v1/releases/prepared', undefined, query as Query);
  /** Who will receive what (grouped per Person, then plan) and which channels will be skipped. */
  previewReleaseBatch = (body: ReleaseBatchPreviewInput) =>
    this.request<ReleaseBatchPreview>('POST', '/api/v1/releases/preview', body);
  /** Releases the reviewed set now, or schedules it when `scheduled_for` is in the future. */
  createReleaseBatch = (body: CreateReleaseBatchRequest) =>
    this.request<ReleaseBatchResult>('POST', '/api/v1/releases', body);
  listReleaseBatches = (query?: Partial<ListReleaseBatchesQuery>) =>
    this.request<ReleaseBatchSummary[]>('GET', '/api/v1/releases', undefined, query as Query);
  cancelReleaseBatch = (id: string) =>
    this.request<ReleaseBatchSummary>('POST', `/api/v1/releases/${id}/cancel`, {});
  /** Effective and explicit reminder policies at a scope (organization when both ids are omitted). */
  reminderPolicies = (query?: ReminderPolicyScopeQuery) =>
    this.request<ReminderPolicyScopeView>('GET', '/api/v1/reminder-policies', undefined, query as Query);
  saveReminderPolicy = (body: UpsertReminderPolicyRequest) =>
    this.request<ReminderPolicyRow>('PUT', '/api/v1/reminder-policies', body);
  /** Removes an override so the scope inherits again. */
  deleteReminderPolicy = (id: string) =>
    this.request<void>('DELETE', `/api/v1/reminder-policies/${id}`);
  myReminderPreferences = () =>
    this.request<ReminderPreferences>('GET', '/api/v1/reminder-policies/me');
  updateMyReminderPreferences = (body: UpdateReminderPreferencesInput) =>
    this.request<ReminderPreferences>('PUT', '/api/v1/reminder-policies/me', body);
  /** Scheduled reminders and per-Person/channel delivery history for one plan. */
  planDeliveryHistory = (planId: string) =>
    this.request<PlanDeliveryHistory>('GET', `/api/v1/plans/${planId}/deliveries`);
  checkConflicts = (body: { starts_at: string; ends_at: string; user_ids: string[] }) =>
    this.request<SchedulingConflict[]>('POST', '/api/v1/scheduling/conflicts', body);
  /** F04: typed, redacted conflicts for prospective requests (actual attendance intervals). */
  checkAssignmentConflicts = (body: CheckAssignmentConflictsRequest) =>
    this.request<ConflictCheckResult>('POST', '/api/v1/scheduling/conflicts/check', body);

  mySchedule = (query?: Query) =>
    this.request<MyScheduleEntry[]>('GET', '/api/v1/schedule/mine', undefined, query);

  // ----------------------------------------------------------- calendar --
  calendar = (query: { from: string; to: string; mine?: boolean; team_id?: string; service_type_id?: string; include_rehearsals?: boolean }) =>
    this.request<CalendarEvent[]>('GET', '/api/v1/calendar', undefined, query as Query);

  previewAssignmentResponse = (token: string) =>
    this.request<AssignmentRespondPreview>('GET', `/api/v1/assignment-responses/${encodeURIComponent(token)}`);
  respondToAssignmentNotification = (token: string, body: RespondToAssignmentNotificationRequest) =>
    this.request<AssignmentRespondResult>('POST', `/api/v1/assignment-responses/${encodeURIComponent(token)}/respond`, body);
  getCalendarFeed = () => this.request<CalendarFeedTokenResponse>('GET', '/api/v1/me/calendar-feed');
  rotateCalendarFeed = () => this.request<CalendarFeedTokenResponse>('POST', '/api/v1/me/calendar-feed', {});
  /** Turns the personal feed off without a replacement; the old URL stops serving. Idempotent. */
  revokeCalendarFeed = () => this.request<void>('DELETE', '/api/v1/me/calendar-feed');

  // ---------------------------------------------------------- blockouts --
  listBlockouts = (query?: Query) =>
    this.request<BlockoutRow[]>('GET', '/api/v1/blockouts', undefined, query);
  createBlockout = (body: CreateBlockoutInput | { starts_at: string; ends_at: string; reason?: string | null }) =>
    this.request<BlockoutRow | BlockoutSaveResult>('POST', '/api/v1/blockouts', body);
  updateBlockout = (id: string, body: UpdateBlockoutInput) =>
    this.request<BlockoutSaveResult>('PATCH', `/api/v1/blockouts/${id}`, body);
  deleteBlockout = (id: string, expectedRevision?: number) =>
    this.request<void>('DELETE', `/api/v1/blockouts/${id}`, undefined,
      expectedRevision == null ? undefined : { expected_revision: expectedRevision });
  previewAffectedAssignments = (body: AffectedAssignmentsPreviewInput) =>
    this.request<AffectedAssignmentPreview[]>('POST', '/api/v1/blockouts/affected-assignments', body);
  previewBlockoutSeries = (body: PreviewBlockoutSeriesInput) =>
    this.request<{ occurrences: BlockoutOccurrencePreview[]; affected_assignments: AffectedAssignmentPreview[] }>(
      'POST', '/api/v1/blockouts/series/preview', body,
    );
  createBlockoutSeries = (body: CreateBlockoutSeriesInput) =>
    this.request<BlockoutSeriesSaveResult>('POST', '/api/v1/blockouts/series', body);
  getBlockoutSeries = (id: string) =>
    this.request<BlockoutSeriesDetail>('GET', `/api/v1/blockouts/series/${id}`);
  changeBlockoutSeries = (id: string, body: MaintainBlockoutSeriesInput) =>
    this.request<{ deleted: boolean; series_id: string; revision?: number }>(
      'POST', `/api/v1/blockouts/series/${id}/change`, body,
    );

  // ------------------------------------------- availability (F03) ---------
  listSchedulingPreferences = (query?: { person_id?: string }) =>
    this.request<SchedulingPreferenceRow[]>('GET', '/api/v1/availability/preferences', undefined, query);
  saveSchedulingPreference = (body: SaveSchedulingPreferenceRequest) =>
    this.request<SchedulingPreferenceRow>('PUT', '/api/v1/availability/preferences', body);
  deleteSchedulingPreference = (id: string) =>
    this.request<void>('DELETE', `/api/v1/availability/preferences/${id}`);
  availabilityReview = (query?: { person_id?: string }) =>
    this.request<AvailabilityReviewStatus>('GET', '/api/v1/availability/review', undefined, query);
  affirmAvailability = (body: { person_id?: string } = {}) =>
    this.request<AvailabilityReviewStatus>('POST', '/api/v1/availability/affirm', body);
  preferenceWarnings = (body: PreferenceWarningsInput) =>
    this.request<PreferenceWarning[]>('POST', '/api/v1/availability/warnings', body);
  previewAvailabilityRequest = (body: PreviewAvailabilityRequestInput) =>
    this.request<AvailabilityAudienceMember[]>('POST', '/api/v1/availability/requests/preview', body);
  createAvailabilityRequest = (body: CreateAvailabilityRequestInput) =>
    this.request<CreateAvailabilityRequestResult>('POST', '/api/v1/availability/requests', body);
  listAvailabilityRequests = (query?: { team_id?: string }) =>
    this.request<AvailabilityRequestSummary[]>('GET', '/api/v1/availability/requests', undefined, query);
  getAvailabilityRequest = (id: string) =>
    this.request<AvailabilityRequestDetail>('GET', `/api/v1/availability/requests/${id}`);
  myAvailabilityRequests = () =>
    this.request<MyAvailabilityRequest[]>('GET', '/api/v1/availability/requests/mine');

  listDelegations = () => this.request<DelegationSummary[]>('GET', '/api/v1/delegations');
  grantDelegation = (body: GrantDelegationRequest) =>
    this.request<DelegationSummary>('POST', '/api/v1/delegations', body);
  revokeDelegation = (id: string) =>
    this.request<DelegationSummary>('POST', `/api/v1/delegations/${id}/revoke`);
  delegatedSchedule = (id: string) =>
    this.request<DelegatedSchedule>('GET', `/api/v1/delegations/${id}/schedule`);
  respondAsDelegate = (id: string, assignmentId: string, body: DelegatedRespondInput) =>
    this.request<DelegatedResponseResult>('POST', `/api/v1/delegations/${id}/assignments/${assignmentId}/respond`, body);

  scheduleSettings = () => this.request<UserScheduleSettingsRow>('GET', '/api/v1/me/schedule-settings');
  updateScheduleSettings = (body: ScheduleSettingsInput) =>
    this.request<UserScheduleSettingsRow>('PUT', '/api/v1/me/schedule-settings', body);
  combinedSchedule = (query: CombinedScheduleQuery) =>
    this.request<CombinedSchedule>('GET', '/api/v1/me/combined-schedule', undefined, query);
  copyAvailability = (body: CopyAvailabilityRequest) =>
    this.request<CopyAvailabilityResult>('POST', '/api/v1/me/availability/copy', body);

  // ----------------------------------------------------------- songbooks --
  listSongbooks = () => this.request<SongbookRow[]>('GET', '/api/v1/songbooks');
  getSongbook = (id: string) => this.request<SongbookDetail>('GET', `/api/v1/songbooks/${id}`);
  createSongbook = (body: Record<string, unknown>) =>
    this.request<SongbookDetail>('POST', '/api/v1/songbooks', body);
  deleteSongbook = (id: string) => this.request<void>('DELETE', `/api/v1/songbooks/${id}`);

  // ------------------------------------------------------- notifications --
  listNotifications = (query?: Partial<ListNotificationsQuery>) =>
    this.request<NotificationFeed>('GET', '/api/v1/notifications', undefined, query);
  unreadNotificationCount = () =>
    this.request<UnreadNotificationCount>('GET', '/api/v1/notifications/unread-count');
  getNotification = (id: string) =>
    this.request<NotificationFeedItem>('GET', `/api/v1/notifications/${id}`);
  /** Omit `ids` to mark everything in the active organization as read. */
  markNotificationsRead = (body: MarkNotificationsReadInput = {}) =>
    this.request<UnreadNotificationCount>('POST', '/api/v1/notifications/read', body);
  /** Permanently deletes one of the caller's notifications in the active organization. */
  deleteNotification = (id: string) =>
    settleIfGone(this.request<void>('DELETE', `/api/v1/notifications/${id}`));
  /** Permanently deletes every read notification the caller has in the active organization. */
  clearReadNotifications = () =>
    this.request<ClearReadNotificationsResult>('POST', '/api/v1/notifications/clear-read');

  /** Registers this device for push. Not organization-scoped. */
  registerDevice = (body: RegisterDeviceInput) =>
    this.request<DeviceRegistration>('POST', '/api/v1/me/devices', body);
  unregisterDevice = (token: string) =>
    settleIfGone(this.request<void>('DELETE', `/api/v1/me/devices/${encodeURIComponent(token)}`));
  /** Revokes one registration after auth is gone; the secret authorizes only this token. */
  revokeDeviceRegistration = (body: RevokeDeviceRegistrationInput) =>
    this.request<void>('POST', '/api/v1/device-revocations', body);

  // ------------------------------------------- F09 notes and discussion --
  /** Notes on a plan and its items the caller may read, plus offered categories. */
  planNotes = (planId: string) =>
    this.request<PlanNotesResponse>('GET', `/api/v1/plans/${planId}/notes`);
  createPlanNote = (planId: string, body: SavePlanNoteInput) =>
    this.request<PlanNote>('POST', `/api/v1/plans/${planId}/notes`, body);
  /** `expected_revision` is required; a stale editor gets 409 `note_stale`. */
  updatePlanNote = (planId: string, noteId: string, body: SavePlanNoteInput) =>
    this.request<PlanNote>('PUT', `/api/v1/plans/${planId}/notes/${noteId}`, body);
  deletePlanNote = (planId: string, noteId: string, expectedRevision: number) =>
    this.request<void>('DELETE', `/api/v1/plans/${planId}/notes/${noteId}`, undefined, { expected_revision: expectedRevision });
  noteCategories = (query?: { service_type_id?: string }) =>
    this.request<NoteCategoryRow[]>('GET', '/api/v1/note-categories', undefined, query);
  createNoteCategory = (body: Partial<CreateNoteCategoryInput> & { name: string }) =>
    this.request<NoteCategoryRow>('POST', '/api/v1/note-categories', body);
  updateNoteCategory = (id: string, body: UpdateNoteCategoryInput) =>
    this.request<NoteCategoryRow>('PATCH', `/api/v1/note-categories/${id}`, body);

  /** Current participants of an item thread (plan) or a conversation. */
  mentionCandidates = (query: { plan_id: string } | { conversation_id: string }) =>
    this.request<MentionCandidate[]>('GET', '/api/v1/mention-candidates', undefined, query);
  itemComments = (itemId: string, query?: Partial<DiscussionPageQuery>) =>
    this.request<PlanItemThread>('GET', `/api/v1/plan-items/${itemId}/comments`, undefined, query as Query);
  /** Reuse the same `id` when retrying; the server returns the stored comment. */
  postItemComment = (itemId: string, body: Partial<PostItemCommentInput> & { id: string; body: string }) =>
    this.request<PostDiscussionResult<PlanItemComment>>('POST', `/api/v1/plan-items/${itemId}/comments`, body);
  editItemComment = (itemId: string, commentId: string, body: { body: string }) =>
    this.request<PlanItemComment>('PATCH', `/api/v1/plan-items/${itemId}/comments/${commentId}`, body);
  deleteItemComment = (itemId: string, commentId: string, body: { reason?: string } = {}) =>
    this.request<PlanItemComment>('DELETE', `/api/v1/plan-items/${itemId}/comments/${commentId}`, body);

  // ------------------------------------------------ F09 targeted messages --
  /** Resolves the audience; sends nothing. */
  previewMessage = (body: PreviewOperationalMessageInput) =>
    this.request<MessageAudiencePreview>('POST', '/api/v1/messages/preview', body);
  sendMessage = (body: SendOperationalMessageInput) =>
    this.request<SendOperationalMessageResult>('POST', '/api/v1/messages', body);
  listMessages = (query?: Partial<ListOperationalMessagesQuery>) =>
    this.request<OperationalMessageSummary[]>('GET', '/api/v1/messages', undefined, query as Query);
  getMessage = (id: string) =>
    this.request<OperationalMessageDetail>('GET', `/api/v1/messages/${id}`);
  /** Re-queues only failed or uncertain deliveries. */
  retryMessage = (id: string, body: RetryOperationalMessageInput = {}) =>
    this.request<{ requeued: number }>('POST', `/api/v1/messages/${id}/retry`, body);
  messageTemplates = () => this.request<MessageTemplateList>('GET', '/api/v1/message-templates');
  createMessageTemplate = (body: SaveMessageTemplateInput) =>
    this.request<MessageTemplateRow>('POST', '/api/v1/message-templates', body);
  updateMessageTemplate = (id: string, body: SaveMessageTemplateInput) =>
    this.request<MessageTemplateRow>('PUT', `/api/v1/message-templates/${id}`, body);
  archiveMessageTemplate = (id: string) =>
    this.request<void>('DELETE', `/api/v1/message-templates/${id}`);

  // --------------------------------------------------- F09 conversations --
  /**
   * One keyset page of the caller's conversations. Always sends `limit`: a
   * request with neither `limit` nor `cursor` gets the pre-paging plain array
   * (kept for app builds already installed).
   */
  conversationsPage = (query: ListConversationsRequest = {}) =>
    this.request<ConversationListPage>('GET', '/api/v1/conversations', undefined, {
      cursor: query.cursor,
      limit: query.limit ?? CONVERSATIONS_PAGE_SIZE,
    });
  /** @deprecated Use `conversationsPage`; same request and answer. */
  conversations = (query: ListConversationsRequest = {}) => this.conversationsPage(query);
  /** Opens (creating on first use) the conversation for a team or plan. */
  openConversation = (body: OpenConversationInput) =>
    this.request<ConversationSummary>('POST', '/api/v1/conversations/open', body);
  getConversation = (id: string) =>
    this.request<ConversationDetail>('GET', `/api/v1/conversations/${id}`);
  conversationMessages = (id: string, query?: Partial<ConversationMessagesQuery>) =>
    this.request<DiscussionPage<ConversationMessage>>('GET', `/api/v1/conversations/${id}/messages`, undefined, query as Query);
  /** Reuse the same `id` when retrying; the server returns the stored message. */
  postConversationMessage = (id: string, body: Partial<PostConversationMessageInput> & { id: string; body: string }) =>
    this.request<PostDiscussionResult<ConversationMessage>>('POST', `/api/v1/conversations/${id}/messages`, body);
  editConversationMessage = (id: string, messageId: string, body: { body: string }) =>
    this.request<ConversationMessage>('PATCH', `/api/v1/conversations/${id}/messages/${messageId}`, body);
  deleteConversationMessage = (id: string, messageId: string) =>
    this.request<ConversationMessage>('DELETE', `/api/v1/conversations/${id}/messages/${messageId}`);
  markConversationRead = (id: string, readAt: string) =>
    this.request<{ last_read_at: string | null }>('POST', `/api/v1/conversations/${id}/read`, { read_at: readAt });
  muteConversation = (id: string, muted: boolean) =>
    this.request<{ muted: boolean }>('PUT', `/api/v1/conversations/${id}/mute`, { muted });
  reportConversationMessage = (id: string, messageId: string, body: ReportConversationMessageInput) =>
    this.request<ConversationReport>('POST', `/api/v1/conversations/${id}/messages/${messageId}/report`, body);
  resolveConversationReport = (id: string, reportId: string, body: ResolveConversationReportInput) =>
    this.request<ConversationReport>('POST', `/api/v1/conversations/${id}/reports/${reportId}/resolve`, body);
  restoreConversationMessage = (id: string, messageId: string) =>
    this.request<ConversationMessage>('POST', `/api/v1/conversations/${id}/messages/${messageId}/restore`, {});

  health = () => this.request<{ status: string; version: string }>('GET', '/health');
}

const safeJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return { error: text };
  }
};
