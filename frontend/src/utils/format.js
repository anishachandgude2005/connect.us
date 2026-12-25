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

/** 'Good evening, Asha!', or 'Good evening!' without a name. */
export function formatGreeting(fullName, date = new Date()) {
  const firstName = getFirstName(fullName);
  return firstName ? `${getGreeting(date)}, ${firstName}!` : `${getGreeting(date)}!`;
}

/** `tel:` links need the bare number; people type spaces, dashes and brackets. */
export function toTelHref(phone) {
  return `tel:${String(phone || '').replace(/[^\d+]/g, '')}`;
}

const CURRENCY_FORMAT = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

export function formatCurrency(amount, fallback = '—') {
  return amount === null || amount === undefined ? fallback : CURRENCY_FORMAT.format(amount);
}

/** An API value as a form field's string; missing values become ''. */
export function toFormText(value) {
  return value === null || value === undefined ? '' : String(value);
}

/** '1 record', '3 records'. */
export function pluralize(count, singular, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}
