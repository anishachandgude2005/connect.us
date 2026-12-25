import Button from '../../components/ui/Button';
import Skeleton from '../../components/ui/Skeleton';
import { CALENDAR_ITEM_TYPE_LABEL, CALENDAR_ITEM_TYPES } from '../../constants/calendar';
import { classNames } from '../../utils/classNames';

/**
 * One pill per kind of item: its colour key, how many fall in the visible month, and a switch that
 * shows or hides it. Several can be off at once; "Show all" turns them all back on.
 */
export default function CalendarFilters({ counts, hiddenTypes, isLoading, onToggle, onShowAll }) {
  return (
    <div className="calendar-filters">
      <div className="calendar-filter-list" role="group" aria-label="Show on the calendar">
        {CALENDAR_ITEM_TYPES.map((type) => {
          const isShown = !hiddenTypes.includes(type);
          return (
            <button
              key={type}
              type="button"
              className={classNames(`calendar-filter calendar-tone--${type}`, !isShown && 'calendar-filter--off')}
              aria-pressed={isShown}
              onClick={() => onToggle(type)}
            >
              <span className="calendar-swatch" aria-hidden="true" />
              <span className="calendar-filter-label">{CALENDAR_ITEM_TYPE_LABEL[type]}</span>
              {isLoading ? (
                <Skeleton width={18} height={14} />
              ) : (
                <span className="calendar-filter-count">{counts[type]}</span>
              )}
            </button>
          );
        })}
      </div>
      {hiddenTypes.length > 0 && (
        <Button variant="text" className="calendar-filter-reset" onClick={onShowAll}>
          Show all
        </Button>
      )}
    </div>
  );
}
