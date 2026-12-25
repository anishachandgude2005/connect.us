import { apiRequest } from '../api';

/** Every calendar item from `from` to `to` ('YYYY-MM-DD', inclusive). */
export function fetchCalendar({ from, to }) {
  return apiRequest('/calendar', { params: { from, to } });
}

export function createEvent(details) {
  return apiRequest('/events', { method: 'POST', body: details });
}

export function updateEvent({ id, ...details }) {
  return apiRequest(`/events/${id}`, { method: 'PUT', body: details });
}

export function deleteEvent(eventId) {
  return apiRequest(`/events/${eventId}`, { method: 'DELETE' });
}
