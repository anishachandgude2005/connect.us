import { useState } from 'react';
import '../styles/Auth.css';
import { apiRequest } from '../api';
import { FamilyCouchIllustration } from '../components/Illustrations';

export default function SignupPage({
  onNavigate,
  onAuthSuccess,
  user,
  changeEmailMode = false,
  onEmailChanged,
  onCancelEmailChange,
}) {
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [email, setEmail] = useState(changeEmailMode ? user?.email || '' : '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const hasMinLength = password.length >= 8;
  const hasLetter = /[A-Za-z]/.test(password);
  const hasNumber = /\d/.test(password);
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (changeEmailMode) {
      setLoading(true);
      try {
        const data = await apiRequest('/auth/change-email', {
          method: 'POST',
          body: JSON.stringify({ email: email.trim() }),
        });
        onEmailChanged(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!fullName.trim()) {
      setError('Full name is required.');
      return;
    }
    if (!hasMinLength || !hasLetter || !hasNumber) {
      setError('Use 8 or more characters, with a letter and a number.');
      return;
    }
    if (!passwordsMatch) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const data = await apiRequest('/auth/signup', {
        method: 'POST',
        body: JSON.stringify({
          full_name: fullName.trim(),
          email: email.trim(),
          password,
          confirm_password: confirmPassword,
        }),
      });
      onAuthSuccess(data, true);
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
          onClick={() =>
            changeEmailMode ? onCancelEmailChange() : onNavigate('landing')
          }
        >
          <span className="brand-name-dark">Connect</span>
          <span className="brand-name-accent">.us</span>
        </button>

        <div className="public-nav-actions">
          {changeEmailMode ? (
            <button
              type="button"
              className="text-link"
              onClick={onCancelEmailChange}
            >
              Back to verification
            </button>
          ) : (
            <>
              <span style={{ color: 'var(--text-secondary)' }}>
                Already part of the family?
              </span>
              <button
                type="button"
                className="text-link"
                onClick={() => onNavigate('login')}
              >
                Log in
              </button>
            </>
          )}
        </div>
      </header>

      <main className="auth-split">
        <div>
          <h1 className="auth-left-title">
            Your family.
            <br />
            A little more connected.
          </h1>
          <p className="auth-left-copy">
            Make space for what matters. Bring your family&apos;s plans, lists
            and everyday moments together in one place.
          </p>
          <FamilyCouchIllustration />
          <p className="auth-left-caption">
            A little organization. A lot of peace of mind.
          </p>
        </div>

        <section className="auth-card">
          <h2 className="auth-card-title">
            {changeEmailMode ? 'Change your email' : 'Create your account'}
          </h2>
          <p className="auth-card-sub">
            {changeEmailMode
              ? 'Your account details and password will stay the same.'
              : 'A more connected family starts here.'}
          </p>

          {error && <div className="alert-box alert-box--error">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="signup-name">
                Full name
              </label>
              <input
                id="signup-name"
                type="text"
                className="form-input"
                placeholder="Enter your full name"
                value={fullName}
                readOnly={changeEmailMode}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="signup-email">
                Email address
              </label>
              <input
                id="signup-email"
                type="email"
                className="form-input"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            {!changeEmailMode && (
              <>
                <div className="form-group">
                  <label className="form-label" htmlFor="signup-password">
                    Password
                  </label>
                  <div className="password-wrap">
                    <input
                      id="signup-password"
                      type={showPassword ? 'text' : 'password'}
                      className="form-input"
                      placeholder="Create a password"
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

                <div className="form-group">
                  <label className="form-label" htmlFor="signup-confirm">
                    Confirm password
                  </label>
                  <input
                    id="signup-confirm"
                    type={showPassword ? 'text' : 'password'}
                    className="form-input"
                    placeholder="Re-enter your password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />

                  <div className="password-rules">
                    <span className={hasMinLength ? 'password-rule--ok' : ''}>
                      {hasMinLength ? '✓' : '•'} 8+ characters
                    </span>
                    <span className={hasLetter ? 'password-rule--ok' : ''}>
                      {hasLetter ? '✓' : '•'} Letter
                    </span>
                    <span className={hasNumber ? 'password-rule--ok' : ''}>
                      {hasNumber ? '✓' : '•'} Number
                    </span>
                    {confirmPassword && (
                      <span className={passwordsMatch ? 'password-rule--ok' : ''}>
                        {passwordsMatch ? '✓ Passwords match' : '• Must match'}
                      </span>
                    )}
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              className="btn-dark-full"
              disabled={loading}
              style={{ marginTop: '6px' }}
            >
              {loading
                ? changeEmailMode
                  ? 'Updating email...'
                  : 'Creating account...'
                : changeEmailMode
                  ? 'Update email and resend code'
                  : 'Create account'}
            </button>
          </form>

          {!changeEmailMode && (
            <>
              <p className="auth-footer-switch">
                Already have an account?{' '}
                <button
                  type="button"
                  className="text-link"
                  onClick={() => onNavigate('login')}
                >
                  Log in
                </button>
              </p>
              <p
                style={{
                  textAlign: 'center',
                  fontSize: '11.5px',
                  color: 'var(--text-muted)',
                  marginTop: '12px',
                  lineHeight: 1.5,
                }}
              >
                By creating an account, you agree to our Terms of Service and Privacy Policy.
              </p>
            </>
          )}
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
