import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import AuthShell from '../../components/layout/AuthShell';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { ROUTES } from '../../constants/routes';
import { useChangeEmail } from '../../hooks/useAuth';
import { useSession } from '../../hooks/useSession';

/** Lets an unverified account fix a mistyped signup email; the server refuses once verified. */
export default function ChangeEmailPage() {
  const navigate = useNavigate();
  const { user } = useSession();
  const changeEmail = useChangeEmail();
  const [email, setEmail] = useState(user?.email ?? '');
  const [formError, setFormError] = useState('');

  function handleSubmit(event) {
    event.preventDefault();
    if (!email.trim()) {
      changeEmail.reset();
      setFormError('Please enter your email address.');
      return;
    }
    setFormError('');
    changeEmail.mutate(email.trim(), { onSuccess: () => navigate(ROUTES.verifyEmail) });
  }

  return (
    <AuthShell
      centered
      showFooter={false}
      actions={
        <Button as={Link} to={ROUTES.verifyEmail} variant="text">
          Back to verification
        </Button>
      }
    >
      <main className="center-page-wrap">
        <section className="center-card">
          <span className="pill-tag">ACCOUNT SETUP</span>
          <h1 className="auth-card-title">Change your email</h1>
          <p className="auth-card-sub">
            Your name and password stay the same. We&apos;ll send a new code to the address you enter.
          </p>

          <Alert>{formError || changeEmail.error?.message}</Alert>

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-group">
              <span className="form-label">Full name</span>
              <p className="readonly-field">{user?.full_name}</p>
            </div>

            <Input
              id="change-email"
              label="Email address"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />

            <Button type="submit" size="large" fullWidth loading={changeEmail.isPending}>
              {changeEmail.isPending ? 'Updating email…' : 'Update email and resend code'}
            </Button>
          </form>
        </section>
      </main>
    </AuthShell>
  );
}
