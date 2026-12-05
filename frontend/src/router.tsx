import { lazy, Suspense, type ComponentType, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppShell } from './components/AppShell';
import { Loading } from './components/ui';
import { useAuth } from './providers/AuthProvider';

/**
 * Route-level code splitting: each screen (and its heavy dependencies like
 * @dnd-kit, chart editor, PDF export, or settings panels) is loaded on demand
 * rather than bundled into the initial entry chunk.
 */
const lazyNamed = <T extends Record<string, unknown>, K extends keyof T>(
  load: () => Promise<T>,
  exportName: K,
) =>
  lazy(async () => {
    const mod = await load();
    return { default: mod[exportName] as ComponentType };
  });

const lazyPage = (element: ReactNode) => (
  <Suspense fallback={<Loading />}>{element}</Suspense>
);

const LoginPage = lazyNamed(() => import('./pages/LoginPage'), 'LoginPage');
const AuthCallbackPage = lazyNamed(() => import('./pages/AuthCallbackPage'), 'AuthCallbackPage');
const ForgotPasswordPage = lazyNamed(() => import('./pages/ForgotPasswordPage'), 'ForgotPasswordPage');
const ResetPasswordPage = lazyNamed(() => import('./pages/ResetPasswordPage'), 'ResetPasswordPage');
const AcceptInvitePage = lazyNamed(() => import('./pages/AcceptInvitePage'), 'AcceptInvitePage');
const RespondAssignmentPage = lazyNamed(() => import('./pages/RespondAssignmentPage'), 'RespondAssignmentPage');
const OnboardingPage = lazyNamed(() => import('./pages/OnboardingPage'), 'OnboardingPage');
const DashboardPage = lazyNamed(() => import('./pages/DashboardPage'), 'DashboardPage');
const CalendarPage = lazyNamed(() => import('./pages/CalendarPage'), 'CalendarPage');
const PlansPage = lazyNamed(() => import('./pages/PlansPage'), 'PlansPage');
const PlanDetailPage = lazyNamed(() => import('./pages/PlanDetailPage'), 'PlanDetailPage');
const LivePage = lazyNamed(() => import('./pages/LivePage'), 'LivePage');
const ServiceTypeWizardPage = lazyNamed(() => import('./pages/ServiceTypeWizardPage'), 'ServiceTypeWizardPage');
const ImportsPage = lazyNamed(() => import('./pages/ImportsPage'), 'ImportsPage');
const SongsPage = lazyNamed(() => import('./pages/SongsPage'), 'SongsPage');
const SongDetailPage = lazyNamed(() => import('./pages/SongDetailPage'), 'SongDetailPage');
const ChartEditorPage = lazyNamed(() => import('./pages/ChartEditorPage'), 'ChartEditorPage');
const TeamsPage = lazyNamed(() => import('./pages/TeamsPage'), 'TeamsPage');
const PeoplePage = lazyNamed(() => import('./pages/PeoplePage'), 'PeoplePage');
const PersonPage = lazyNamed(() => import('./pages/PersonPage'), 'PersonPage');
const MySchedulePage = lazyNamed(() => import('./pages/MySchedulePage'), 'MySchedulePage');
const MessagesPage = lazyNamed(() => import('./pages/MessagesPage'), 'MessagesPage');
const MessageDetailPage = lazyNamed(() => import('./pages/MessagesPage'), 'MessageDetailPage');
const NotificationsPage = lazyNamed(() => import('./pages/NotificationsPage'), 'NotificationsPage');
const ChatPage = lazyNamed(() => import('./pages/ChatPage'), 'ChatPage');
const SettingsPage = lazyNamed(() => import('./pages/SettingsPage'), 'SettingsPage');
const BlockoutSeriesPage = lazyNamed(() => import('./pages/BlockoutSeriesPage'), 'BlockoutSeriesPage');
const HelpPage = lazyNamed(() => import('./pages/HelpPage'), 'HelpPage');
const StaffingMatrixPage = lazyNamed(() => import('./pages/StaffingMatrixPage'), 'StaffingMatrixPage');
const StaffingProposalsPage = lazyNamed(() => import('./pages/StaffingProposalsPage'), 'StaffingProposalsPage');
const ReleaseReviewPage = lazyNamed(() => import('./pages/ReleaseReviewPage'), 'ReleaseReviewPage');
const PlanTemplatesPage = lazyNamed(() => import('./pages/PlanTemplatesPage'), 'PlanTemplatesPage');
const GeneratePlansPage = lazyNamed(() => import('./pages/GeneratePlansPage'), 'GeneratePlansPage');
const ReschedulePlansPage = lazyNamed(() => import('./pages/ReschedulePlansPage'), 'ReschedulePlansPage');
const MediaLibraryPage = lazyNamed(() => import('./pages/MediaPage'), 'MediaLibraryPage');
const MediaDetailPage = lazyNamed(() => import('./pages/MediaPage'), 'MediaDetailPage');
const ReportsPage = lazyNamed(() => import('./pages/ReportsPage'), 'ReportsPage');
const PrivacyPolicyPage = lazyNamed(() => import('./pages/LegalPages'), 'PrivacyPolicyPage');
const SupportPage = lazyNamed(() => import('./pages/LegalPages'), 'SupportPage');
const PublicPlanPage = lazy(async () => {
  const mod = await import('./pages/PublicPlanPage');
  return { default: mod.PublicPlanPage };
});

