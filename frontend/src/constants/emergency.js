// Mirrors BLOOD_GROUPS and EMERGENCY_STATUSES in backend/config/constants.py.
export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export const EMERGENCY_STATUS = {
  added: 'added',
  missing: 'missing',
};

export const EMERGENCY_STATUS_FILTER_OPTIONS = [
  { value: '', label: 'Everyone' },
  { value: EMERGENCY_STATUS.added, label: 'Info added' },
  { value: EMERGENCY_STATUS.missing, label: 'Missing info' },
];

// Mirror the column limits in database/schema.sql (emergency_contacts) and the API.
export const CONTACT_NAME_MAX_LENGTH = 100;
export const CONTACT_RELATIONSHIP_MAX_LENGTH = 15;
export const MEDICAL_NOTES_MAX_LENGTH = 1000;
export const PHONE_MAX_LENGTH = 20;

// Emergency cards are larger than table rows, so a page holds fewer of them.
export const EMERGENCY_PAGE_SIZE = 9;
