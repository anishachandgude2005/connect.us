import { useRef, useState } from 'react';
import { Link } from 'react-router';
import AuthShell from '../../components/layout/AuthShell';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import { ROUTES } from '../../constants/routes';
import { RESEND_COOLDOWN_SECONDS } from '../../constants/ui';
import { useResendVerificationCode, useVerifyEmail } from '../../hooks/useAuth';
import { useCountdown } from '../../hooks/useCountdown';
import { useDevVerificationCode, useSession } from '../../hooks/useSession';
import { endSession } from '../../services/session';

const CODE_LENGTH = 6;
const EMPTY_DIGITS = Array(CODE_LENGTH).fill('');
const TOO_MANY_REQUESTS = 429;

export default function VerifyEmailPage() {
  const { user } = useSession();
  const devCode = useDevVerificationCode();
  const verify = useVerifyEmail();
  const resend = useResendVerificationCode();
  const cooldown = useCountdown();
  const [digits, setDigits] = useState(EMPTY_DIGITS);
  const [formError, setFormError] = useState('');
  const inputRefs = useRef([]);

  // A 429 is shown as the countdown on the resend button rather than as an error.
  const resendError = resend.error?.status === TOO_MANY_REQUESTS ? '' : resend.error?.message;
  const errorMessage = formError || verify.error?.message || resendError;

  function focusDigit(index) {
    inputRefs.current[Math.min(index, CODE_LENGTH - 1)]?.focus();
  }

  function handleDigitChange(index, value) {
    const clean = value.replace(/\D/g, '');
    if (clean.length > 1) {
      const pasted = clean.slice(0, CODE_LENGTH).split('');
      setDigits([...pasted, ...EMPTY_DIGITS].slice(0, CODE_LENGTH));
      focusDigit(pasted.length);
      return;
    }
    setDigits((current) => current.map((digit, position) => (position === index ? clean : digit)));
    if (clean) focusDigit(index + 1);
  }

  function handleKeyDown(index, event) {
    if (event.key === 'Backspace' && !digits[index] && index > 0) focusDigit(index - 1);
  }

  function handleVerify(event) {
    event.preventDefault();
    const code = digits.join('');
    if (code.length !== CODE_LENGTH) {
      verify.reset();
      setFormError(`Please enter the ${CODE_LENGTH}-digit verification code.`);
      return;
    }
    setFormError('');
    verify.mutate(code);
  }

  function handleResend() {
    setFormError('');
    verify.reset();
    resend.mutate(undefined, {
      onSuccess: () => cooldown.start(RESEND_COOLDOWN_SECONDS),
      onError: (error) => {
        if (error.data?.retry_after) cooldown.start(error.data.retry_after);
      },
    });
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
            We sent a {CODE_LENGTH}-digit verification code to:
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
          {resend.isSuccess && <Alert variant="info">A new {CODE_LENGTH}-digit code has been sent.</Alert>}

          <form onSubmit={handleVerify}>
            <span className="form-label" id="verify-code-label">
              Verification code
            </span>
            <div className="otp-row verify-email-otp-row" role="group" aria-labelledby="verify-code-label">
              {digits.map((digit, index) => (
                <input
                  key={index}
                  ref={(element) => {
                    inputRefs.current[index] = element;
                  }}
                  type="text"
                  inputMode="numeric"
                  autoComplete={index === 0 ? 'one-time-code' : 'off'}
                  maxLength={CODE_LENGTH}
                  className="otp-box verify-email-otp-box"
                  aria-label={`Digit ${index + 1}`}
                  value={digit}
                  onChange={(event) => handleDigitChange(index, event.target.value)}
                  onKeyDown={(event) => handleKeyDown(index, event)}
                />
              ))}
            </div>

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
              disabled={cooldown.secondsLeft > 0}
            >
              {cooldown.secondsLeft > 0 ? `Resend in ${cooldown.secondsLeft}s` : 'Resend code'}
            </Button>
          </p>
        </section>
      </main>
    </AuthShell>
  );
}