/**
 * Gate for every authenticated route. Anyone signed in but not yet in an
 * organization is sent to onboarding rather than an empty dashboard.
 */
const RequireAuth = () => {
  const { t } = useTranslation();
  const { session, user, organizationId, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Loading label={t('states.signingIn')} />;
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user && !organizationId && location.pathname !== '/welcome') {
    return <Navigate to="/welcome" replace />;
  }
  return <Outlet />;
};

const RequirePeopleOwner = () => {
  const { role } = useAuth();
  return role === 'owner' ? lazyPage(<PersonPage />) : <Navigate to="/people" replace />;
};

export const router = createBrowserRouter([
  { path: '/login', element: lazyPage(<LoginPage />) },
  // Social sign-in: every Google redirect (sign in or connect) returns here.
  { path: '/auth/callback', element: lazyPage(<AuthCallbackPage />) },
  // Password reset: the email's link lands on /reset-password with a recovery session.
  { path: '/forgot-password', element: lazyPage(<ForgotPasswordPage />) },
  { path: '/reset-password', element: lazyPage(<ResetPasswordPage />) },
  { path: '/accept-invite', element: lazyPage(<AcceptInvitePage />) },
  { path: '/respond', element: lazyPage(<RespondAssignmentPage />) },
  // F16: anonymous public projections (no session needed).
  { path: '/p/:slug', element: lazyPage(<PublicPlanPage kind="plan" />) },
  { path: '/s/:slug', element: lazyPage(<PublicPlanPage kind="set-list" />) },
  // Public: the App Store's Privacy Policy and Support URLs.
  { path: '/privacy', element: lazyPage(<PrivacyPolicyPage />) },
  { path: '/support', element: lazyPage(<SupportPage />) },
  {
    element: <RequireAuth />,
    children: [
      { path: '/welcome', element: lazyPage(<OnboardingPage />) },
      // The chart editor is its own full-height workspace: the split screen
      // needs the whole viewport, so it sits outside the app shell.
      {
        path: '/songs/:songId/arrangements/:arrangementId/chart',
        element: lazyPage(<ChartEditorPage />),
      },
      {
        element: <AppShell />,
        children: [
          { path: '/', element: lazyPage(<DashboardPage />) },
          { path: '/calendar', element: lazyPage(<CalendarPage />) },
          { path: '/reports', element: lazyPage(<ReportsPage />) },
          { path: '/plans', element: lazyPage(<PlansPage />) },
          { path: '/plans/matrix', element: lazyPage(<StaffingMatrixPage />) },
          { path: '/plans/proposals', element: lazyPage(<StaffingProposalsPage />) },
          { path: '/plans/releases', element: lazyPage(<ReleaseReviewPage />) },
          { path: '/plans/templates', element: lazyPage(<PlanTemplatesPage />) },
          { path: '/plans/generate', element: lazyPage(<GeneratePlansPage />) },
          { path: '/plans/reschedule', element: lazyPage(<ReschedulePlansPage />) },
          { path: '/plans/:planId', element: lazyPage(<PlanDetailPage />) },
          { path: '/plans/:planId/live', element: lazyPage(<LivePage />) },
          { path: '/service-types/new', element: lazyPage(<ServiceTypeWizardPage />) },
          { path: '/songs', element: lazyPage(<SongsPage />) },
          { path: '/imports', element: lazyPage(<ImportsPage />) },
          { path: '/songs/:songId', element: lazyPage(<SongDetailPage />) },
          // Song books are switched off for now; old links land on the song library.
          { path: '/songbooks/*', element: <Navigate to="/songs" replace /> },
          { path: '/media', element: lazyPage(<MediaLibraryPage />) },
          { path: '/media/:mediaId', element: lazyPage(<MediaDetailPage />) },
          { path: '/teams', element: lazyPage(<TeamsPage />) },
          { path: '/people', element: lazyPage(<PeoplePage />) },
          { path: '/people/new', element: <RequirePeopleOwner /> },
          { path: '/people/:personId', element: <RequirePeopleOwner /> },
          { path: '/my-schedule', element: lazyPage(<MySchedulePage />) },
          { path: '/messages', element: lazyPage(<MessagesPage />) },
          { path: '/messages/:messageId', element: lazyPage(<MessageDetailPage />) },
          { path: '/chat', element: lazyPage(<ChatPage />) },
          { path: '/chat/:conversationId', element: lazyPage(<ChatPage />) },
          { path: '/notifications', element: lazyPage(<NotificationsPage />) },
          { path: '/settings', element: lazyPage(<SettingsPage />) },
          { path: '/settings/blockouts/:seriesId', element: lazyPage(<BlockoutSeriesPage />) },
          { path: '/help/:delegationId', element: lazyPage(<HelpPage />) },
          { path: '*', element: <Navigate to="/" replace /> },
        ],
      },
    ],
  },
]);
