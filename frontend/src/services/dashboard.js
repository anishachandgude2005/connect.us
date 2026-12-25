import { apiRequest } from '../api';

export function fetchDashboard() {
  return apiRequest('/dashboard');
}
