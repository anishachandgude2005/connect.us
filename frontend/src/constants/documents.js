import { EXPIRY_STATUS } from './expiry';
import { RECORD_PARAM } from './routes';

// Mirrors DOCUMENT_CATEGORIES and EXPIRY_STATUSES in backend/config/constants.py.
export const DOCUMENT_CATEGORIES = ['Passport', 'Insurance', 'ID Card', 'Property', 'Medical', 'Vehicle', 'Financial', 'Other'];
export const DOCUMENT_CATEGORY_DEFAULT = 'Other';

// Documents without an expiry date count as valid, so they never show "not available".
const DOCUMENT_EXPIRY_STATUSES = [EXPIRY_STATUS.valid, EXPIRY_STATUS.expiringSoon, EXPIRY_STATUS.expired];

export const EXPIRY_STATUS_LABEL = {
  [EXPIRY_STATUS.valid]: 'Valid',
  [EXPIRY_STATUS.expiringSoon]: 'Expiring soon',
  [EXPIRY_STATUS.expired]: 'Expired',
};

export const EXPIRY_STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All' },
  ...DOCUMENT_EXPIRY_STATUSES.map((status) => ({ value: status, label: EXPIRY_STATUS_LABEL[status] })),
];

// Mirror the limits in backend/routes/document_routes.py and config/constants.py.
export const DOCUMENT_TITLE_MAX_LENGTH = 200;
export const DOCUMENT_NOTES_MAX_LENGTH = 1000;

export const DOCUMENT_FILTERS = {
  expiryStatus: 'expiry_status',
  category: 'category',
  ownerId: 'owner_id',
  record: RECORD_PARAM,
};
