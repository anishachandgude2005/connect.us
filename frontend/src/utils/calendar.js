import { CALENDAR_ITEM_TYPES, EVENT_TYPE_DEFAULT, HIDDEN_TYPES_SEPARATOR } from '../constants/calendar';
import { parseDateOnly, toDateKey } from './date';
import { toFormText } from './format';

const MONTH_PARAM_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/;
const DAYS_PER_WEEK = 7;

/** The first day of the month a 'YYYY-MM' value names; the month of `fallback` when it is missing or invalid. */
export function parseMonth(value, fallback = new Date()) {
  const match = MONTH_PARAM_PATTERN.exec(value || '');
  return match
    ? new Date(Number(match[1]), Number(match[2]) - 1, 1)
    : new Date(fallback.getFullYear(), fallback.getMonth(), 1);
}

/** A 'YYYY-MM-DD' value when it names a real day, else null ('2027-02-30' would roll into March). */
export function parseDayParam(value) {
  const date = parseDateOnly(value);
  return date && toDateKey(date) === value ? value : null;
}

export function toMonthParam(monthStart) {
  return toDateKey(monthStart).slice(0, 7);
}

export function shiftMonth(monthStart, offset) {
  return new Date(monthStart.getFullYear(), monthStart.getMonth() + offset, 1);
}

/** The month's first and last day as 'YYYY-MM-DD': the range the calendar asks the API for. */
export function monthRange(monthStart) {
  const lastDay = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0);
  return { from: toDateKey(monthStart), to: toDateKey(lastDay) };
}

/** The month's days as 'YYYY-MM-DD', with null padding so each day sits under its weekday. */
export function monthCells(monthStart) {
  const leading = monthStart.getDay();
  const daysInMonth = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0).getDate();
  const days = Array.from({ length: daysInMonth }, (_, index) =>
    toDateKey(new Date(monthStart.getFullYear(), monthStart.getMonth(), index + 1))
  );
  const trailing = (DAYS_PER_WEEK - ((leading + daysInMonth) % DAYS_PER_WEEK)) % DAYS_PER_WEEK;
  return [...Array(leading).fill(null), ...days, ...Array(trailing).fill(null)];
}

export function isInMonth(dateKey, monthStart) {
  return Boolean(dateKey) && dateKey.startsWith(toMonthParam(monthStart));
}

export function groupItemsByDate(items) {
  const groups = {};
  items.forEach((item) => {
    groups[item.date] = [...(groups[item.date] ?? []), item];
  });
  return groups;
}

export function countItemsByType(items) {
  const counts = Object.fromEntries(CALENDAR_ITEM_TYPES.map((type) => [type, 0]));
  items.forEach((item) => {
    counts[item.type] += 1;
  });
  return counts;
}

/** A warranty and an AMC can end on the same day for one appliance, so the title is part of the key. */
export function calendarItemKey(item) {
  return `${item.type}-${item.reference_id}-${item.date}-${item.title}`;
}

/** The hidden-types URL value as a list, ignoring unknown types. */
export function parseHiddenTypes(value) {
  return String(value || '')
    .split(HIDDEN_TYPES_SEPARATOR)
    .filter((type) => CALENDAR_ITEM_TYPES.includes(type));
}

export function toggleHiddenType(hiddenTypes, type) {
  const next = hiddenTypes.includes(type) ? hiddenTypes.filter((hidden) => hidden !== type) : [...hiddenTypes, type];
  return next.join(HIDDEN_TYPES_SEPARATOR);
}

/** Form fields hold strings; a new event starts on `defaultDate`. */
export function toEventForm(event, defaultDate) {
  return {
    title: toFormText(event?.title),
    event_type: event?.event_type ?? EVENT_TYPE_DEFAULT,
    event_date: event?.event_date ?? defaultDate ?? '',
    event_time: toFormText(event?.event_time),
    location: toFormText(event?.location),
    related_user_id: toFormText(event?.related_user_id),
    is_recurring_yearly: event?.is_recurring_yearly ?? false,
    description: toFormText(event?.description),
  };
}

export function toEventPayload(form) {
  return {
    title: form.title.trim(),
    event_type: form.event_type,
    event_date: form.event_date,
    event_time: form.event_time || null,
    location: form.location.trim(),
    related_user_id: form.related_user_id ? Number(form.related_user_id) : null,
    is_recurring_yearly: form.is_recurring_yearly,
    description: form.description.trim(),
  };
}

/** The API's checks that need no lookup, shown before a round trip; '' when the form is valid. */
export function validateEventForm(form) {
  if (!form.title.trim()) return 'Enter a name for the event.';
  if (!form.event_date) return 'Choose the date of the event.';
  return '';
}
