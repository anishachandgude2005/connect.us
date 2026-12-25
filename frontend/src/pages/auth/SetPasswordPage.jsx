import { Link, useSearchParams } from 'react-router';
import AuthShell from '../../components/layout/AuthShell';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import FullPageState, { AppLoadingState } from '../../components/ui/FullPageState';
import { ROUTES, SETUP_TOKEN_PARAM } from '../../constants/routes';
import { useAccountSetup } from '../../hooks/useAuth';
import AccountSetupCodeStep from './AccountSetupCodeStep';
import AccountSetupPasswordStep from './AccountSetupPasswordStep';

const NOT_FOUND = 404;
const MISSING_LINK_MESSAGE = 'This link is incomplete. Open it again from your invitation email.';

/**
 * Opened from the email sent when a family admin adds someone: they verify their email with its code, then set a
 * password. It works whoever this browser is signed in as, as the person may be on a family member's computer.
 */
export default function SetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get(SETUP_TOKEN_PARAM) || '';
  const setupQuery = useAccountSetup(token);

  if (token && setupQuery.isPending) return <AppLoadingState />;
  const linkUnusable = !token || setupQuery.error?.status === NOT_FOUND;
  if (!linkUnusable && setupQuery.isError) {
    return <FullPageState error={setupQuery.error} onRetry={setupQuery.refetch} retrying={setupQuery.isFetching} />;
  }

  const setup = setupQuery.data;
  const Step = setup?.email_verified ? AccountSetupPasswordStep : AccountSetupCodeStep;

  return (
    <AuthShell
      className="verify-email-page"
      showFooter={false}
      actions={
        <Button as={Link} to={ROUTES.login} variant="text">
          Log in
        </Button>
      }
    >
      <main className="center-page-wrap verify-email-wrap">
        <section className="center-card verify-email-card">
          {linkUnusable ? (
            <>
              <span className="pill-tag">ACCOUNT SETUP</span>
              <h1 className="auth-card-title">This link can&apos;t be used</h1>
              <Alert>{token ? setupQuery.error.message : MISSING_LINK_MESSAGE}</Alert>
              <p className="auth-card-sub">Already set your password? Log in instead.</p>
              <Button as={Link} to={ROUTES.login} size="large" fullWidth>
                Go to log in
              </Button>
            </>
          ) : (
            <Step token={token} setup={setup} />
          )}
        </section>
      </main>
    </AuthShell>
  );
}
