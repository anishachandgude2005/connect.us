import { useState } from 'react';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import { VERIFICATION_CODE_LENGTH } from '../../constants/ui';
import { useResendAccountSetupCode, useVerifyAccountSetupEmail } from '../../hooks/useAuth';
import { useResendCooldown } from '../../hooks/useResendCooldown';
import { useDevVerificationCode } from '../../hooks/useSession';
import VerificationCodeInput from './VerificationCodeInput';

/** Step one of a set-password link: the code emailed with it proves the address belongs to them. */
export default function AccountSetupCodeStep({ token, setup }) {
  const devCode = useDevVerificationCode();
  const verify = useVerifyAccountSetupEmail();
  const resend = useResendAccountSetupCode();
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
    verify.mutate({ token, code });
  }

  function handleResend() {
    setFormError('');
    verify.reset();
    resendCooldown.resend(token);
  }

  return (
    <>
      <span className="pill-tag">STEP 1 OF 2</span>
      <h1 className="auth-card-title">Verify your email</h1>
      <p className="auth-card-sub verify-email-sub">
        {setup.family_name ? `You've been added to ${setup.family_name}. ` : ''}
        We sent a {VERIFICATION_CODE_LENGTH}-digit code to:
        <br />
        <strong>{setup.email}</strong>
      </p>

      {devCode && (
        <Alert variant="info">
          Dev verification code: <strong>{devCode}</strong>
        </Alert>
      )}
      <Alert>{errorMessage}</Alert>
      {resend.isSuccess && <Alert variant="info">A new {VERIFICATION_CODE_LENGTH}-digit code has been sent.</Alert>}

      <form onSubmit={handleVerify}>
        <VerificationCodeInput id="setup-code" onChange={setCode} />
        <Button type="submit" size="large" fullWidth loading={verify.isPending}>
          {verify.isPending ? 'Verifying…' : 'Verify email'}
        </Button>
      </form>

      <p className="auth-footer-switch">
        Code expired or didn&apos;t arrive?{' '}
        <Button variant="text" onClick={handleResend} loading={resend.isPending} disabled={resendCooldown.secondsLeft > 0}>
          {resendCooldown.secondsLeft > 0 ? `Resend in ${resendCooldown.secondsLeft}s` : 'Send a new code'}
        </Button>
      </p>
    </>
  );
}
