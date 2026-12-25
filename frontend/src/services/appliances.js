import { apiRequest } from '../api';

export function fetchAppliances(params) {
  return apiRequest('/appliances', { params });
}

export function fetchAppliance(applianceId) {
  return apiRequest(`/appliances/${applianceId}`);
}

export function createAppliance(details) {
  return apiRequest('/appliances', { method: 'POST', body: details });
}

export function updateAppliance({ id, ...details }) {
  return apiRequest(`/appliances/${id}`, { method: 'PUT', body: details });
}

export function deleteAppliance(applianceId) {
  return apiRequest(`/appliances/${applianceId}`, { method: 'DELETE' });
}

export function fetchMaintenanceRecords(applianceId, params) {
  return apiRequest(`/appliances/${applianceId}/maintenance`, { params });
}

export function createMaintenanceRecord({ applianceId, ...details }) {
  return apiRequest(`/appliances/${applianceId}/maintenance`, { method: 'POST', body: details });
}

export function updateMaintenanceRecord({ id, ...details }) {
  return apiRequest(`/maintenance/${id}`, { method: 'PUT', body: details });
}

export function completeMaintenanceRecord({ id, ...details }) {
  return apiRequest(`/maintenance/${id}/complete`, { method: 'PATCH', body: details });
}

export function cancelMaintenanceRecord(recordId) {
  return apiRequest(`/maintenance/${recordId}/cancel`, { method: 'PATCH' });
}

export function deleteMaintenanceRecord(recordId) {
  return apiRequest(`/maintenance/${recordId}`, { method: 'DELETE' });
}
