import { CALENDAR_PARAMS } from './calendar';

export const ROUTES = {
  landing: '/',
  login: '/login',
  signup: '/signup',
  verifyEmail: '/verify-email',
  changeEmail: '/verify-email/change-email',
  // Opened from the email a family admin's "Add member" sends; mirrors ACCOUNT_SETUP_PATH in backend/config/constants.py.
  setPassword: '/set-password',
  familySetup: '/family/setup',
  dashboard: '/dashboard',
  members: '/members',
  emergency: '/emergency',
  documents: '/documents',
  appliances: '/appliances',
  applianceDetail: '/appliances/:applianceId',
  purchases: '/purchases',
  calendar: '/calendar',
  tasks: '/tasks',
  profile: '/profile',
};

// The set-password link's one-time token.
export const SETUP_TOKEN_PARAM = 'token';

// Tasks, documents and purchase requests have no page of their own: links open their list narrowed to one record.
export const RECORD_PARAM = 'id';

export function taskPath(taskId) {
  return `${ROUTES.tasks}?${RECORD_PARAM}=${taskId}`;
}

export function documentPath(documentId) {
  return `${ROUTES.documents}?${RECORD_PARAM}=${documentId}`;
}

export function purchasePath(purchaseId) {
  return `${ROUTES.purchases}?${RECORD_PARAM}=${purchaseId}`;
}

/** A list page opened with its filters set, e.g. listPath(ROUTES.tasks, { status: 'Overdue' }). */
export function listPath(route, filters) {
  return `${route}?${new URLSearchParams(filters)}`;
}

/** The calendar opened on a 'YYYY-MM-DD' day: its month, with that day's agenda showing. */
export function calendarDayPath(day) {
  return listPath(ROUTES.calendar, { [CALENDAR_PARAMS.day]: day });
}

export function applianceDetailPath(applianceId) {
  return ROUTES.applianceDetail.replace(':applianceId', String(applianceId));
}
