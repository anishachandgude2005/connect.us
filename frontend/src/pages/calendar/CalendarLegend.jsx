import { CALENDAR_ITEM_TYPE_LABEL, CALENDAR_ITEM_TYPES } from '../../constants/calendar';

/** The colour key, which also turns each kind of item on or off. `counts` cover the visible month. */
export default function CalendarLegend({ counts, hiddenTypes, isLoading, onToggle }) {
  return (
    <div className="calendar-legend" role="group" aria-label="Show on the calendar">
      {CALENDAR_ITEM_TYPES.map((type) => {
        const isShown = !hiddenTypes.includes(type);
        return (
          <button
            key={type}
            type="button"
            className={`calendar-legend-item ${isShown ? '' : 'calendar-legend-item--off'}`.trim()}
            aria-pressed={isShown}
            onClick={() => onToggle(type)}
          >
            <span className={`calendar-swatch calendar-swatch--${type}`} aria-hidden="true" />
            {CALENDAR_ITEM_TYPE_LABEL[type]}
            {!isLoading && <span className="calendar-legend-count">{counts[type]}</span>}
          </button>
        );
      })}
    </div>
  );
}
