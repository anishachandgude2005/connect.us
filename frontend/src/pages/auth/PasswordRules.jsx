import { PASSWORD_RULES } from '../../utils/password';

/** Ticks off each password rule as it is met, then whether the confirmation matches. */
export default function PasswordRules({ password, confirmPassword }) {
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  return (
    <div className="password-rules">
      {PASSWORD_RULES.map((rule) => {
        const met = rule.isMet(password);
        return (
          <span key={rule.label} className={met ? 'password-rule--ok' : ''}>
            {met ? '✓' : '•'} {rule.label}
          </span>
        );
      })}
      {confirmPassword && (
        <span className={passwordsMatch ? 'password-rule--ok' : ''}>
          {passwordsMatch ? '✓ Passwords match' : '• Must match'}
        </span>
      )}
    </div>
  );
}
