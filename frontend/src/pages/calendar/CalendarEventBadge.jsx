import CalendarItemIcon from '../../components/CalendarItemIcon';

/** One item in a day cell, in its type's colour; opens the item's details. */
export default function CalendarEventBadge({ item, onOpen }) {
  return (
    <button
      type="button"
      className={`calendar-chip calendar-tone--${item.type}`}
      title={item.title}
      onClick={() => onOpen(item)}
    >
      <CalendarItemIcon item={item} className="calendar-chip-icon" size={12} />
      <span className="calendar-chip-text">{item.title}</span>
    </button>
  );
}
