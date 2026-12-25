import { useState } from 'react';
import { useNavigate } from 'react-router';
import { NOTIFICATION_FILTER_OPTIONS, NOTIFICATION_PATH, NOTIFICATION_STATUS } from '../constants/notifications';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  useUnreadCount,
} from '../hooks/useNotifications';
import { classNames } from '../utils/classNames';
import { formatTimeAgo } from '../utils/date';
import { BellIcon } from './Icons';
import Alert from './ui/Alert';
import Button from './ui/Button';
import EmptyState from './ui/EmptyState';
import ErrorState from './ui/ErrorState';
import FilterPills from './ui/FilterPills';
import Skeleton from './ui/Skeleton';

const BADGE_MAX = 9;
const SKELETON_ROWS = 3;

// A module-level ref callback keeps one identity, so React calls it once, when the panel mounts. Focus moves
// into the panel, so Escape reaches closeOnEscape even when the bell was never focused (Safari, keyboard).
function focusOnMount(element) {
  element?.focus();
}

const EMPTY_STATE = {
  '': {
    title: 'No notifications yet',
    description: 'Reminders about tasks and family events, and updates on your requests, show up here.',
  },
  [NOTIFICATION_STATUS.unread]: { title: 'You’re all caught up', description: 'You have no unread notifications.' },
};

function NotificationItem({ notification, onOpen }) {
  const isUnread = notification.status === NOTIFICATION_STATUS.unread;
  return (
    <li>
      <button
        type="button"
        className={classNames('notification-item', isUnread && 'notification-item--unread')}
        onClick={() => onOpen(notification)}
      >
        <span className="notification-item-title">
          {isUnread && <span className="visually-hidden">Unread: </span>}
          {notification.title}
        </span>
        <span className="notification-item-message">{notification.message}</span>
        <time className="notification-item-time" dateTime={notification.created_at}>
          {formatTimeAgo(notification.created_at)}
        </time>
      </button>
    </li>
  );
}

function NotificationList({ status, onOpen }) {
  const notificationsQuery = useNotifications({ status });
  const notifications = notificationsQuery.data?.pages.flatMap((page) => page.notifications) ?? [];

  if (notificationsQuery.isPending) {
    return (
      <ul className="notification-list" aria-busy="true">
        {Array.from({ length: SKELETON_ROWS }, (_, index) => (
          <li key={index} className="notification-item notification-item--skeleton">
            <Skeleton width="70%" />
            <Skeleton width="90%" height={12} />
          </li>
        ))}
      </ul>
    );
  }
  if (notificationsQuery.isError) {
    return (
      <ErrorState
        title="Could not load notifications"
        error={notificationsQuery.error}
        onRetry={notificationsQuery.refetch}
        retrying={notificationsQuery.isFetching}
      />
    );
  }
  if (notifications.length === 0) {
    return <EmptyState {...EMPTY_STATE[status]} />;
  }
  return (
    <>
      <ul className="notification-list">
        {notifications.map((notification) => (
          <NotificationItem key={notification.id} notification={notification} onOpen={onOpen} />
        ))}
      </ul>
      {notificationsQuery.hasNextPage && (
        <div className="notification-panel-footer">
          <Button
            variant="text"
            onClick={() => notificationsQuery.fetchNextPage()}
            loading={notificationsQuery.isFetchingNextPage}
          >
            Show older
          </Button>
        </div>
      )}
    </>
  );
}

export default function NotificationBell() {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [status, setStatus] = useState('');
  const unreadCountQuery = useUnreadCount();
  // Owned here, not by the panel: opening a notification closes the panel while the request is in flight.
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  const unreadCount = unreadCountQuery.data ?? 0;
  const badge = unreadCount > BADGE_MAX ? `${BADGE_MAX}+` : unreadCount;

  function closePanel() {
    setIsOpen(false);
    markAllRead.reset();
  }

  function closeOnEscape(event) {
    if (event.key === 'Escape') closePanel();
  }

  function openNotification(notification) {
    if (notification.status === NOTIFICATION_STATUS.unread) markRead.mutate(notification.id);
    closePanel();
    const toPath = NOTIFICATION_PATH[notification.notification_type];
    if (toPath && notification.reference_id) navigate(toPath(notification));
  }

  return (
    <div className="user-menu" onKeyDown={closeOnEscape}>
      <button
        type="button"
        className="icon-btn"
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        title="Notifications"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => (isOpen ? closePanel() : setIsOpen(true))}
      >
        <BellIcon size={18} />
        {unreadCount > 0 && (
          <span className="notification-badge" aria-hidden="true">
            {badge}
          </span>
        )}
      </button>

      {isOpen && (
        <>
          <div className="user-menu-backdrop" onClick={closePanel} aria-hidden="true" />
          <div className="notification-panel" role="dialog" aria-label="Notifications" tabIndex={-1} ref={focusOnMount}>
            <div className="notification-panel-header">
              <h2 className="notification-panel-title">Notifications</h2>
              <Button
                variant="text"
                onClick={() => markAllRead.mutate()}
                loading={markAllRead.isPending}
                disabled={!unreadCount}
              >
                Mark all read
              </Button>
            </div>
            <FilterPills
              label="Show notifications"
              options={NOTIFICATION_FILTER_OPTIONS}
              value={status}
              onChange={setStatus}
            />
            <Alert>{markAllRead.isError && markAllRead.error.message}</Alert>
            <div className="notification-panel-body">
              <NotificationList status={status} onOpen={openNotification} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
