// Mirrors validate_password in backend/config/auth_utils.py.
export const PASSWORD_RULES = [
  { label: '8+ characters', isMet: (password) => password.length >= 8 },
  { label: 'Letter', isMet: (password) => /[A-Za-z]/.test(password) },
  { label: 'Number', isMet: (password) => /\d/.test(password) },
];

/** The first problem with a new password and its confirmation, or '' when both are fine. */
export function getNewPasswordError(password, confirmPassword) {
  if (!PASSWORD_RULES.every((rule) => rule.isMet(password))) {
    return 'Use 8 or more characters, with a letter and a number.';
  }
  if (password !== confirmPassword) return 'Passwords do not match.';
  return '';
}
