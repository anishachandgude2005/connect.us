import { ROLES } from '../constants/roles';
import { ROUTES } from '../constants/routes';

export const SESSION_STAGE = {
  guest: 'guest',
  unverified: 'unverified',
  noFamily: 'noFamily',
  member: 'member',
};

export const HOME_PATH_BY_STAGE = {
  [SESSION_STAGE.guest]: ROUTES.login,
  [SESSION_STAGE.unverified]: ROUTES.verifyEmail,
  [SESSION_STAGE.noFamily]: ROUTES.familySetup,
  [SESSION_STAGE.member]: ROUTES.dashboard,
};

export function getSessionStage(user) {
  if (!user) return SESSION_STAGE.guest;
  if (!user.is_verified) return SESSION_STAGE.unverified;
  if (!user.family_id) return SESSION_STAGE.noFamily;
  return SESSION_STAGE.member;
}

export function isFamilyAdmin(user) {
  return user?.role === ROLES.admin;
}
