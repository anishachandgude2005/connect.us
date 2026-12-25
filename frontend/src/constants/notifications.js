import { ROUTES, purchasePath, taskPath } from './routes';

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
  [NOTIFICATION_TYPE.task]: taskPath,
  // Event reminders come at most a week ahead, so the event is in this month's view or the next.
  [NOTIFICATION_TYPE.event]: () => ROUTES.calendar,
  [NOTIFICATION_TYPE.purchase]: purchasePath,
};

export const NOTIFICATION_FILTER_OPTIONS = [
  { value: '', label: 'All' },
  { value: NOTIFICATION_STATUS.unread, label: 'Unread' },
];

// New reminders and notices from others show up without a page change.
export const UNREAD_COUNT_REFRESH_MS = 60_000;
export const NOTIFICATION_PAGE_SIZE = 8;
