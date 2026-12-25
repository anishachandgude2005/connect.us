import { apiRequest } from '../api';

/** The viewer's own notifications, newest first; `status` 'Unread' or '' for all. */
export function fetchNotifications({ page, pageSize, status }) {
  return apiRequest('/notifications', { params: { page, page_size: pageSize, status } });
}

export function fetchUnreadCount() {
  return apiRequest('/notifications/unread-count');
}

export function markNotificationRead(notificationId) {
  return apiRequest(`/notifications/${notificationId}/read`, { method: 'PATCH' });
}

export function markAllNotificationsRead() {
  return apiRequest('/notifications/read-all', { method: 'PATCH' });
}
