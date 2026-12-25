// Mirrors the EXPIRY_STATUS_* values and EXPIRY_WARNING_DAYS in backend/config/constants.py.
export const EXPIRY_WARNING_DAYS = 30;

export const EXPIRY_STATUS = {
  valid: 'valid',
  expiringSoon: 'expiring_soon',
  expired: 'expired',
  // Only for warranty and AMC cover: no end date was recorded.
  notAvailable: 'not_available',
};

export const EXPIRY_STATUS_BADGE_VARIANT = {
  [EXPIRY_STATUS.valid]: 'success',
  [EXPIRY_STATUS.expiringSoon]: 'warning',
  [EXPIRY_STATUS.expired]: 'danger',
  [EXPIRY_STATUS.notAvailable]: 'neutral',
};
