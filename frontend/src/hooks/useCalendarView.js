import { CALENDAR_PARAMS } from '../constants/calendar';
import {
  isInMonth,
  parseDayParam,
  parseHiddenTypes,
  parseMonth,
  shiftMonth,
  toggleHiddenType,
  toMonthParam,
} from '../utils/calendar';
import { parseDateOnly, toDateKey, todayInputValue } from '../utils/date';
import { useListParams } from './useListParams';

/**
 * What the calendar shows, kept in the URL so back and forward step through months and a link (a
 * reminder, the dashboard) can open one day: the month, the picked day and the hidden item types.
 */
export function useCalendarView() {
  const { filters, setFilter, setFilters } = useListParams(Object.values(CALENDAR_PARAMS));
  const selectedDay = parseDayParam(filters[CALENDAR_PARAMS.day]);
  const month = parseMonth(filters[CALENDAR_PARAMS.month], parseDateOnly(selectedDay) ?? new Date());
  const hiddenTypes = parseHiddenTypes(filters[CALENDAR_PARAMS.hiddenTypes]);
  const todayKey = todayInputValue();
  // A day picked in another month gives way to today, or to the 1st when today is elsewhere too.
  const activeDay = [selectedDay, todayKey].find((day) => isInMonth(day, month)) ?? toDateKey(month);

  function showMonth(offset) {
    setFilter(CALENDAR_PARAMS.month, toMonthParam(shiftMonth(month, offset)));
  }

  // Picking a day replaces the history entry, so back still steps through months, not clicks. A day
  // of the month either side opens that month instead, as a new entry like the arrows.
  function selectDay(day) {
    if (isInMonth(day, month)) setFilters({ [CALENDAR_PARAMS.day]: day }, { replace: true });
    else setFilters({ [CALENDAR_PARAMS.month]: '', [CALENDAR_PARAMS.day]: day });
  }

  function showToday() {
    setFilters({ [CALENDAR_PARAMS.month]: '', [CALENDAR_PARAMS.day]: '' });
  }

  return {
    month,
    activeDay,
    todayKey,
    hiddenTypes,
    showMonth,
    selectDay,
    showToday,
    toggleType: (type) => setFilter(CALENDAR_PARAMS.hiddenTypes, toggleHiddenType(hiddenTypes, type)),
    showAllTypes: () => setFilter(CALENDAR_PARAMS.hiddenTypes, ''),
  };
}
