import { Navigate, Outlet } from 'react-router';
import FullPageState, { AppLoadingState } from '../ui/FullPageState';
import { useSession } from '../../hooks/useSession';
import { HOME_PATH_BY_STAGE, getSessionStage } from '../../utils/session';

/**
 * Renders child routes only for the session stages in `allow`; anyone else is sent to their stage's home.
 * Because every stage change (login, verify, join, logout) updates the session, redirects follow automatically.
 */
export default function SessionGate({ allow }) {
  const { user, isLoading, error, retry } = useSession();

  if (isLoading) return <AppLoadingState />;
  if (error) return <FullPageState error={error} onRetry={retry} />;

  const stage = getSessionStage(user);
  if (!allow.includes(stage)) return <Navigate to={HOME_PATH_BY_STAGE[stage]} replace />;

  return <Outlet />;
}
