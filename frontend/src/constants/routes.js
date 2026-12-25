export const ROUTES = {
  landing: '/',
  login: '/login',
  signup: '/signup',
  verifyEmail: '/verify-email',
  changeEmail: '/verify-email/change-email',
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

export function applianceDetailPath(applianceId) {
  return ROUTES.applianceDetail.replace(':applianceId', String(applianceId));
}
