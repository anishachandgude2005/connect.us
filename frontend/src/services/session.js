import { apiRequest, saveToken } from '../api';
import { QUERY_KEYS } from '../constants/queryKeys';
import { queryClient } from '../queryClient';

export function fetchSession() {
  return apiRequest('/auth/me');
}

export function startSession({ token, user, family }, remember = true) {
  saveToken(token, remember);
  queryClient.setQueryData(QUERY_KEYS.session, { user, family: family || null });
}

export function updateSession(changes) {
  queryClient.setQueryData(QUERY_KEYS.session, (current) => ({ ...current, ...changes }));
}

export function refreshSession() {
  return queryClient.invalidateQueries({ queryKey: QUERY_KEYS.session });
}

export function endSession() {
  saveToken('');
  queryClient.setQueryData(QUERY_KEYS.session, null);
  queryClient.removeQueries({
    predicate: (query) => query.queryKey[0] !== QUERY_KEYS.session[0],
  });
}

// The API returns the code only when EXPOSE_DEV_VERIFICATION_CODE is on (local dev without SMTP).
// It lives in the query cache so the verify page can read it after the login/signup redirect.
export function setDevVerificationCode(code) {
  queryClient.setQueryData(QUERY_KEYS.devVerificationCode, code || '');
}
