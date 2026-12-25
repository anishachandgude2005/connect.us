import { apiRequest } from '../api';

export function fetchPurchases(params) {
  return apiRequest('/purchases', { params });
}

export function createPurchase(details) {
  return apiRequest('/purchases', { method: 'POST', body: details });
}

export function updatePurchase({ id, ...details }) {
  return apiRequest(`/purchases/${id}`, { method: 'PUT', body: details });
}

export function changePurchaseStatus({ id, status }) {
  return apiRequest(`/purchases/${id}/status`, { method: 'PATCH', body: { status } });
}

export function deletePurchase(purchaseId) {
  return apiRequest(`/purchases/${purchaseId}`, { method: 'DELETE' });
}
