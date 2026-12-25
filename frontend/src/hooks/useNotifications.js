import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { NOTIFICATION_PAGE_SIZE, UNREAD_COUNT_REFRESH_MS } from '../constants/notifications';
import { QUERY_KEYS } from '../constants/queryKeys';
import {
  fetchNotifications,
  fetchUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notifications';

/** The bell's badge; polls, because reminders and other people's actions add notifications. */
export function useUnreadCount() {
  return useQuery({
    queryKey: QUERY_KEYS.notificationUnreadCount,
    queryFn: fetchUnreadCount,
    select: (data) => data.unread_count,
    refetchInterval: UNREAD_COUNT_REFRESH_MS,
  });
}

/** Pages of notifications, loaded one more at a time; `status` 'Unread' or '' for all. */
export function useNotifications({ status }) {
  return useInfiniteQuery({
    queryKey: [...QUERY_KEYS.notificationList, { status }],
    queryFn: ({ pageParam }) => fetchNotifications({ page: pageParam, pageSize: NOTIFICATION_PAGE_SIZE, status }),
    initialPageParam: 1,
    getNextPageParam: ({ pagination }) => (pagination.page < pagination.total_pages ? pagination.page + 1 : undefined),
    // Notifications arrive from elsewhere, so opening the list always checks for new ones.
    staleTime: 0,
  });
}

function useNotificationMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notifications }),
  });
}

export function useMarkNotificationRead() {
  return useNotificationMutation(markNotificationRead);
}

export function useMarkAllNotificationsRead() {
  return useNotificationMutation(markAllNotificationsRead);
}
