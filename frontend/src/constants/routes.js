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

export function applianceDetailPath(applianceId) {
  return ROUTES.applianceDetail.replace(':applianceId', String(applianceId));
}
