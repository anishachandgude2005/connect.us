import { useState } from 'react';
import { Link } from 'react-router';
import AuthShell from '../../components/layout/AuthShell';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import { ROUTES } from '../../constants/routes';
import { VERIFICATION_CODE_LENGTH } from '../../constants/ui';
import { useResendVerificationCode, useVerifyEmail } from '../../hooks/useAuth';
import { useResendCooldown } from '../../hooks/useResendCooldown';
import { useDevVerificationCode, useSession } from '../../hooks/useSession';
import { endSession } from '../../services/session';
import VerificationCodeInput from './VerificationCodeInput';

export default function VerifyEmailPage() {
  const { user } = useSession();
  const devCode = useDevVerificationCode();
  const verify = useVerifyEmail();
  const resend = useResendVerificationCode();
  const resendCooldown = useResendCooldown(resend);
  const [code, setCode] = useState('');
  const [formError, setFormError] = useState('');

  const errorMessage = formError || verify.error?.message || resendCooldown.error;

  function handleVerify(event) {
    event.preventDefault();
    if (code.length !== VERIFICATION_CODE_LENGTH) {
      verify.reset();
      setFormError(`Please enter the ${VERIFICATION_CODE_LENGTH}-digit verification code.`);
      return;
    }
    setFormError('');
    verify.mutate(code);
  }

  function handleResend() {
    setFormError('');
    verify.reset();
    resendCooldown.resend();
  }

  return (
    <AuthShell
      className="verify-email-page"
      showFooter={false}
      actions={
        <Button variant="text" onClick={endSession}>
          Log out
        </Button>
      }
    >
      <main className="center-page-wrap verify-email-wrap">
        <section className="center-card verify-email-card">
          <span className="pill-tag">ACCOUNT SETUP</span>
          <h1 className="auth-card-title">Verify Your Email</h1>
          <p className="auth-card-sub verify-email-sub">
            We sent a {VERIFICATION_CODE_LENGTH}-digit verification code to:
            <br />
            <strong>{user?.email}</strong>
          </p>

          <Button as={Link} to={ROUTES.changeEmail} variant="text" className="verify-email-change">
            Wrong email? Change it
          </Button>

          {devCode && (
            <Alert variant="info">
              Dev verification code: <strong>{devCode}</strong>
            </Alert>
          )}
          <Alert>{errorMessage}</Alert>
          {resend.isSuccess && (
            <Alert variant="info">A new {VERIFICATION_CODE_LENGTH}-digit code has been sent.</Alert>
          )}

          <form onSubmit={handleVerify}>
            <VerificationCodeInput id="verify-code" onChange={setCode} />

            <Button type="submit" size="large" fullWidth loading={verify.isPending}>
              {verify.isPending ? 'Verifying…' : 'Verify'}
            </Button>
          </form>

          <p className="auth-footer-switch">
            Didn&apos;t get a code?{' '}
            <Button
              variant="text"
              onClick={handleResend}
              loading={resend.isPending}
              disabled={resendCooldown.secondsLeft > 0}
            >
              {resendCooldown.secondsLeft > 0 ? `Resend in ${resendCooldown.secondsLeft}s` : 'Resend code'}
            </Button>
          </p>
        </section>
      </main>
    </AuthShell>
  );
}
