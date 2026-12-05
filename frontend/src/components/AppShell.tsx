import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TranslationKey } from '@service-center/shared';
import { useAuth } from '../providers/AuthProvider';
import { Avatar, IconButton, Select } from './ui';
import { BrandMark } from './AuthLayout';
import { Icon, type IconName } from './icons';
import { GlobalSearch } from './GlobalSearch';
import { useTheme } from '../providers/ThemeProvider';
import { LocaleSwitcher } from '../i18n';
import { PlatformAccessBanner } from './church/PlatformAccessBanner';
import { StorageWarningBanner } from './church/StorageUsage';
import { usePopupMenu } from '../hooks/usePopupMenu';
import { AccountMenuButton } from './AccountMenuButton';
import { NotificationBell } from './NotificationBell';
import { AddPasswordPrompt } from './auth/AddPasswordPrompt';

type NavLabelKey = Extract<TranslationKey<'common'>, `nav.${string}`>;
type NavGroupKey = Extract<TranslationKey<'common'>, `nav.groups.${string}`>;

/** One entry of the main navigation; `label` is a common `nav.*` key. */
interface NavItem {
  to: string;
  label: NavLabelKey;
  icon: IconName;
  end?: boolean;
  leadersOnly?: boolean;
}

/** A titled block of navigation entries in the sidebar. */
interface NavGroup {
  label: NavGroupKey;
  items: readonly NavItem[];
}

const NAV_GROUPS: readonly NavGroup[] = [
  {
    label: 'nav.groups.overview',
    items: [
      { to: '/', label: 'nav.dashboard', icon: 'home', end: true },
      { to: '/my-schedule', label: 'nav.mySchedule', icon: 'schedule' },
      { to: '/calendar', label: 'nav.calendar', icon: 'calendar' },
    ],
  },
  {
    label: 'nav.groups.planning',
    items: [
      { to: '/plans', label: 'nav.plans', icon: 'plans' },
      { to: '/songs', label: 'nav.songs', icon: 'music' },
      { to: '/media', label: 'nav.media', icon: 'media' },
    ],
  },
  {
    label: 'nav.groups.people',
    items: [
      { to: '/teams', label: 'nav.teams', icon: 'team' },
      { to: '/people', label: 'nav.people', icon: 'people' },
    ],
  },
  {
    label: 'nav.groups.communication',
    items: [
      { to: '/chat', label: 'nav.chat', icon: 'chat' },
      { to: '/messages', label: 'nav.messages', icon: 'mail' },
    ],
  },
  {
    label: 'nav.groups.insights',
    // F16: leaders only (the reports API decides each report's access).
    items: [{ to: '/reports', label: 'nav.reports', icon: 'chart', leadersOnly: true }],
  },
];

const ROUTE_TITLES: readonly { prefix: string; exact?: boolean; label: NavLabelKey }[] = [
  { prefix: '/', exact: true, label: 'nav.dashboard' },
  { prefix: '/my-schedule', label: 'nav.mySchedule' },
  { prefix: '/calendar', label: 'nav.calendar' },
  { prefix: '/plans', label: 'nav.plans' },
  { prefix: '/songs', label: 'nav.songs' },
  { prefix: '/songbooks', label: 'nav.songbooks' },
  { prefix: '/media', label: 'nav.media' },
  { prefix: '/teams', label: 'nav.teams' },
  { prefix: '/people', label: 'nav.people' },
  { prefix: '/chat', label: 'nav.chat' },
  { prefix: '/messages', label: 'nav.messages' },
  { prefix: '/reports', label: 'nav.reports' },
  { prefix: '/notifications', label: 'nav.notifications' },
  { prefix: '/settings', label: 'nav.settings' },
  { prefix: '/help', label: 'nav.help' },
];

const currentSectionLabel = (pathname: string): NavLabelKey | null => {
  for (const entry of ROUTE_TITLES) {
    if (entry.exact ? pathname === entry.prefix : pathname === entry.prefix || pathname.startsWith(`${entry.prefix}/`)) {
      return entry.label;
    }
  }
  return null;
};

const navLinkClass = ({ isActive }: { isActive: boolean }): string =>
  `group relative flex items-center gap-3 rounded-xl px-3 py-2 text-[13.5px] font-medium outline-none transition-all duration-150
   focus-visible:ring-2 focus-visible:ring-brand-500 ${
     isActive
       ? 'bg-brand-50/95 text-brand-700 shadow-[inset_0_0_0_1px_var(--app-brand-100)] dark:bg-brand-500/[0.15] dark:text-brand-100 dark:shadow-[inset_0_0_0_1px_rgb(129_140_248/0.22)]'
       : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.05] dark:hover:text-slate-100'
   }`;

interface SidebarContentProps {
  leader: boolean;
  onNavigate?: () => void;
}

