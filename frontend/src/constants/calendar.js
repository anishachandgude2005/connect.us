// Mirrors EVENT_TYPES in backend/config/constants.py.
export const EVENT_TYPES = ['Birthday', 'Anniversary', 'Family Function', 'Festival', 'Other'];
export const EVENT_TYPE_DEFAULT = 'Other';

// Mirror the limits in backend/routes/event_routes.py.
export const EVENT_TITLE_MAX_LENGTH = 200;
export const EVENT_LOCATION_MAX_LENGTH = 200;

// Mirrors CALENDAR_ITEM_TYPES in backend/config/constants.py, in the order items sort within a day.
export const CALENDAR_ITEM_TYPE = {
  event: 'event',
  task: 'task',
  document: 'document',
  appliance: 'appliance',
  maintenance: 'maintenance',
};

export const CALENDAR_ITEM_TYPES = Object.values(CALENDAR_ITEM_TYPE);

export const CALENDAR_ITEM_TYPE_LABEL = {
  [CALENDAR_ITEM_TYPE.event]: 'Events',
  [CALENDAR_ITEM_TYPE.task]: 'Tasks due',
  [CALENDAR_ITEM_TYPE.document]: 'Documents expiring',
  [CALENDAR_ITEM_TYPE.appliance]: 'Warranty & AMC',
  [CALENDAR_ITEM_TYPE.maintenance]: 'Maintenance',
};

export const CALENDAR_PARAMS = {
  // 'YYYY-MM'; when missing, the selected day's month, or this month.
  month: 'month',
  // 'YYYY-MM-DD', the day whose agenda shows; links to one day set only this.
  day: 'day',
  // Comma-separated item types the viewer turned off; every type shows by default.
  hiddenTypes: 'hide',
};

export const HIDDEN_TYPES_SEPARATOR = ',';

export const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Lines a day cell holds. Past this, the last line says "+N more" instead, so every cell is the same height.
export const DAY_CELL_MAX_ITEMS = 3;

// Upcoming lists tomorrow through this many days ahead, the first few until "View all".
export const CALENDAR_UPCOMING_DAYS = 30;
export const UPCOMING_PREVIEW_COUNT = 5;
