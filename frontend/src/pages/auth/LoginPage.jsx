import { useState } from 'react';
import { Link } from 'react-router';
import AuthShell from '../../components/layout/AuthShell';
import { FamilyCouchIllustration } from '../../components/Illustrations';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import Checkbox from '../../components/ui/Checkbox';
import Input from '../../components/ui/Input';
import PasswordInput from '../../components/ui/PasswordInput';
import { ROUTES } from '../../constants/routes';
import { useLogin } from '../../hooks/useAuth';
import { useFormFields } from '../../hooks/useFormFields';

export default function LoginPage() {
  const login = useLogin();
  const { form, updateField } = useFormFields({ email: '', password: '', remember: true });
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');
  const [showForgotHint, setShowForgotHint] = useState(false);

  function handleSubmit(event) {
    event.preventDefault();
    setFormError('');
    if (!form.email.trim() || !form.password) {
      login.reset();
      setFormError('Please enter your email address and password.');
      return;
    }
    login.mutate({ email: form.email.trim(), password: form.password, remember: form.remember });
  }

  return (
    <AuthShell
      actions={
        <>
          <span className="muted-text">New to Connect.us?</span>
          <Button as={Link} to={ROUTES.signup} variant="text">
            Sign up
          </Button>
        </>
      }
    >
      <main className="auth-split">
        <div>
          <span className="pill-tag">MADE FOR YOUR FAMILY</span>
          <h1 className="auth-left-title">
            Less planning.
            <br />
            More together.
          </h1>
          <p className="auth-left-copy">
            One place for your family&apos;s plans, shared lists and little moments. So you can focus on the big ones.
          </p>
          <FamilyCouchIllustration />
          <p className="auth-left-caption">A little organization. A lot of peace of mind.</p>
        </div>

        <section className="auth-card">
          <h2 className="auth-card-title">Welcome back</h2>
          <p className="auth-card-sub">Your family&apos;s day, a little more in sync.</p>

          <Alert>{formError || login.error?.message}</Alert>
          {showForgotHint && (
            <Alert variant="info">Ask your family admin or create a new account if you forgot your password.</Alert>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <Input
              id="login-email"
              label="Email address"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={updateField('email')}
            />

            <PasswordInput
              shown={showPassword}
              onToggleShown={() => setShowPassword((shown) => !shown)}
              id="login-password"
              label="Password"
              autoComplete="current-password"
              placeholder="Enter your password"
              value={form.password}
              onChange={updateField('password')}
            />

            <div className="auth-row">
              <Checkbox label="Remember me" checked={form.remember} onChange={updateField('remember')} />
              <Button variant="text" onClick={() => setShowForgotHint(true)}>
                Forgot password?
              </Button>
            </div>

            <Button type="submit" size="large" fullWidth loading={login.isPending}>
              {login.isPending ? 'Logging in…' : 'Log in'}
            </Button>
          </form>

          <p className="auth-footer-switch">
            Don&apos;t have an account?{' '}
            <Button as={Link} to={ROUTES.signup} variant="text">
              Sign up
            </Button>
          </p>
        </section>
      </main>
    </AuthShell>
  );
}
