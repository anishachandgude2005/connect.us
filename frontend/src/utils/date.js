const DISPLAY_DATE_FORMAT = { day: 'numeric', month: 'short', year: 'numeric' };
const LONG_DATE_FORMAT = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
const SHORT_WEEKDAY_FORMAT = { weekday: 'short' };
const MONTH_FORMAT = { month: 'long', year: 'numeric' };
const TIME_FORMAT = { hour: 'numeric', minute: '2-digit' };
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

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

/** A local Date as 'YYYY-MM-DD', the form date inputs and the API use. */
export function toDateKey(date) {
  return `${date.getFullYear()}-${padTwoDigits(date.getMonth() + 1)}-${padTwoDigits(date.getDate())}`;
}

export function todayInputValue() {
  return toDateKey(new Date());
}

/** Whole days from today to a 'YYYY-MM-DD' date: 0 today, negative in the past; null when invalid. */
export function daysFromToday(value) {
  const date = parseDateOnly(value);
  if (!date) return null;
  const today = parseDateOnly(todayInputValue());
  // Rounded because a daylight-saving change makes a day 23 or 25 hours long.
  return Math.round((date - today) / MILLISECONDS_PER_DAY);
}

/** 'Friday, 25 December 2026'. */
export function formatLongDate(value, fallback = '—') {
  const date = parseDateOnly(value);
  return date ? date.toLocaleDateString('en-IN', LONG_DATE_FORMAT) : fallback;
}

/** 'Fri, 25 Dec 2026'. Built from two parts because en-IN puts a comma after the month when it formats both at once. */
export function formatWeekdayDate(value, fallback = '—') {
  const date = parseDateOnly(value);
  if (!date) return fallback;
  return `${date.toLocaleDateString('en-IN', SHORT_WEEKDAY_FORMAT)}, ${date.toLocaleDateString('en-IN', DISPLAY_DATE_FORMAT)}`;
}

/** 'December 2026' for any date in that month. */
export function formatMonth(date) {
  return date.toLocaleDateString('en-IN', MONTH_FORMAT);
}

/** '7:30 pm' for a 24-hour 'HH:MM' time; '' when there is none. */
export function formatTime(value) {
  const [hours, minutes] = String(value || '').split(':').map(Number);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return '';
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString('en-IN', TIME_FORMAT);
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

// Largest unit first.
const TIME_AGO_UNITS = [
  { unit: 'day', seconds: 24 * 60 * 60 },
  { unit: 'hour', seconds: 60 * 60 },
  { unit: 'minute', seconds: 60 },
];
// Past a week, a date reads better than "12 days ago".
const TIME_AGO_MAX_SECONDS = 7 * TIME_AGO_UNITS[0].seconds;
const relativeTimeFormat = new Intl.RelativeTimeFormat('en-IN', { numeric: 'auto' });

/** '5 minutes ago', 'yesterday' or 'now' for an API timestamp from the last week; its date when older. */
export function formatTimeAgo(value, fallback = '—') {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return fallback;
  const secondsAgo = Math.max(0, Math.round((Date.now() - date.getTime()) / 1000));
  if (secondsAgo >= TIME_AGO_MAX_SECONDS) return formatTimestamp(value, fallback);
  const match = TIME_AGO_UNITS.find(({ seconds }) => secondsAgo >= seconds);
  if (!match) return relativeTimeFormat.format(0, 'second');
  return relativeTimeFormat.format(-Math.floor(secondsAgo / match.seconds), match.unit);
}
