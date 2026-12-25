import { useState } from 'react';
import { Link } from 'react-router';
import AuthShell from '../../components/layout/AuthShell';
import { FamilyCouchIllustration } from '../../components/Illustrations';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import { ROUTES } from '../../constants/routes';
import { useSignup } from '../../hooks/useAuth';

// Mirrors validate_password in backend/config/auth_utils.py.
const PASSWORD_RULES = [
  { label: '8+ characters', isMet: (password) => password.length >= 8 },
  { label: 'Letter', isMet: (password) => /[A-Za-z]/.test(password) },
  { label: 'Number', isMet: (password) => /\d/.test(password) },
];

function getSignupError({ fullName, email, password, confirmPassword }) {
  if (!fullName.trim()) return 'Full name is required.';
  if (!email.trim()) return 'Email address is required.';
  if (!PASSWORD_RULES.every((rule) => rule.isMet(password))) {
    return 'Use 8 or more characters, with a letter and a number.';
  }
  if (password !== confirmPassword) return 'Passwords do not match.';
  return '';
}

export default function SignupPage() {
  const signup = useSignup();
  const [form, setForm] = useState({ fullName: '', email: '', password: '', confirmPassword: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');

  const passwordsMatch = form.password.length > 0 && form.password === form.confirmPassword;

  function updateField(field) {
    return (event) => setForm((current) => ({ ...current, [field]: event.target.value }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    const error = getSignupError(form);
    setFormError(error);
    if (error) {
      signup.reset();
      return;
    }
    signup.mutate({
      full_name: form.fullName.trim(),
      email: form.email.trim(),
      password: form.password,
      confirm_password: form.confirmPassword,
    });
  }

  return (
    <AuthShell
      actions={
        <>
          <span className="muted-text">Already part of the family?</span>
          <Link to={ROUTES.login} className="text-link">
            Log in
          </Link>
        </>
      }
    >
      <main className="auth-split">
        <div>
          <h1 className="auth-left-title">
            Your family.
            <br />
            A little more connected.
          </h1>
          <p className="auth-left-copy">
            Make space for what matters. Bring your family&apos;s plans, lists and everyday moments together in one
            place.
          </p>
          <FamilyCouchIllustration />
          <p className="auth-left-caption">A little organization. A lot of peace of mind.</p>
        </div>

        <section className="auth-card">
          <h2 className="auth-card-title">Create your account</h2>
          <p className="auth-card-sub">A more connected family starts here.</p>

          <Alert>{formError || signup.error?.message}</Alert>

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-group">
              <label className="form-label" htmlFor="signup-name">
                Full name
              </label>
              <input
                id="signup-name"
                type="text"
                autoComplete="name"
                className="form-input"
                placeholder="Enter your full name"
                value={form.fullName}
                onChange={updateField('fullName')}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="signup-email">
                Email address
              </label>
              <input
                id="signup-email"
                type="email"
                autoComplete="email"
                className="form-input"
                placeholder="you@example.com"
                value={form.email}
                onChange={updateField('email')}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="signup-password">
                Password
              </label>
              <div className="password-wrap">
                <input
                  id="signup-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  className="form-input"
                  placeholder="Create a password"
                  value={form.password}
                  onChange={updateField('password')}
                />
                <button type="button" className="password-toggle" onClick={() => setShowPassword((shown) => !shown)}>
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
                autoComplete="new-password"
                className="form-input"
                placeholder="Re-enter your password"
                value={form.confirmPassword}
                onChange={updateField('confirmPassword')}
              />
              <div className="password-rules">
                {PASSWORD_RULES.map((rule) => {
                  const met = rule.isMet(form.password);
                  return (
                    <span key={rule.label} className={met ? 'password-rule--ok' : ''}>
                      {met ? '✓' : '•'} {rule.label}
                    </span>
                  );
                })}
                {form.confirmPassword && (
                  <span className={passwordsMatch ? 'password-rule--ok' : ''}>
                    {passwordsMatch ? '✓ Passwords match' : '• Must match'}
                  </span>
                )}
              </div>
            </div>

            <Button type="submit" variant="darkFull" loading={signup.isPending}>
              {signup.isPending ? 'Creating account…' : 'Create account'}
            </Button>
          </form>

          <p className="auth-footer-switch">
            Already have an account?{' '}
            <Link to={ROUTES.login} className="text-link">
              Log in
            </Link>
          </p>
          <p className="auth-legal-note">By creating an account, you agree to our Terms of Service and Privacy Policy.</p>
        </section>
      </main>
    </AuthShell>
  );
}
