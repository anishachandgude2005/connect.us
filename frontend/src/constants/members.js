// Mirror ACCOUNT_STATUS_ACTIVE and ACCOUNT_STATUS_INVITED in backend/config/constants.py.
export const ACCOUNT_STATUS = {
  active: 'active',
  // Added by a family admin and not yet through the emailed verification code and set-password link.
  invited: 'invited',
};

// Mirrors ACCOUNT_SETUP_TTL_DAYS in backend/config/constants.py.
export const ACCOUNT_SETUP_LINK_DAYS = 7;

// Only members still setting up their account carry a badge beside their role.
export const ACCOUNT_STATUS_BADGE = {
  [ACCOUNT_STATUS.active]: null,
  [ACCOUNT_STATUS.invited]: { label: 'Invite sent', variant: 'warning' },
};
