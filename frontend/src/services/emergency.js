import { apiRequest } from '../api';

export function fetchEmergencyProfiles(params) {
  return apiRequest('/emergency', { params });
}

export function fetchMyEmergencyProfile() {
  return apiRequest('/emergency/me');
}

export function saveMyEmergencyProfile(details) {
  return apiRequest('/emergency/me', { method: 'PUT', body: details });
}

export function addEmergencyContact(contact) {
  return apiRequest('/emergency/me/contacts', { method: 'POST', body: contact });
}

export function updateEmergencyContact({ id, ...contact }) {
  return apiRequest(`/emergency/me/contacts/${id}`, { method: 'PUT', body: contact });
}

export function removeEmergencyContact(contactId) {
  return apiRequest(`/emergency/me/contacts/${contactId}`, { method: 'DELETE' });
}
