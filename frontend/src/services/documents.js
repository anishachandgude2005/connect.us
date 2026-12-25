import { apiRequest } from '../api';

export function fetchDocuments(params) {
  return apiRequest('/documents', { params });
}

export function createDocument(details) {
  return apiRequest('/documents', { method: 'POST', body: details });
}

export function updateDocument({ id, ...details }) {
  return apiRequest(`/documents/${id}`, { method: 'PUT', body: details });
}

export function deleteDocument(documentId) {
  return apiRequest(`/documents/${documentId}`, { method: 'DELETE' });
}
