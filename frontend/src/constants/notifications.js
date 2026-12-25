import { ROUTES, calendarDayPath, purchasePath, taskPath } from './routes';

// Mirrors NOTIFICATION_TYPES and NOTIFICATION_STATUSES in backend/config/constants.py.
export const NOTIFICATION_TYPE = {
  task: 'Task',
  event: 'Event',
  purchase: 'Purchase',
};

export const NOTIFICATION_STATUS = {
  unread: 'Unread',
  read: 'Read',
};

/** Where clicking a notification goes: the record its reference_id names. */
export const NOTIFICATION_PATH = {
  [NOTIFICATION_TYPE.task]: (notification) => taskPath(notification.reference_id),
  // The API sends the day the reminder is about; it has none once the event is deleted.
  [NOTIFICATION_TYPE.event]: (notification) =>
    notification.event_date ? calendarDayPath(notification.event_date) : ROUTES.calendar,
  [NOTIFICATION_TYPE.purchase]: (notification) => purchasePath(notification.reference_id),
};

export const NOTIFICATION_FILTER_OPTIONS = [
  { value: '', label: 'All' },
  { value: NOTIFICATION_STATUS.unread, label: 'Unread' },
];

// New reminders and notices from others show up without a page change.
export const UNREAD_COUNT_REFRESH_MS = 60_000;
export const NOTIFICATION_PAGE_SIZE = 8;
