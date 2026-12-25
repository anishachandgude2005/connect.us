import { useState } from 'react';
import { Link } from 'react-router';
import AuthShell from '../../components/layout/AuthShell';
import { FamilyCouchIllustration } from '../../components/Illustrations';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import { ROUTES } from '../../constants/routes';
import { useLogin } from '../../hooks/useAuth';

export default function LoginPage() {
  const login = useLogin();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');
  const [showForgotHint, setShowForgotHint] = useState(false);

  function handleSubmit(event) {
    event.preventDefault();
    setFormError('');
    if (!email.trim() || !password) {
      login.reset();
      setFormError('Please enter your email address and password.');
      return;
    }
    login.mutate({ email: email.trim(), password, remember });
  }

  return (
    <AuthShell
      actions={
        <>
          <span className="muted-text">New to Connect.us?</span>
          <Link to={ROUTES.signup} className="text-link">
            Sign up
          </Link>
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
            <div className="form-group">
              <label className="form-label" htmlFor="login-email">
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                className="form-input"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="login-password">
                Password
              </label>
              <div className="password-wrap">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  className="form-input"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
                <button type="button" className="password-toggle" onClick={() => setShowPassword((shown) => !shown)}>
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <div className="auth-row">
              <label className="checkbox-label">
                <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} />
                Remember me
              </label>
              <button type="button" className="text-link" onClick={() => setShowForgotHint(true)}>
                Forgot password?
              </button>
            </div>

            <Button type="submit" variant="darkFull" loading={login.isPending}>
              {login.isPending ? 'Logging in…' : 'Log in'}
            </Button>
          </form>

          <p className="auth-footer-switch">
            Don&apos;t have an account?{' '}
            <Link to={ROUTES.signup} className="text-link">
              Sign up
            </Link>
          </p>
        </section>
      </main>
    </AuthShell>
  );
}
