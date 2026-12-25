import { WEEKDAY_LABELS } from '../../constants/calendar';
import { isInMonth, monthCells } from '../../utils/calendar';
import { classNames } from '../../utils/classNames';
import CalendarDayCell from './CalendarDayCell';

/** The month's whole weeks; the days of the months either side are dimmed. */
export default function CalendarGrid({
  month,
  itemsByDate,
  todayKey,
  selectedDay,
  onSelectDay,
  onOpenItem,
  isLoading,
  isRefreshing,
}) {
  return (
    <div
      className={classNames('calendar-month', isRefreshing && 'calendar-month--refreshing')}
      aria-busy={isLoading || isRefreshing}
    >
      <div className="calendar-weekdays" aria-hidden="true">
        {WEEKDAY_LABELS.map((weekday) => (
          <div key={weekday} className="calendar-weekday">
            {weekday}
          </div>
        ))}
      </div>
      <div className="calendar-grid">
        {monthCells(month).map((day) => (
          <CalendarDayCell
            key={day}
            day={day}
            items={itemsByDate[day] ?? []}
            isToday={day === todayKey}
            isSelected={day === selectedDay}
            isOutsideMonth={!isInMonth(day, month)}
            isLoading={isLoading}
            onSelect={onSelectDay}
            onOpenItem={onOpenItem}
          />
        ))}
      </div>
    </div>
  );
}
