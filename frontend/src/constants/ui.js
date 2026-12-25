export const DEFAULT_PAGE_SIZE = 10;
// Rows-per-page choices; all within the API's MAX_PAGE_SIZE (100).
export const PAGE_SIZE_OPTIONS = [10, 25, 50];
// Under the greeting, in the header and on the dashboard's banner.
export const GREETING_SUBTITLE = 'Here’s what’s happening with your family today.';
export const SEARCH_DEBOUNCE_MS = 300;
export const COPIED_FEEDBACK_MS = 1800;
// Mirrors RESEND_COOLDOWN_SECONDS in backend/config/constants.py.
export const RESEND_COOLDOWN_SECONDS = 60;
// The emailed verification code's length, which backend/routes/auth_routes.py checks.
export const VERIFICATION_CODE_LENGTH = 6;
// Mirror PHONE_MAX_LENGTH and URL_MAX_LENGTH in backend/config/validation.py.
export const PHONE_MAX_LENGTH = 20;
export const URL_MAX_LENGTH = 2048;
// Mirrors NOTES_MAX_LENGTH in backend/config/constants.py.
export const NOTES_MAX_LENGTH = 1000;
