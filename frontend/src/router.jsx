import { Navigate, createBrowserRouter } from 'react-router';
import AppLayout from './components/layout/AppLayout';
import SessionGate from './components/routing/SessionGate';
import { AppLoadingState } from './components/ui/FullPageState';
import { ROUTES } from './constants/routes';
import { SESSION_STAGE } from './utils/session';

// Each page is its own chunk, fetched the first time its route matches.
function lazyPage(load) {
  return async () => ({ Component: (await load()).default });
}

export const router = createBrowserRouter([
  {
    // Shown while the first page's chunk downloads on a cold start.
    HydrateFallback: AppLoadingState,
    children: [
      {
        element: <SessionGate allow={[SESSION_STAGE.guest]} />,
        children: [
          { path: ROUTES.landing, lazy: lazyPage(() => import('./pages/LandingPage')) },
          { path: ROUTES.login, lazy: lazyPage(() => import('./pages/auth/LoginPage')) },
          { path: ROUTES.signup, lazy: lazyPage(() => import('./pages/auth/SignupPage')) },
        ],
      },
      {
        element: <SessionGate allow={[SESSION_STAGE.unverified]} />,
        children: [
          { path: ROUTES.verifyEmail, lazy: lazyPage(() => import('./pages/auth/VerifyEmailPage')) },
          { path: ROUTES.changeEmail, lazy: lazyPage(() => import('./pages/auth/ChangeEmailPage')) },
        ],
      },
      {
        element: <SessionGate allow={[SESSION_STAGE.noFamily]} />,
        children: [{ path: ROUTES.familySetup, lazy: lazyPage(() => import('./pages/auth/FamilySetupPage')) }],
      },
      {
        element: <SessionGate allow={[SESSION_STAGE.member]} />,
        children: [
          {
            element: <AppLayout />,
            children: [
              { path: ROUTES.dashboard, lazy: lazyPage(() => import('./pages/dashboard/DashboardPage')) },
              { path: ROUTES.members, lazy: lazyPage(() => import('./pages/members/MembersPage')) },
              { path: ROUTES.emergency, lazy: lazyPage(() => import('./pages/emergency/EmergencyPage')) },
              { path: ROUTES.documents, lazy: lazyPage(() => import('./pages/documents/DocumentsPage')) },
              { path: ROUTES.appliances, lazy: lazyPage(() => import('./pages/appliances/AppliancesPage')) },
              { path: ROUTES.applianceDetail, lazy: lazyPage(() => import('./pages/appliances/ApplianceDetailPage')) },
              { path: ROUTES.purchases, lazy: lazyPage(() => import('./pages/purchases/PurchasesPage')) },
              { path: ROUTES.tasks, lazy: lazyPage(() => import('./pages/tasks/TasksPage')) },
              { path: ROUTES.calendar, lazy: lazyPage(() => import('./pages/calendar/CalendarPage')) },
              { path: ROUTES.profile, lazy: lazyPage(() => import('./pages/profile/ProfilePage')) },
            ],
          },
        ],
      },
      // Outside the session gates: the person setting up their account may open the link in a browser where
      // someone else is signed in.
      { path: ROUTES.setPassword, lazy: lazyPage(() => import('./pages/auth/SetPasswordPage')) },
      { path: '*', element: <Navigate to={ROUTES.landing} replace /> },
    ],
  },
]);
