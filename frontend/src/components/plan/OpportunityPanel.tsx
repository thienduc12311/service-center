import { useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { LocalizedError, isOwnApproval, replacementRequestExpiry, replacementRequiredTimes, type ApprovedSwapRow, type AssignmentDetail, type OpportunityClaimDetail, type OpportunityPolicy, type PlanTimeRow, type ReplacementRequestDetail, type SignupOpportunity } from '@service-center/shared';
import { api } from '../../lib/api';
import { keys, useInvalidateOrg, usePeople, useTeams } from '../../hooks/queries';
import { useAuth } from '../../providers/AuthProvider';
import { Button, ChoiceSelect, ErrorNotice } from '../ui';
import { Icon } from '../icons';
import { useFormatters } from '../../i18n';
import { SearchCombobox } from '../SearchCombobox';
import { replacementCandidates, type ReplacementCandidateLabels } from './replacementCandidates';

const OPPORTUNITY_POLICY_OPTIONS: readonly OpportunityPolicy[] = ['leader_approval', 'direct'];

export interface SignupSetupOption {
  teamId: string;
  teamName: string;
  positionId: string;
  positionName: string;
  needed: number;
  canManage: boolean;
}

interface OpportunityPanelProps {
  planId: string;
  options: SignupSetupOption[];
  assignments: AssignmentDetail[];
  /** The plan's times; a replacement request closes when the first required one starts. */
  times: PlanTimeRow[];
  currentPersonId: string | null;
}

const newKey = (): string => crypto.randomUUID();
const inDays = (days: number): string => new Date(Date.now() + days * 86_400_000).toISOString();

export const OpportunityPanel = ({ planId, options, assignments, times, currentPersonId }: OpportunityPanelProps) => {
  const { t } = useTranslation(['staffing', 'common']);
  const { dateTime } = useFormatters();
  const { organizationId, user } = useAuth();
  const invalidate = useInvalidateOrg();
  const canManage = options.some((option) => option.canManage);
  const people = usePeople();
  const teams = useTeams();
  const actorPersonId = currentPersonId
    ?? people.data?.find((person) => person.profile_id === user?.profile.id)?.person_id
    ?? null;
  const openings = useQuery({ queryKey: [...keys.plan(organizationId, planId), 'opportunities'], queryFn: () => api.listSignupOpportunities({ plan_id: planId }) });
  const claims = useQuery({ queryKey: [...keys.plan(organizationId, planId), 'opportunity-claims'], queryFn: () => api.listSignupClaims({ plan_id: planId }), enabled: canManage });
  const replacements = useQuery({ queryKey: [...keys.all(organizationId), 'replacement-requests'], queryFn: () => api.listReplacementRequests() });
  const swaps = useQuery({ queryKey: [...keys.all(organizationId), 'approved-swaps'], queryFn: () => api.listApprovedSwaps() });
  const [setupPosition, setSetupPosition] = useState('');
  const [capacity, setCapacity] = useState(1);
  const [approval, setApproval] = useState<OpportunityPolicy>('leader_approval');
  const [candidateByRequest, setCandidateByRequest] = useState<Record<string, string>>({});
  const [swapFirst, setSwapFirst] = useState('');
  const [swapSecond, setSwapSecond] = useState('');

  const refresh = (): void => { invalidate(); };
  const create = useMutation({ mutationFn: () => {
    const option = options.find((item) => item.positionId === setupPosition);
    if (!option) throw new LocalizedError({ key: 'staffing:errors.choosePosition' });
    return api.createSignupOpportunity(planId, { team_id: option.teamId, position_id: option.positionId, applicable_time_ids: [], capacity, approval_policy: approval, closes_at: inDays(7), reservation_minutes: 1_440 });
  }, onSuccess: refresh });
  const claim = useMutation({ mutationFn: (opening: SignupOpportunity) => api.claimSignupOpportunity(opening.id, { expected_version: opening.version, idempotency_key: newKey() }), onSuccess: refresh });
  const cancelClaim = useMutation({ mutationFn: (opening: SignupOpportunity) => {
    if (!opening.my_claim) throw new LocalizedError({ key: 'staffing:errors.claimNotFound' });
    return api.cancelSignupClaim(opening.my_claim.id, { expected_version: opening.my_claim.version });
  }, onSuccess: refresh });
  const closeOpening = useMutation({ mutationFn: (opening: SignupOpportunity) => api.updateSignupOpportunity(opening.id, {
    state: 'closed', expected_version: opening.version,
  }), onSuccess: refresh });
  const decideClaim = useMutation({ mutationFn: ({ item, action }: { item: OpportunityClaimDetail; action: 'approve'|'reject' }) => api.decideSignupClaim(item.id, { expected_version: item.version, action }), onSuccess: refresh });
  const issueOffer = useMutation({ mutationFn: (request: ReplacementRequestDetail) => {
    const person = candidateByRequest[request.id];
    if (!person) throw new LocalizedError({ key: 'staffing:errors.chooseCandidate' });
    return api.issueReplacementOffer(request.id, { candidate_person_id: person, expected_version: request.version, idempotency_key: newKey() });
  }, onSuccess: refresh });
  const requestReplacement = useMutation({ mutationFn: (assignment: AssignmentDetail) => {
    const required = replacementRequiredTimes({ applicable_time_ids: assignment.attendance_mode === 'all' ? [] : assignment.attendance_times.map((time) => time.plan_time_id) }, times);
    const expiresAt = replacementRequestExpiry(new Date(), required);
    if (!expiresAt) throw new LocalizedError({ key: 'staffing:errors.replacementTooLate' });
    return api.createReplacementRequest({
      assignment_id: assignment.id, expected_revision: assignment.request_revision, idempotency_key: newKey(), expires_at: expiresAt,
    });
  }, onSuccess: refresh });
  const cancelReplacement = useMutation({ mutationFn: (request: ReplacementRequestDetail) => api.cancelReplacementRequest(request.id, {
    expected_version: request.version,
  }), onSuccess: refresh });
  const actOffer = useMutation({ mutationFn: ({ id, version, action }: { id: string; version: number; action: 'accept'|'decline'|'approve'|'reject' }) => api.actOnReplacementOffer(id, { expected_version: version, action }), onSuccess: refresh });
  const createSwap = useMutation({ mutationFn: () => {
    const first = assignments.find((item) => item.id === swapFirst);
    const second = assignments.find((item) => item.id === swapSecond);
    if (!first || !second) throw new LocalizedError({ key: 'staffing:errors.chooseTwoCommitments' });
    return api.createApprovedSwap({ first_assignment_id: first.id, second_assignment_id: second.id, first_revision: first.request_revision, second_revision: second.request_revision, expires_at: inDays(2), idempotency_key: newKey() });
  }, onSuccess: refresh });
  const actSwap = useMutation({ mutationFn: ({ swap, action }: { swap: ApprovedSwapRow; action: 'consent'|'approve'|'cancel'|'reject' }) => api.actOnApprovedSwap(swap.id, { expected_version: swap.version, action }), onSuccess: refresh });

  const error = create.error ?? claim.error ?? cancelClaim.error ?? closeOpening.error ?? decideClaim.error ?? requestReplacement.error ?? cancelReplacement.error ?? issueOffer.error ?? actOffer.error ?? createSwap.error ?? actSwap.error;
  const activeRequests = (replacements.data ?? []).filter((request) => request.plan_id === planId);
  const activeSwaps = (swaps.data ?? []).filter((swap) => assignments.some((item) => item.id === swap.first_assignment_id || item.id === swap.second_assignment_id));
  const confirmed = useMemo(() => assignments.filter((item) => item.status === 'confirmed'), [assignments]);
  const candidateLabels = useMemo<ReplacementCandidateLabels>(() => ({ unnamed: t('opportunities.unnamedPerson'), onThisPlan: t('opportunities.onThisPlan') }), [t]);
  /** The requester and anyone holding a live offer can't be offered it again. */
  const excludedCandidates = (request: ReplacementRequestDetail): ReadonlySet<string> => new Set([
    request.requester_person_id,
    ...request.offers.filter((offer) => offer.status === 'pending' || offer.status === 'accepted_awaiting_approval').map((offer) => offer.candidate_person_id),
  ]);
  const candidatePicker = (request: ReplacementRequestDetail) => {
    const choices = replacementCandidates({ request, roster: people.data ?? [], teams: teams.data ?? [], assignments, labels: candidateLabels });
    const team = (teams.data ?? []).find((candidate) => candidate.id === request.team_id);
    return <div className="min-w-0 flex-1"><SearchCombobox
      label={t('opportunities.candidateLabel')}
      hideLabel
      value={candidateByRequest[request.id] ?? ''}
      onChange={(id) => setCandidateByRequest((current) => ({ ...current, [request.id]: id }))}
      options={choices.options}
      suggested={choices.suggested}
      suggestedLabel={team ? t('opportunities.teamMembers', { team: team.name }) : undefined}
      restLabel={t('opportunities.everyone')}
      excludeIds={excludedCandidates(request)}
      placeholder={t('opportunities.chooseCandidate')}
    /></div>;
  };

  return <section className="card space-y-5 p-5">
    <div className="flex items-start gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-200"><Icon name="people" className="size-[18px]" /></span>
      <div className="min-w-0">
        <h3 className="font-semibold text-slate-900 dark:text-white">{t('opportunities.title')}</h3>
        <p className="text-sm text-slate-500 dark:text-slate-400">{t('opportunities.description')}</p>
      </div>
    </div>
    {error && <ErrorNotice error={error} />}
    {canManage && <div className="surface-inset grid gap-3 p-3 sm:grid-cols-[minmax(0,1fr)_6rem_minmax(0,1fr)_auto] sm:items-end">
      <label className="field">{t('opportunities.position')}<select className="input" value={setupPosition} onChange={(event) => setSetupPosition(event.target.value)}><option value="">{t('opportunities.choose')}</option>{options.filter((item) => item.canManage && item.needed > 0).map((item) => <option key={item.positionId} value={item.positionId}>{t('common:format.teamPosition', { team: item.teamName, position: item.positionName })}</option>)}</select></label>
      <label className="field">{t('opportunities.capacity')}<input className="input" type="number" min={1} max={200} value={capacity} onChange={(event) => setCapacity(Number(event.target.value))} /></label>
      <label className="field">{t('opportunities.claimPolicy')}<ChoiceSelect className="input" value={approval} options={OPPORTUNITY_POLICY_OPTIONS} optionLabel={(policy) => t(`opportunities.policy.${policy}`)} onChange={setApproval} /></label>
      <Button loading={create.isPending} disabled={!setupPosition} onClick={() => create.mutate()}>{t('opportunities.openPosition')}</Button>
    </div>}
    {openings.isLoading ? <p className="text-sm text-slate-500 dark:text-slate-400">{t('opportunities.loading')}</p> : openings.error ? <ErrorNotice error={openings.error} /> : (openings.data ?? []).length === 0 ? <p className="rounded-xl border border-dashed border-app-border px-4 py-5 text-center text-sm text-slate-500 dark:text-slate-400">{t('opportunities.empty')}</p> : <ul className="grid gap-2 md:grid-cols-2">{(openings.data ?? []).map((opening) => <li key={opening.id} className="rounded-xl border border-app-border p-3.5 text-sm">
      <div className="flex justify-between gap-2"><strong className="font-semibold text-slate-900 dark:text-white">{t('common:format.teamPosition', { team: opening.team_name, position: opening.position_name })}</strong><span className="shrink-0 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-200">{t('opportunities.remaining', { count: opening.remaining_capacity })}</span></div>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t(opening.approval_policy === 'direct' ? 'opportunities.policySummary.direct' : 'opportunities.policySummary.leader_approval', { time: dateTime(opening.closes_at) })}</p>
      <p className="mt-1 text-xs font-medium text-slate-700 dark:text-slate-300">{opening.my_claim ? t(`opportunities.claimStatus.${opening.my_claim.status}`) : t(`opportunities.eligibility.${opening.eligibility}`)}</p>
      <div className="mt-3 flex flex-wrap gap-2">{!opening.my_claim && opening.eligibility === 'eligible' && <Button size="sm" loading={claim.isPending} onClick={() => claim.mutate(opening)}>{t('opportunities.claim')}</Button>}{opening.my_claim && ['awaiting_approval','confirmed'].includes(opening.my_claim.status) && <Button variant="secondary" size="sm" onClick={() => cancelClaim.mutate(opening)}>{t('common:actions.cancel')}</Button>}{options.some((option) => option.teamId === opening.team_id && option.canManage) && opening.state === 'open' && <Button variant="ghost" size="sm" onClick={() => closeOpening.mutate(opening)}>{t('opportunities.closeOpening')}</Button>}</div>
    </li>)}</ul>}
    {canManage && (claims.data ?? []).some((item) => item.status === 'awaiting_approval') && <div><h4 className="section-label">{t('opportunities.awaitingApproval')}</h4><ul className="mt-2 space-y-2">{(claims.data ?? []).filter((item) => item.status === 'awaiting_approval').map((item) => <li key={item.id} className="flex items-center justify-between gap-2 rounded-xl border border-app-border p-2.5 text-sm"><span>{item.person_name}</span><span className="flex gap-2">{!isOwnApproval({ beneficiaryPersonIds: [item.person_id] }, actorPersonId) && <Button size="sm" onClick={() => decideClaim.mutate({ item, action:'approve' })}>{t('opportunities.approve')}</Button>}<Button variant="ghost" size="sm" onClick={() => decideClaim.mutate({ item, action:'reject' })}>{t('opportunities.reject')}</Button></span></li>)}</ul></div>}
    {assignments.some((item) => item.person_id === actorPersonId && item.status === 'declined' && !activeRequests.some((request) => request.original_assignment_id === item.id && request.status === 'open')) && <div><h4 className="section-label">{t('opportunities.needReplacement')}</h4><div className="mt-2 flex flex-wrap gap-2">{assignments.filter((item) => item.person_id === actorPersonId && item.status === 'declined' && !activeRequests.some((request) => request.original_assignment_id === item.id && request.status === 'open')).map((item) => <Button key={item.id} variant="secondary" size="sm" onClick={() => requestReplacement.mutate(item)}>{t('opportunities.requestHelp', { position: item.position?.name ?? item.team?.name ?? t('common:fallback.team') })}</Button>)}</div><p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">{t('opportunities.replacementHint')}</p></div>}
    {activeRequests.length > 0 && <div><h4 className="section-label">{t('opportunities.replacementRequests')}</h4><ul className="mt-2 space-y-3">{activeRequests.map((request) => <li key={request.id} className="rounded-xl border border-app-border p-3.5 text-sm"><div className="flex justify-between gap-2"><span>{t(`opportunities.requestStatus.${request.status}`)}</span><span className="flex items-center gap-2">{t('opportunities.offerCount', { count: request.offers.length })}{request.status === 'open' && (request.requester_person_id === actorPersonId || canManage) && <Button variant="ghost" size="sm" onClick={() => cancelReplacement.mutate(request)}>{t('opportunities.cancelRequest')}</Button>}</span></div>{canManage && request.status === 'open' && <div className="mt-2 flex flex-wrap items-center gap-2 sm:flex-nowrap">{candidatePicker(request)}<Button size="sm" onClick={() => issueOffer.mutate(request)}>{t('opportunities.sendOffer')}</Button></div>}<ul className="mt-2 space-y-1">{request.offers.map((offer) => <li key={offer.id} className="surface-inset flex flex-wrap items-center justify-between gap-2 p-2.5"><span>{t(`opportunities.offerStatus.${offer.status}`)}</span><span className="flex gap-1">{actorPersonId === offer.candidate_person_id && offer.status === 'pending' && <><Button size="sm" onClick={() => actOffer.mutate({id:offer.id,version:offer.version,action:'accept'})}>{t('opportunities.acceptOffer')}</Button><Button variant="ghost" size="sm" onClick={() => actOffer.mutate({id:offer.id,version:offer.version,action:'decline'})}>{t('common:actions.decline')}</Button></>}{canManage && ['pending','accepted_awaiting_approval'].includes(offer.status) && <>{!isOwnApproval({ beneficiaryPersonIds: [offer.candidate_person_id] }, actorPersonId) && <Button size="sm" onClick={() => actOffer.mutate({id:offer.id,version:offer.version,action:'approve'})}>{t('opportunities.approve')}</Button>}<Button variant="ghost" size="sm" onClick={() => actOffer.mutate({id:offer.id,version:offer.version,action:'reject'})}>{t('opportunities.reject')}</Button></>}</span></li>)}</ul></li>)}</ul></div>}
    {confirmed.length >= 2 && <div><h4 className="section-label">{t('opportunities.approvedSwap')}</h4><div className="mt-2 flex flex-wrap gap-2"><select className="input" value={swapFirst} onChange={(event) => setSwapFirst(event.target.value)}><option value="">{t('opportunities.firstCommitment')}</option>{confirmed.map((item) => <option key={item.id} value={item.id}>{t('common:format.nameWithRole', { name: item.person?.full_name ?? t('common:fallback.someone'), role: item.position?.name ?? item.team?.name ?? t('common:fallback.team') })}</option>)}</select><select className="input" value={swapSecond} onChange={(event) => setSwapSecond(event.target.value)}><option value="">{t('opportunities.secondCommitment')}</option>{confirmed.map((item) => <option key={item.id} value={item.id}>{t('common:format.nameWithRole', { name: item.person?.full_name ?? t('common:fallback.someone'), role: item.position?.name ?? item.team?.name ?? t('common:fallback.team') })}</option>)}</select><Button variant="secondary" disabled={!swapFirst || !swapSecond || swapFirst === swapSecond} onClick={() => createSwap.mutate()}>{t('opportunities.proposeSwap')}</Button></div>{activeSwaps.map((swap) => <div key={swap.id} className="surface-inset mt-2 flex flex-wrap items-center justify-between gap-2 p-2.5 text-sm"><span>{t('opportunities.swapProgress', { status: t(`opportunities.swapStatus.${swap.status}`), first: swap.first_consented_at ? '✓':'○', second: swap.second_consented_at ? '✓':'○', leader: swap.leader_approved_at ? '✓':'○' })}</span><span className="flex gap-1">{actorPersonId && [swap.first_person_id,swap.second_person_id].includes(actorPersonId) && <Button size="sm" onClick={() => actSwap.mutate({swap,action:'consent'})}>{t('opportunities.consent')}</Button>}{canManage && !isOwnApproval({ beneficiaryPersonIds: [swap.first_person_id, swap.second_person_id] }, actorPersonId) && <Button size="sm" onClick={() => actSwap.mutate({swap,action:'approve'})}>{t('opportunities.approve')}</Button>}<Button variant="ghost" size="sm" onClick={() => actSwap.mutate({swap,action:'cancel'})}>{t('common:actions.cancel')}</Button></span></div>)}</div>}
  </section>;
};
