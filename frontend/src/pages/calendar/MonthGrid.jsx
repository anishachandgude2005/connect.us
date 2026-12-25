import Skeleton from '../../components/ui/Skeleton';
import { DAY_CELL_MAX_ITEMS, WEEKDAY_LABELS } from '../../constants/calendar';
import { calendarItemKey, monthCells } from '../../utils/calendar';
import { formatLongDate } from '../../utils/date';
import { pluralize } from '../../utils/format';

function DayCell({ day, items, isToday, isSelected, isLoading, onSelect }) {
  const shownItems = items.slice(0, DAY_CELL_MAX_ITEMS);
  const moreCount = items.length - shownItems.length;
  const className = [
    'calendar-cell',
    'calendar-cell--date',
    isToday && 'calendar-cell--today',
    isSelected && 'calendar-cell--selected',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type="button"
      className={className}
      aria-pressed={isSelected}
      aria-label={[formatLongDate(day), isToday && 'today', items.length > 0 && pluralize(items.length, 'item')]
        .filter(Boolean)
        .join(', ')}
      onClick={() => onSelect(day)}
    >
      <span className="calendar-day-num">{Number(day.slice(-2))}</span>
      {isLoading ? (
        <Skeleton width="80%" height={8} />
      ) : (
        <span className="calendar-chips">
          {shownItems.map((item) => (
            <span key={calendarItemKey(item)} className={`calendar-chip calendar-chip--${item.type}`} title={item.title}>
              {item.title}
            </span>
          ))}
          {moreCount > 0 && <span className="calendar-more">+{moreCount} more</span>}
        </span>
      )}
    </button>
  );
}

/** One month of days; picking a day shows its items beside the grid. */
export default function MonthGrid({ month, itemsByDate, todayKey, selectedDay, onSelectDay, isLoading, isRefreshing }) {
  return (
    <div
      className={`calendar-month ${isRefreshing ? 'calendar-month--refreshing' : ''}`.trim()}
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
        {monthCells(month).map((day, index) =>
          day ? (
            <DayCell
              key={day}
              day={day}
              items={itemsByDate[day] ?? []}
              isToday={day === todayKey}
              isSelected={day === selectedDay}
              isLoading={isLoading}
              onSelect={onSelectDay}
            />
          ) : (
            <div key={`blank-${index}`} className="calendar-cell calendar-cell--empty" />
          )
        )}
      </div>
    </div>
  );
}
