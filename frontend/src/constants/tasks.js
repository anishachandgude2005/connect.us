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

// The sort choices kept in the URL; '' is the API's default order.
export const TASK_SORT = {
  dueSoonest: '',
  dueLatest: 'due_latest',
  priority: 'priority',
  recent: 'recent',
};

export const TASK_SORT_OPTIONS = [
  { value: TASK_SORT.dueSoonest, label: 'Due date: soonest first' },
  { value: TASK_SORT.dueLatest, label: 'Due date: latest first' },
  { value: TASK_SORT.priority, label: 'Priority: highest first' },
  { value: TASK_SORT.recent, label: 'Recently added' },
];

// The API's sort and order for each choice (backend/routes/task_routes.py SORTABLE_COLUMNS). Both due-date
// orders keep open tasks first and undated ones last; only the dates' direction changes.
export const TASK_SORT_QUERY = {
  [TASK_SORT.dueSoonest]: {},
  [TASK_SORT.dueLatest]: { sort: 'due_date', order: 'desc' },
  [TASK_SORT.priority]: { sort: 'priority' },
  [TASK_SORT.recent]: { sort: 'created_at', order: 'desc' },
};

export const TASK_FILTERS = {
  status: 'status',
  priority: 'priority',
  assignedTo: 'assigned_to',
  origin: 'origin',
  sort: 'sort',
  pageSize: 'page_size',
  record: RECORD_PARAM,
};

// These reorder or split the list without narrowing it, so they don't count as filters.
export const TASK_LAYOUT_PARAMS = [TASK_FILTERS.sort, TASK_FILTERS.pageSize];

export const TASK_ACTION = {
  view: 'view',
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
