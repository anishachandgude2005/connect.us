import Skeleton from '../../components/ui/Skeleton';
import { DAY_CELL_MAX_ITEMS } from '../../constants/calendar';
import { calendarItemKey } from '../../utils/calendar';
import { formatLongDate } from '../../utils/date';
import { pluralize } from '../../utils/format';
import CalendarEventBadge from './CalendarEventBadge';

/** One day: picking it shows its agenda; its badges open their item. */
export default function CalendarDayCell({ day, items, isToday, isSelected, isOutsideMonth, isLoading, onSelect, onOpenItem }) {
  // Past the cap, the last line says "+N more" instead, so every cell keeps the same height.
  const shownItems = items.length > DAY_CELL_MAX_ITEMS ? items.slice(0, DAY_CELL_MAX_ITEMS - 1) : items;
  const moreCount = items.length - shownItems.length;
  const className = [
    'calendar-cell',
    isOutsideMonth && 'calendar-cell--outside',
    isToday && 'calendar-cell--today',
    isSelected && 'calendar-cell--selected',
  ]
    .filter(Boolean)
    .join(' ');
  const label = [formatLongDate(day), isToday && 'today', items.length > 0 && pluralize(items.length, 'item')]
    .filter(Boolean)
    .join(', ');

  return (
    <div className={className}>
      {/* Covers the whole cell, so a click anywhere picks the day; the badges sit above it. */}
      <button
        type="button"
        className="calendar-cell-select"
        aria-pressed={isSelected}
        aria-label={label}
        onClick={() => onSelect(day)}
      />
      <span className="calendar-day-num" aria-hidden="true">
        {Number(day.slice(-2))}
      </span>
      {isLoading ? (
        <Skeleton width="80%" height={8} />
      ) : (
        <span className="calendar-chips">
          {shownItems.map((item) => (
            <CalendarEventBadge key={calendarItemKey(item)} item={item} onOpen={onOpenItem} />
          ))}
          {moreCount > 0 && (
            <button
              type="button"
              className="calendar-more"
              onClick={() => onSelect(day)}
              aria-label={`Show all ${items.length} items on ${formatLongDate(day)}`}
            >
              +{moreCount} more
            </button>
          )}
        </span>
      )}
    </div>
  );
}
