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
