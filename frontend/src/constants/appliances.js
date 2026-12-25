import { EXPIRY_STATUS } from './expiry';

const COVER_STATUSES = Object.values(EXPIRY_STATUS);

// The API sends one set of values for both; only the wording differs.
export const WARRANTY_STATUS_LABEL = {
  [EXPIRY_STATUS.valid]: 'In warranty',
  [EXPIRY_STATUS.expiringSoon]: 'Ending soon',
  [EXPIRY_STATUS.expired]: 'Expired',
  [EXPIRY_STATUS.notAvailable]: 'Not recorded',
};

export const AMC_STATUS_LABEL = {
  [EXPIRY_STATUS.valid]: 'Active',
  [EXPIRY_STATUS.expiringSoon]: 'Ending soon',
  [EXPIRY_STATUS.expired]: 'Expired',
  [EXPIRY_STATUS.notAvailable]: 'No AMC',
};

function toFilterOptions(allLabel, labels) {
  return [{ value: '', label: allLabel }, ...COVER_STATUSES.map((status) => ({ value: status, label: labels[status] }))];
}

export const WARRANTY_FILTER_OPTIONS = toFilterOptions('Any warranty', WARRANTY_STATUS_LABEL);
export const AMC_FILTER_OPTIONS = toFilterOptions('Any AMC', AMC_STATUS_LABEL);

export const APPLIANCE_FILTERS = {
  warrantyStatus: 'warranty_status',
  amcStatus: 'amc_status',
  service: 'service',
};

// Mirrors APPLIANCE_SERVICE_DUE in backend/config/constants.py: a visit due within the warning window, or overdue.
export const APPLIANCE_SERVICE_DUE = 'due';

export const SERVICE_FILTER_OPTIONS = [
  { value: '', label: 'Any service' },
  { value: APPLIANCE_SERVICE_DUE, label: 'Service due' },
];

// Mirrors MAINTENANCE_TYPES and the MAINTENANCE_STATUS_* values in backend/config/constants.py.
export const MAINTENANCE_TYPES = ['Routine service', 'Repair', 'Inspection'];

export const MAINTENANCE_STATUS = {
  scheduled: 'Scheduled',
  // Derived by the API: still scheduled, but the date has passed.
  overdue: 'Overdue',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const MAINTENANCE_STATUS_BADGE_VARIANT = {
  [MAINTENANCE_STATUS.scheduled]: 'purple',
  [MAINTENANCE_STATUS.overdue]: 'danger',
  [MAINTENANCE_STATUS.completed]: 'success',
  [MAINTENANCE_STATUS.cancelled]: 'neutral',
};

export const MAINTENANCE_STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All' },
  ...Object.values(MAINTENANCE_STATUS).map((status) => ({ value: status, label: status })),
];

/** What can be done to a record from its row or the history panel. */
export const MAINTENANCE_ACTION = {
  add: 'add',
  edit: 'edit',
  complete: 'complete',
  cancel: 'cancel',
  delete: 'delete',
};

export const MAINTENANCE_FILTERS = {
  status: 'status',
  maintenanceType: 'maintenance_type',
};

// Mirror the limits in backend/routes/appliance_routes.py and maintenance_routes.py.
export const APPLIANCE_NAME_MAX_LENGTH = 200;
export const BRAND_MODEL_MAX_LENGTH = 150;
export const SERIAL_NUMBER_MAX_LENGTH = 100;
export const SERVICE_PROVIDER_MAX_LENGTH = 160;
