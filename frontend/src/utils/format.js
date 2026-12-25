const MORNING_ENDS_AT_HOUR = 12;
const AFTERNOON_ENDS_AT_HOUR = 17;

export function getInitials(fullName) {
  return String(fullName || '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

export function getFirstName(fullName) {
  return String(fullName || '').trim().split(' ')[0] || '';
}

export function getGreeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < MORNING_ENDS_AT_HOUR) return 'Good morning';
  if (hour < AFTERNOON_ENDS_AT_HOUR) return 'Good afternoon';
  return 'Good evening';
}

/** `tel:` links need the bare number; people type spaces, dashes and brackets. */
export function toTelHref(phone) {
  return `tel:${String(phone || '').replace(/[^\d+]/g, '')}`;
}
