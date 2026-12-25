// Mirrors DOCUMENT_CATEGORIES, EXPIRY_STATUSES and EXPIRY_WARNING_DAYS in backend/config/constants.py.
export const DOCUMENT_CATEGORIES = ['Passport', 'Insurance', 'ID Card', 'Property', 'Medical', 'Vehicle', 'Financial', 'Other'];
export const DOCUMENT_CATEGORY_DEFAULT = 'Other';
export const EXPIRY_WARNING_DAYS = 30;

export const EXPIRY_STATUS = {
  valid: 'valid',
  expiringSoon: 'expiring_soon',
  expired: 'expired',
};

export const EXPIRY_STATUS_LABEL = {
  [EXPIRY_STATUS.valid]: 'Valid',
  [EXPIRY_STATUS.expiringSoon]: 'Expiring soon',
  [EXPIRY_STATUS.expired]: 'Expired',
};

export const EXPIRY_STATUS_BADGE_VARIANT = {
  [EXPIRY_STATUS.valid]: 'success',
  [EXPIRY_STATUS.expiringSoon]: 'warning',
  [EXPIRY_STATUS.expired]: 'danger',
};

export const EXPIRY_STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All' },
  ...Object.values(EXPIRY_STATUS).map((status) => ({ value: status, label: EXPIRY_STATUS_LABEL[status] })),
];

// Mirror the limits in backend/routes/document_routes.py and config/validation.py.
export const DOCUMENT_TITLE_MAX_LENGTH = 200;
export const DOCUMENT_NOTES_MAX_LENGTH = 1000;
export const CLOUD_LINK_MAX_LENGTH = 2048;

export const DOCUMENT_FILTERS = {
  expiryStatus: 'expiry_status',
  category: 'category',
  ownerId: 'owner_id',
};
