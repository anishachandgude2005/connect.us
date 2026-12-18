import { useState } from 'react';
import '../styles/Auth.css';
import { apiRequest } from '../api';
import { FamilyCouchIllustration } from '../components/Illustrations';

export default function LoginPage({ onNavigate, onAuthSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setInfo('');

    if (!email.trim() || !password) {
      setError('Please enter your email address and password.');
      return;
    }

    setLoading(true);
    try {
      const data = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password }),
      });
      onAuthSuccess(data, rememberMe);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="public-shell">
      <header className="public-topbar">
        <button
          type="button"
          className="public-brand"
          onClick={() => onNavigate('landing')}
        >
          <span className="brand-name-dark">Connect</span>
          <span className="brand-name-accent">.us</span>
        </button>

        <div className="public-nav-actions">
          <span style={{ color: 'var(--text-secondary)' }}>
            New to Connect.us?
          </span>
          <button
            type="button"
            className="text-link"
            onClick={() => onNavigate('signup')}
          >
            Sign up
          </button>
        </div>
      </header>

      <main className="auth-split">
        <div>
          <span className="pill-tag">MADE FOR YOUR FAMILY</span>
          <h1 className="auth-left-title">
            Less planning.
            <br />
            More together.
          </h1>
          <p className="auth-left-copy">
            One place for your family&apos;s plans, shared lists and little
            moments. So you can focus on the big ones.
          </p>
          <FamilyCouchIllustration />
          <p className="auth-left-caption">
            A little organization. A lot of peace of mind.
          </p>
        </div>

        <section className="auth-card">
          <h2 className="auth-card-title">Welcome back</h2>
          <p className="auth-card-sub">
            Your family&apos;s day, a little more in sync.
          </p>

          {error && <div className="alert-box alert-box--error">{error}</div>}
          {info && <div className="alert-box alert-box--info">{info}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="login-email">
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                className="form-input"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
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
                  className="form-input"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <div className="auth-row">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                Remember me
              </label>
              <button
                type="button"
                className="text-link"
                onClick={() =>
                  setInfo('Ask your family admin or create a new account if you forgot your password.')
                }
              >
                Forgot password?
              </button>
            </div>

            <button type="submit" className="btn-dark-full" disabled={loading}>
              {loading ? 'Logging in...' : 'Log in'}
            </button>
          </form>

          <p className="auth-footer-switch">
            Don&apos;t have an account?{' '}
            <button
              type="button"
              className="text-link"
              onClick={() => onNavigate('signup')}
            >
              Sign up
            </button>
          </p>
        </section>
      </main>

      <footer className="public-footer">
        <span>© 2026 Connect.us. Made for life together.</span>
        <div className="public-footer-links">
          <span>Privacy</span>
          <span>Terms</span>
          <span>Help</span>
        </div>
      </footer>
    </div>
  );
}
