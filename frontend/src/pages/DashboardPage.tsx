import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { roundedNowIso, useMySchedule, usePlans, useRespondToAssignment } from '../hooks/queries';
import { useAuth } from '../providers/AuthProvider';
import {
  Badge,
  Button,
  DateTile,
  EmptyState,
  ErrorNotice,
  SectionHeader,
  SkeletonList,
  StatCard,
} from '../components/ui';
import { Icon } from '../components/icons';
import { PlanListCard } from '../components/plan/PlanListCard';
import { assignmentTone } from '../lib/format';
import { useFormatters } from '../i18n';

export const DashboardPage = () => {
  const { t } = useTranslation(['home', 'common']);
  const f = useFormatters();
  const { user, canAnywhere } = useAuth();
  const canManage = canAnywhere('plans.edit');
  const [openedAt] = useState(roundedNowIso);
  const upcoming = usePlans({ from: openedAt, per_page: 5, order: 'asc' });
  const mine = useMySchedule();
  const respond = useRespondToAssignment();

  const awaitingReply = (mine.data ?? []).filter((entry) => entry.assignment.status === 'unconfirmed');
  const confirmedCount = (mine.data ?? []).filter((entry) => entry.assignment.status === 'confirmed').length;
  const firstName = user?.profile.full_name?.trim().split(' ')[0];
  const statPlaceholder = '–';

  return (
    <div className="space-y-8">
      <section className="card relative overflow-hidden p-6 sm:p-7">
        <div
          aria-hidden="true"
          className="bg-dot-grid pointer-events-none absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_85%_20%,#000_10%,transparent_72%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-16 size-72 rounded-full bg-[radial-gradient(circle,rgb(99_102_241/0.16),transparent_70%)] dark:bg-[radial-gradient(circle,rgb(99_102_241/0.24),transparent_70%)]"
        />
        <div className="relative flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <div className="min-w-0 max-w-2xl">
            <p className="mb-2.5 inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-brand-700 ring-1 ring-inset ring-brand-200/75 dark:bg-brand-500/15 dark:text-brand-200 dark:ring-brand-400/25">
              <Icon name="calendar" className="size-3" />
              {f.date(openedAt, 'long')}
            </p>
            <h1 className="font-display text-2xl font-bold tracking-[-0.025em] text-balance text-slate-900 sm:text-[32px] sm:leading-10 dark:text-white">
              {firstName ? t('dashboard.greeting', { name: firstName }) : t('dashboard.greetingNoName')}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-pretty text-slate-500 sm:text-[15px] dark:text-slate-400">
              {t('dashboard.subtitle')}
            </p>
          </div>
          {canManage && (
            <Link to="/plans">
              <Button icon="plus" size="md" tabIndex={-1}>
                {t('dashboard.newPlan')}
              </Button>
            </Link>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <StatCard
          label={t('dashboard.upcoming')}
          value={upcoming.data ? upcoming.data.total : statPlaceholder}
          icon="calendar"
          tone="brand"
          to="/plans"
        />
        <StatCard
          label={t('dashboard.waitingOnYou')}
          value={mine.data ? awaitingReply.length : statPlaceholder}
          icon="bell"
          tone={awaitingReply.length > 0 ? 'amber' : 'slate'}
          to="/my-schedule"
        />
        <StatCard
          label={t('common:assignmentStatus.confirmed')}
          value={mine.data ? confirmedCount : statPlaceholder}
          icon="check"
          tone="green"
          to="/my-schedule"
        />
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_22.5rem]">
        <div className="min-w-0 space-y-8">
          {awaitingReply.length > 0 && (
            <section aria-labelledby="dashboard-waiting">
              <SectionHeader id="dashboard-waiting" title={t('dashboard.waitingOnYou')} meta={awaitingReply.length} />
              <ul className="space-y-3">
                {awaitingReply.map((entry) => (
                  <li
                    key={entry.assignment.id}
                    className="card relative flex flex-wrap items-center gap-4 overflow-hidden border-amber-300/80 bg-gradient-to-r from-amber-50/50 via-app-surface to-app-surface p-3.5 pl-4 sm:p-4 sm:pl-5 dark:border-amber-400/30 dark:from-amber-500/[0.08]"
                  >
                    <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-amber-400 dark:bg-amber-400/80" />
                    <DateTile value={entry.plan.service_date} />
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/plans/${entry.plan.id}`}
                        className="font-display font-semibold text-slate-900 transition-colors hover:text-brand-700 hover:underline dark:text-white dark:hover:text-brand-200"
                      >
                        {entry.plan.title}
                      </Link>
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Icon name="clock" className="size-3.5" />
                          {f.time(entry.plan.service_date)}
                        </span>
                        {(entry.team || entry.position) && (
                          <span className="inline-flex items-center gap-1">
                            <Icon name="team" className="size-3.5" />
                            {[entry.position?.name, entry.team?.name].filter(Boolean).join(' · ')}
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex w-full gap-2 sm:w-auto">
                      <Button
                        variant="secondary"
                        className="flex-1 sm:flex-none"
                        loading={respond.isPending}
                        onClick={() => respond.mutate({ id: entry.assignment.id, status: 'declined' })}
                      >
                        {t('common:actions.decline')}
                      </Button>
                      <Button
                        icon="check"
                        className="flex-1 sm:flex-none"
                        loading={respond.isPending}
                        onClick={() => respond.mutate({ id: entry.assignment.id, status: 'confirmed' })}
                      >
                        {t('dashboard.accept')}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="mt-3">
                <ErrorNotice error={respond.error} />
              </div>
            </section>
          )}

          <section aria-labelledby="dashboard-upcoming">
            <SectionHeader
              id="dashboard-upcoming"
              title={t('dashboard.upcoming')}
              action={
                <Link
                  to="/plans"
                  className="group inline-flex items-center gap-0.5 text-sm font-semibold text-brand-600 transition hover:text-brand-700 dark:text-brand-300 dark:hover:text-brand-200"
                >
                  {t('dashboard.allPlans')}
                  <Icon name="chevronRight" className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                </Link>
              }
            />

            {upcoming.isLoading ? (
              <SkeletonList rows={3} />
            ) : upcoming.data?.data.length ? (
              <ul className="space-y-3">
                {upcoming.data.data.map((plan) => (
                  <li key={plan.id}>
                    <PlanListCard plan={plan} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                icon="calendar"
                title={t('dashboard.noUpcomingTitle')}
                description={t('dashboard.noUpcomingDescription')}
                action={
                  canManage ? (
                    <Link to="/plans">
                      <Button icon="plus" tabIndex={-1}>
                        {t('dashboard.createPlan')}
                      </Button>
                    </Link>
                  ) : undefined
                }
              />
            )}
          </section>
        </div>

        <aside aria-labelledby="dashboard-commitments" className="min-w-0">
          <SectionHeader
            id="dashboard-commitments"
            title={t('dashboard.commitments')}
            action={
              <Link
                to="/my-schedule"
                className="group inline-flex items-center gap-0.5 rounded-lg p-1 text-sm font-medium text-brand-600 transition hover:bg-brand-50 hover:text-brand-700 dark:text-brand-300 dark:hover:bg-brand-500/15 dark:hover:text-brand-200"
                aria-label={t('common:nav.mySchedule')}
              >
                <Icon name="chevronRight" className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" />
              </Link>
            }
          />
          {mine.isLoading ? (
            <SkeletonList rows={3} />
          ) : mine.data?.length ? (
            <ul className="card row-list overflow-hidden">
              {mine.data.slice(0, 6).map((entry) => {
                const rehearsal = entry.times.find((time) => time.kind === 'rehearsal');
                return (
                  <li key={entry.assignment.id} className="flex items-start gap-3 px-4 py-3.5 transition-colors hover:bg-slate-50/80 dark:hover:bg-white/[0.03]">
                    <span
                      className="mt-1.5 size-2.5 shrink-0 rounded-full ring-2 ring-white shadow-xs dark:ring-slate-900"
                      style={{ backgroundColor: entry.team?.color ?? '#94a3b8' }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/plans/${entry.plan.id}`}
                        className="block truncate text-sm font-semibold text-slate-900 transition-colors hover:text-brand-700 hover:underline dark:text-white dark:hover:text-brand-200"
                      >
                        {entry.plan.title}
                      </Link>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {f.date(entry.plan.service_date)}
                        {entry.position ? ` · ${entry.position.name}` : ''}
                      </p>
                      {rehearsal && (
                        <p className="mt-1 inline-flex items-center gap-1 rounded-md bg-slate-100/80 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-white/[0.06] dark:text-slate-300">
                          <Icon name="music" className="size-3 text-brand-500" />
                          {t('dashboard.rehearsalAt', { time: f.dateTime(rehearsal.starts_at) })}
                        </p>
                      )}
                    </div>
                    <Badge tone={assignmentTone[entry.assignment.status]}>
                      {t(`common:assignmentStatus.${entry.assignment.status}`)}
                    </Badge>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState icon="schedule" title={t('dashboard.nothingScheduled')} />
          )}
        </aside>
      </div>
    </div>
  );
};
