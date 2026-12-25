const DISPLAY_DATE_FORMAT = { day: 'numeric', month: 'short', year: 'numeric' };

function padTwoDigits(value) {
  return String(value).padStart(2, '0');
}

/** Parses 'YYYY-MM-DD' as a local calendar date; `new Date('YYYY-MM-DD')` would shift it to UTC. */
export function parseDateOnly(value) {
  const [year, month, day] = String(value || '').slice(0, 10).split('-').map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
}

export function formatDate(value, fallback = '—') {
  const date = parseDateOnly(value);
  return date ? date.toLocaleDateString('en-IN', DISPLAY_DATE_FORMAT) : fallback;
}

export function todayInputValue() {
  const today = new Date();
  return `${today.getFullYear()}-${padTwoDigits(today.getMonth() + 1)}-${padTwoDigits(today.getDate())}`;
}

/** Formats an ISO-8601 timestamp from the API (UTC) as a date in the viewer's time zone. */
export function formatTimestamp(value, fallback = '—') {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString('en-IN', DISPLAY_DATE_FORMAT) : fallback;
}

const RELATIVE_DAY_LABEL = { [-1]: 'Yesterday', 0: 'Today', 1: 'Tomorrow' };

/** 'Today', 'In 12 days' or '3 days ago' for a whole number of days from today; '' when unknown. */
export function formatRelativeDays(days) {
  if (days === null || days === undefined) return '';
  if (RELATIVE_DAY_LABEL[days]) return RELATIVE_DAY_LABEL[days];
  return days > 0 ? `In ${days} days` : `${Math.abs(days)} days ago`;
}
