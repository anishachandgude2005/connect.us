// Mirrors PRIORITIES in backend/config/constants.py; tasks and purchase requests share the scale.
export const PRIORITY = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
};

export const PRIORITIES = [PRIORITY.low, PRIORITY.medium, PRIORITY.high];
export const PRIORITY_DEFAULT = PRIORITY.medium;

// Only high priority needs to stand out.
export const PRIORITY_BADGE_VARIANT = {
  [PRIORITY.low]: 'neutral',
  [PRIORITY.medium]: 'neutral',
  [PRIORITY.high]: 'danger',
};
