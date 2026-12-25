import { apiRequest } from '../api';

export function fetchFamilyOverview() {
  return apiRequest('/family');
}

export function fetchFamilyMembers(params) {
  return apiRequest('/family/members', { params });
}

export function createFamily(details) {
  return apiRequest('/family/create', { method: 'POST', body: details });
}

export function joinFamily(details) {
  return apiRequest('/family/join', { method: 'POST', body: details });
}

export function updateFamily(details) {
  return apiRequest('/family', { method: 'PUT', body: details });
}

export function updateFamilyMember({ memberId, role, relation }) {
  return apiRequest(`/family/members/${memberId}`, { method: 'PUT', body: { role, relation } });
}

export function removeFamilyMember(memberId) {
  return apiRequest(`/family/members/${memberId}`, { method: 'DELETE' });
}

/** An admin adds someone without an account; they get an email to verify their address and set a password. */
export function addFamilyMember(details) {
  return apiRequest('/family/members', { method: 'POST', body: details });
}

export function resendMemberInvite(memberId) {
  return apiRequest(`/family/members/${memberId}/invite`, { method: 'POST' });
}

export function deleteFamily(confirmName) {
  return apiRequest('/family', { method: 'DELETE', body: { confirm_name: confirmName } });
}