/** The sidebar body, shared by the desktop rail and the small-screen drawer. */
const SidebarContent = ({ leader, onNavigate }: SidebarContentProps) => {
  const { t } = useTranslation(['home', 'common']);
  const { user, organizationId, switchOrganization } = useAuth();
  const navigate = useNavigate();
  const organization = user?.memberships.find((m) => m.organization.id === organizationId)?.organization;

  return (
    <div className="flex h-full flex-col">
      {/* In the drawer, leave room for its close button. */}
      <div className={`flex h-16 shrink-0 items-center border-b border-app-border/70 pl-4 ${onNavigate ? 'pr-14' : 'pr-4'}`}>
        <button
          onClick={() => {
            navigate('/');
            onNavigate?.();
          }}
          className="group flex min-w-0 cursor-pointer items-center gap-3 rounded-xl py-1 text-left transition focus-visible:outline-2 focus-visible:outline-brand-500"
          aria-label={t('shell.homeLabel')}
        >
          {organization?.logo_url ? (
            <img
              src={organization.logo_url}
              alt=""
              className="size-9 shrink-0 rounded-xl object-cover shadow-xs ring-1 ring-slate-200 dark:ring-white/15"
            />
          ) : (
            <BrandMark size="sm" />
          )}
          <span className="min-w-0">
            <span className="block truncate font-display text-sm font-bold tracking-tight text-slate-900 transition-colors group-hover:text-brand-700 dark:text-white dark:group-hover:text-brand-200">
              {organization?.name ?? t('common:app.name')}
            </span>
            <span className="block truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">{t('common:app.name')}</span>
          </span>
        </button>
      </div>

      {user && user.memberships.length > 1 && (
        <div className="border-b border-app-border/60 px-3.5 py-2.5">
          <Select
            aria-label={t('common:nav.switchOrganization')}
            size="sm"
            value={organizationId ?? ''}
            onChange={switchOrganization}
            options={user.memberships.map((m) => ({ value: m.organization.id, label: m.organization.name }))}
          />
        </div>
      )}

      <nav aria-label={t('common:nav.mainNavigation')} className="scrollbar-thin flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {NAV_GROUPS.map((group) => {
          const items = group.items.filter((item) => !item.leadersOnly || leader);
          if (!items.length) return null;
          return (
            <div key={group.label}>
              <p className="mb-1.5 px-3 text-[10.5px] font-bold uppercase tracking-[0.1em] text-slate-400 dark:text-slate-500">
                {t(`common:${group.label}`)}
              </p>
              <ul className="space-y-0.5">
                {items.map((item) => (
                  <li key={item.to}>
                    <NavLink to={item.to} end={item.end} onClick={onNavigate} className={navLinkClass}>
                      {({ isActive }) => (
                        <>
                          {isActive && (
                            <span
                              aria-hidden="true"
                              className="absolute top-2 bottom-2 left-0 w-[3px] rounded-r-full bg-brand-600 dark:bg-brand-400"
                            />
                          )}
                          <Icon
                            name={item.icon}
                            className={`size-[18px] transition-colors ${
                              isActive
                                ? 'text-brand-600 dark:text-brand-300'
                                : 'text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-200'
                            }`}
                          />
                          <span className="truncate">{t(`common:${item.label}`)}</span>
                        </>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="shrink-0 border-t border-app-border/80 p-3">
        <NavLink to="/settings" onClick={onNavigate} className={navLinkClass}>
          {({ isActive }) => (
            <>
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-2 bottom-2 left-0 w-[3px] rounded-r-full bg-brand-600 dark:bg-brand-400"
                />
              )}
              <Icon
                name="settings"
                className={`size-[18px] transition-colors ${
                  isActive
                    ? 'text-brand-600 dark:text-brand-300'
                    : 'text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-200'
                }`}
              />
              {t('common:nav.settings')}
            </>
          )}
        </NavLink>
      </div>
    </div>
  );
};

export const AppShell = () => {
  const { t } = useTranslation(['home', 'common']);
  const { user, organizationId, role, signOut, canAnywhere } = useAuth();
  const leader = canAnywhere('scheduling.manage') || canAnywhere('plans.edit') || canAnywhere('songs.manage');
  const accountMenu = usePopupMenu();
  const closeAccountMenu = accountMenu.close;
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { resolved, setMode } = useTheme();
  const location = useLocation();
  const organization = user?.memberships.find((m) => m.organization.id === organizationId)?.organization;
  const sectionKey = currentSectionLabel(location.pathname);

  // Route changes, including back/forward, dismiss both navigation popups.
  useEffect(() => {
    setDrawerOpen(false);
    closeAccountMenu();
  }, [location.pathname, closeAccountMenu]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  return (
    <div className="min-h-full lg:pl-64">
      {/* Desktop rail */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-app-border bg-app-surface/95 backdrop-blur-xl print:hidden lg:block">
        <SidebarContent leader={leader} />
      </aside>

      {/* Small-screen drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden print:hidden">
          <button
            type="button"
            aria-label={t('common:nav.closeNavigation')}
            className="animate-fade-in absolute inset-0 bg-slate-950/55 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="animate-slide-in-left absolute inset-y-0 left-0 w-72 max-w-[85vw] border-r border-app-border bg-app-surface shadow-2xl">
            <IconButton
              icon="close"
              label={t('common:nav.closeNavigation')}
              onClick={() => setDrawerOpen(false)}
              className="absolute top-3.5 right-3 z-10"
            />
            <SidebarContent leader={leader} onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-h-dvh flex-col">
        <header className="sticky top-0 z-20 border-b border-app-border/80 bg-app-canvas/85 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-7xl items-center gap-2.5 px-4 sm:px-6 lg:px-8">
            <IconButton
              icon="menu"
              label={t('common:nav.openNavigation')}
              onClick={() => setDrawerOpen(true)}
              className="-ml-1.5 lg:hidden"
            />
            <span className="truncate font-display text-sm font-bold text-slate-900 lg:hidden dark:text-white">
              {organization?.name ?? t('common:app.name')}
            </span>

            {sectionKey && (
              <div className="hidden min-w-0 items-center gap-2 lg:flex">
                <span className="truncate text-sm font-medium text-slate-500 dark:text-slate-400">
                  {t(`common:${sectionKey}`)}
                </span>
              </div>
            )}

            <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
              {organizationId && <GlobalSearch />}
              {organizationId && <NotificationBell />}
              <IconButton
                icon={resolved === 'dark' ? 'sun' : 'moon'}
                label={resolved === 'dark' ? t('shell.switchToLight') : t('shell.switchToDark')}
                onClick={() => setMode(resolved === 'dark' ? 'light' : 'dark')}
              />
              <LocaleSwitcher />

              <span className="mx-1.5 hidden h-5 w-px bg-app-border sm:block" aria-hidden="true" />

              <div {...accountMenu.rootProps} className="relative">
                <AccountMenuButton
                  label={t('shell.accountMenu')}
                  name={user?.profile.full_name ?? user?.profile.email}
                  avatarUrl={user?.profile.avatar_url}
                  ref={accountMenu.triggerRef}
                  id={accountMenu.triggerId}
                  menuId={accountMenu.menuId}
                  expanded={accountMenu.open}
                  onToggle={accountMenu.toggle}
                />

                {accountMenu.open && (
                  <div
                    {...accountMenu.menuProps}
                    role="menu"
                    className="popover-surface animate-pop-in absolute right-0 z-50 mt-2 w-64 overflow-hidden p-1.5 text-sm"
                  >
                    <div className="flex items-center gap-3 rounded-xl bg-slate-50/80 px-3 py-3 dark:bg-white/[0.03]">
                      <Avatar name={user?.profile.full_name ?? user?.profile.email} url={user?.profile.avatar_url} />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900 dark:text-slate-100">
                          {user?.profile.full_name ?? t('shell.signedIn')}
                        </p>
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">{user?.profile.email}</p>
                        {role && (
                          <span className="mt-1.5 inline-block rounded-full bg-brand-50 px-2 py-0.5 text-[10.5px] font-semibold text-brand-700 ring-1 ring-inset ring-brand-200/80 dark:bg-brand-500/15 dark:text-brand-200 dark:ring-brand-400/25">
                            {t(`common:roles.${role}`)}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="my-1.5 h-px bg-app-border" />
                    <NavLink
                      to="/settings"
                      role="menuitem"
                      tabIndex={-1}
                      onClick={() => closeAccountMenu(true)}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/[0.07] dark:focus-visible:bg-white/[0.07]"
                    >
                      <Icon name="settings" className="size-4 opacity-75" />
                      {t('common:nav.settings')}
                    </NavLink>
                    <button
                      type="button"
                      role="menuitem"
                      tabIndex={-1}
                      onClick={() => {
                        closeAccountMenu(true);
                        void signOut();
                      }}
                      className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left font-medium text-rose-600 transition-colors hover:bg-rose-50 focus-visible:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/12 dark:focus-visible:bg-rose-500/12"
                    >
                      <Icon name="signOut" className="size-4 opacity-80" />
                      {t('common:actions.signOut')}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <PlatformAccessBanner />
          <StorageWarningBanner />
          <AddPasswordPrompt className="mb-6" />
          <Outlet />
        </main>

        <footer className="border-t border-app-border/60 px-4 py-5 text-center text-xs text-slate-400 sm:px-6 lg:px-8 dark:text-slate-500">
          {t('shell.footer')}
        </footer>
      </div>
    </div>
  );
};
