import { RECORD_PARAM } from './routes';

// Mirrors PURCHASE_STATUSES in backend/config/constants.py, in workflow order.
export const PURCHASE_STATUS = {
  pending: 'Pending',
  approved: 'Approved',
  bought: 'Bought',
  rejected: 'Rejected',
};

export const PURCHASE_STATUS_BADGE_VARIANT = {
  [PURCHASE_STATUS.pending]: 'warning',
  [PURCHASE_STATUS.approved]: 'purple',
  [PURCHASE_STATUS.bought]: 'success',
  [PURCHASE_STATUS.rejected]: 'danger',
};

export const PURCHASE_STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All' },
  ...Object.values(PURCHASE_STATUS).map((status) => ({ value: status, label: status })),
];

export const PURCHASE_FILTERS = {
  status: 'status',
  priority: 'priority',
  record: RECORD_PARAM,
};

/** What can be done to a request from the page or its row. */
export const PURCHASE_ACTION = {
  add: 'add',
  edit: 'edit',
  review: 'review',
  markBought: 'markBought',
  delete: 'delete',
};

// Mirrors the limit in backend/routes/purchase_routes.py.
export const ITEM_NAME_MAX_LENGTH = 200;
