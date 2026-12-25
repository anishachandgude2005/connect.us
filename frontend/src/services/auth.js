import { apiRequest } from '../api';

export function login(credentials) {
  return apiRequest('/auth/login', { method: 'POST', body: credentials, auth: false });
}

export function signup(details) {
  return apiRequest('/auth/signup', { method: 'POST', body: details, auth: false });
}

export function verifyEmail(code) {
  return apiRequest('/auth/verify-email', { method: 'POST', body: { code } });
}

export function resendVerificationCode() {
  return apiRequest('/auth/resend-code', { method: 'POST' });
}

export function changeEmail(email) {
  return apiRequest('/auth/change-email', { method: 'POST', body: { email } });
}

// The set-password link's steps. Each carries the link's token instead of a session, as the person can't sign in yet.
export function fetchAccountSetup(token) {
  return apiRequest('/auth/account-setup/details', { method: 'POST', body: { token }, auth: false });
}

export function verifyAccountSetupEmail({ token, code }) {
  return apiRequest('/auth/account-setup/verify-email', { method: 'POST', body: { token, code }, auth: false });
}

export function resendAccountSetupCode(token) {
  return apiRequest('/auth/account-setup/resend-code', { method: 'POST', body: { token }, auth: false });
}

export function completeAccountSetup(details) {
  return apiRequest('/auth/account-setup', { method: 'POST', body: details, auth: false });
}
