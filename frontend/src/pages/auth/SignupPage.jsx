import { useState } from 'react';
import { Link } from 'react-router';
import AuthShell from '../../components/layout/AuthShell';
import { FamilyCouchIllustration } from '../../components/Illustrations';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import PasswordInput from '../../components/ui/PasswordInput';
import { ROUTES } from '../../constants/routes';
import { useSignup } from '../../hooks/useAuth';
import { useFormFields } from '../../hooks/useFormFields';
import { getNewPasswordError } from '../../utils/password';
import PasswordRules from './PasswordRules';

function getSignupError({ fullName, email, password, confirmPassword }) {
  if (!fullName.trim()) return 'Full name is required.';
  if (!email.trim()) return 'Email address is required.';
  return getNewPasswordError(password, confirmPassword);
}

export default function SignupPage() {
  const signup = useSignup();
  const { form, updateField } = useFormFields({ fullName: '', email: '', password: '', confirmPassword: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');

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
          <Button as={Link} to={ROUTES.login} variant="text">
            Log in
          </Button>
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
            <Input
              id="signup-name"
              label="Full name"
              type="text"
              autoComplete="name"
              placeholder="Enter your full name"
              value={form.fullName}
              onChange={updateField('fullName')}
            />

            <Input
              id="signup-email"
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
              id="signup-password"
              label="Password"
              autoComplete="new-password"
              placeholder="Create a password"
              value={form.password}
              onChange={updateField('password')}
            />

            <Input
              id="signup-confirm"
              label="Confirm password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Re-enter your password"
              value={form.confirmPassword}
              onChange={updateField('confirmPassword')}
            />
            <PasswordRules password={form.password} confirmPassword={form.confirmPassword} />

            <Button type="submit" size="large" fullWidth loading={signup.isPending}>
              {signup.isPending ? 'Creating account…' : 'Create account'}
            </Button>
          </form>

          <p className="auth-footer-switch">
            Already have an account?{' '}
            <Button as={Link} to={ROUTES.login} variant="text">
              Log in
            </Button>
          </p>
          <p className="auth-legal-note">By creating an account, you agree to our Terms of Service and Privacy Policy.</p>
        </section>
      </main>
    </AuthShell>
  );
}
