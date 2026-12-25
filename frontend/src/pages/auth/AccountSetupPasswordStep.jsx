import { useState } from 'react';
import { useNavigate } from 'react-router';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import PasswordInput from '../../components/ui/PasswordInput';
import { ROUTES } from '../../constants/routes';
import { useCompleteAccountSetup } from '../../hooks/useAuth';
import { useFormFields } from '../../hooks/useFormFields';
import { getNewPasswordError } from '../../utils/password';
import PasswordRules from './PasswordRules';

/** Step two: the person picks a password and is signed in to their family. */
export default function AccountSetupPasswordStep({ token, setup }) {
  const navigate = useNavigate();
  const completeSetup = useCompleteAccountSetup();
  const { form, updateField } = useFormFields({ password: '', confirmPassword: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');

  function handleSubmit(event) {
    event.preventDefault();
    const error = getNewPasswordError(form.password, form.confirmPassword);
    setFormError(error);
    if (error) {
      completeSetup.reset();
      return;
    }
    completeSetup.mutate(
      { token, password: form.password, confirm_password: form.confirmPassword },
      { onSuccess: () => navigate(ROUTES.dashboard, { replace: true }) }
    );
  }

  return (
    <>
      <span className="pill-tag">STEP 2 OF 2</span>
      <h1 className="auth-card-title">Set your password</h1>
      <p className="auth-card-sub">
        Hi {setup.full_name}, your email is verified. Choose a password to sign in
        {setup.family_name ? ` to ${setup.family_name}` : ''}.
      </p>

      <Alert>{formError || completeSetup.error?.message}</Alert>

      <form onSubmit={handleSubmit} noValidate>
        <input type="email" autoComplete="username" value={setup.email} readOnly hidden />
        <PasswordInput
          shown={showPassword}
          onToggleShown={() => setShowPassword((shown) => !shown)}
          id="setup-password"
          label="Password"
          autoComplete="new-password"
          placeholder="Create a password"
          value={form.password}
          onChange={updateField('password')}
        />
        <Input
          id="setup-confirm"
          label="Confirm password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder="Re-enter your password"
          value={form.confirmPassword}
          onChange={updateField('confirmPassword')}
        />
        <PasswordRules password={form.password} confirmPassword={form.confirmPassword} />

        <Button type="submit" size="large" fullWidth loading={completeSetup.isPending}>
          {completeSetup.isPending ? 'Signing you in…' : 'Set password and sign in'}
        </Button>
      </form>
    </>
  );
}
