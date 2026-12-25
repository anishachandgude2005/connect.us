import { apiRequest } from '../api';

export function updateProfile(details) {
  return apiRequest('/profile', { method: 'PUT', body: details });
}
