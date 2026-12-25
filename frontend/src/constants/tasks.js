import { RECORD_PARAM } from './routes';

// Mirrors TASK_STATUSES in backend/config/constants.py.
export const TASK_STATUS = {
  pending: 'Pending',
  inProgress: 'In Progress',
  completed: 'Completed',
};

export const TASK_STATUSES = Object.values(TASK_STATUS);

// Derived by the API, list filters and never stored statuses: Overdue is open and past its due date,
// Open is anything not completed.
export const TASK_STATUS_OVERDUE = 'Overdue';
export const TASK_STATUS_OPEN = 'Open';

export const TASK_STATUS_BADGE_VARIANT = {
  [TASK_STATUS.pending]: 'warning',
  [TASK_STATUS.inProgress]: 'purple',
  [TASK_STATUS.completed]: 'success',
};

export const TASK_STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All' },
  { value: TASK_STATUS_OPEN, label: TASK_STATUS_OPEN },
  { value: TASK_STATUS.pending, label: TASK_STATUS.pending },
  { value: TASK_STATUS.inProgress, label: TASK_STATUS.inProgress },
  { value: TASK_STATUS_OVERDUE, label: TASK_STATUS_OVERDUE },
  { value: TASK_STATUS.completed, label: TASK_STATUS.completed },
];

// Mirrors TASK_ORIGINS in backend/config/constants.py.
export const TASK_ORIGIN_OPTIONS = [
  { value: '', label: 'Any source' },
  { value: 'manual', label: 'Added by people' },
  { value: 'auto', label: 'Added automatically' },
];

export const TASK_SORT_OPTIONS = [
  { value: '', label: 'Sort by due date' },
  { value: 'priority', label: 'Sort by priority' },
];

export const TASK_FILTERS = {
  status: 'status',
  priority: 'priority',
  assignedTo: 'assigned_to',
  origin: 'origin',
  sort: 'sort',
  record: RECORD_PARAM,
};

export const TASK_ACTION = {
  add: 'add',
  edit: 'edit',
  delete: 'delete',
};

/** Where an automatic task came from (the API's linked_record.type). */
export const TASK_LINK_TYPE = {
  document: 'document',
  maintenance: 'maintenance',
};

// Mirrors the limit in backend/routes/task_routes.py.
export const TASK_TITLE_MAX_LENGTH = 200;
