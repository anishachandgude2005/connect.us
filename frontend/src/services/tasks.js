import { apiRequest } from '../api';

export function fetchTasks(params) {
  return apiRequest('/tasks', { params });
}

export function createTask(details) {
  return apiRequest('/tasks', { method: 'POST', body: details });
}

export function updateTask({ id, ...details }) {
  return apiRequest(`/tasks/${id}`, { method: 'PUT', body: details });
}

export function changeTaskStatus({ id, status }) {
  return apiRequest(`/tasks/${id}/status`, { method: 'PATCH', body: { status } });
}

export function deleteTask(taskId) {
  return apiRequest(`/tasks/${taskId}`, { method: 'DELETE' });
}
