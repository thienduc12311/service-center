import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { PlanDetail } from '@service-center/shared';
import { Badge, Button, DateTile, IconButton, Menu, MenuItem } from '../ui';
import { Icon } from '../icons';
import { planTone } from '../../lib/format';
import { useFormatters } from '../../i18n';

export interface PlanWorkspaceHeaderProps {
  plan: PlanDetail;
  organizationName: string;
  /** plans.edit on this plan's service type: publish, delete, add the next plan. */
  canManage: boolean;
  /** scheduling.manage somewhere on this plan: send reminders. */
  canNotify: boolean;
  /** Sibling plans of the same service type, for the date arrows. */
  previousPlanId: string | null;
  nextPlanId: string | null;
  creatingNextPlan: boolean;
  onCreateNextPlan: () => void;
  onExportSongBook: () => void;
  /** The song book PDF is being built: the button shows it and ignores clicks. */
  exportingSongBook?: boolean;
  onTogglePublished: () => void;
  onNotify: () => void;
  onDelete: () => void;
  /** Opens "Copy plan"; offered with `canManage`. */
  onCopy?: () => void;
  /** A delete request is in flight: the delete action is disabled so it cannot be sent twice. */
  deleting?: boolean;
}

/** A square nav target sized to match `IconButton size="sm"`, with a hairline ring. */
const NAV_BUTTON =
  'grid size-8 place-items-center text-slate-500 transition hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white';

interface PlanNavLinkProps {
  planId: string | null;
  label: string;
  children: ReactNode;
}

const PlanNavLink = ({ planId, label, children }: PlanNavLinkProps) =>
  planId ? (
    <Link to={`/plans/${planId}`} aria-label={label} title={label} className={NAV_BUTTON}>
      {children}
    </Link>
  ) : (
    <span className={`${NAV_BUTTON} pointer-events-none opacity-30`} aria-hidden="true">
      {children}
    </span>
  );

export const PlanWorkspaceHeader = ({
  plan,
  organizationName,
  canManage,
  canNotify,
  previousPlanId,
  nextPlanId,
  creatingNextPlan,
  onCreateNextPlan,
  onExportSongBook,
  exportingSongBook = false,
  onTogglePublished,
  onNotify,
  onDelete,
  onCopy,
  deleting = false,
}: PlanWorkspaceHeaderProps) => {
  const { t } = useTranslation(['plans', 'common']);
  const format = useFormatters();
  return (
    <header className="space-y-4">
      <Link
        to="/plans"
        className="group inline-flex items-center gap-1 text-sm font-medium text-slate-500 transition hover:text-brand-700 dark:text-slate-400 dark:hover:text-brand-200"
      >
        <Icon name="chevronLeft" className="size-4 transition-transform duration-150 group-hover:-translate-x-0.5" />
        {t('common:nav.plans')}
      </Link>

      <div className="card relative p-5 sm:p-6">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
          <div className="absolute -top-16 -right-16 size-56 rounded-full bg-[radial-gradient(circle,rgb(99_102_241/0.12),transparent_70%)] dark:bg-[radial-gradient(circle,rgb(99_102_241/0.18),transparent_70%)]" />
        </div>
        <div className="relative flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="flex min-w-0 items-start gap-4">
          <DateTile value={plan.service_date} className="hidden sm:flex" />
          <div className="min-w-0">
            <p className="section-label text-brand-600 dark:text-brand-300">{organizationName}</p>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="font-display text-2xl font-bold tracking-tight text-balance text-slate-900 sm:text-[28px] sm:leading-9 dark:text-white">
                {plan.title}
              </h1>
              <Badge tone={planTone[plan.status]}>{t(`common:planStatus.${plan.status}`)}</Badge>
            </div>
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Icon name="calendar" className="size-4 text-slate-400" />
                {format.date(plan.service_date, 'long')}
              </span>
              {plan.location && (
                <span className="inline-flex items-center gap-1.5">
                  <Icon name="mapPin" className="size-4 text-slate-400" />
                  {plan.location}
                </span>
              )}
              {plan.service_type && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100/90 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-white/[0.06] dark:text-slate-300">
                  <Icon name="plans" className="size-3.5 text-slate-400" />
                  {plan.service_type.name}
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex divide-x divide-slate-200 overflow-hidden rounded-xl bg-app-surface shadow-xs ring-1 ring-inset ring-slate-300/90 dark:divide-white/10 dark:bg-slate-900/90 dark:ring-white/[0.12]">
            <PlanNavLink planId={previousPlanId} label={t('header.previousPlan')}>
              <Icon name="chevronLeft" className="size-4" />
            </PlanNavLink>
            <PlanNavLink planId={nextPlanId} label={t('header.nextPlan')}>
              <Icon name="chevronRight" className="size-4" />
            </PlanNavLink>
            {canManage && (
              <button
                type="button"
                onClick={onCreateNextPlan}
                disabled={creatingNextPlan}
                aria-label={t('header.addNextPlan')}
                title={
                  plan.service_type
                    ? t('header.addNextPlanOfType', { serviceType: plan.service_type.name })
                    : t('header.addNextPlan')
                }
                className={`${NAV_BUTTON} cursor-pointer disabled:opacity-30`}
              >
                <Icon name="plus" className="size-4" />
              </button>
            )}
          </div>

          <Button variant="secondary" icon="music" onClick={onExportSongBook} loading={exportingSongBook}>
            <span className="hidden sm:inline">{t('header.exportSongBook')}</span>
            <span className="sr-only sm:hidden">{t('header.exportSongBook')}</span>
          </Button>
          <IconButton
            icon="document"
            label={t('header.printPlan')}
            onClick={() => window.print()}
            className="ring-1 ring-inset ring-slate-300/90 dark:ring-white/[0.12]"
          />
          {(canManage || canNotify) && (
            <Menu label={t('header.actions')}>
              {(close) => (
                <>
                  {canManage && (
                    <MenuItem
                      icon={plan.status === 'published' ? 'close' : 'check'}
                      onClick={() => {
                        onTogglePublished();
                        close();
                      }}
                    >
                      {plan.status === 'published' ? t('header.unpublish') : t('header.publish')}
                    </MenuItem>
                  )}
                  {canNotify && (
                    <MenuItem
                      icon="bell"
                      onClick={() => {
                        onNotify();
                        close();
                      }}
                    >
                      {t('header.sendNotifications')}
                    </MenuItem>
                  )}
                  {canManage && onCopy && (
                    <MenuItem
                      icon="document"
                      onClick={() => {
                        onCopy();
                        close();
                      }}
                    >
                      {t('header.copyPlan')}
                    </MenuItem>
                  )}
                  {canManage && (
                    <MenuItem
                      icon="trash"
                      tone="danger"
                      disabled={deleting}
                      onClick={() => {
                        onDelete();
                        close();
                      }}
                    >
                      {t('header.deletePlan')}
                    </MenuItem>
                  )}
                </>
              )}
            </Menu>
          )}
        </div>
      </div>
      </div>
    </header>
  );
};
