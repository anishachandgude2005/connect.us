import { Link } from 'react-router';
import CalendarItemIcon from '../../components/CalendarItemIcon';
import { CALENDAR_ITEM_VIEW } from '../../components/calendarItemViews';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { CALENDAR_ITEM_TYPE } from '../../constants/calendar';
import { formatLongDate } from '../../utils/date';

/**
 * One calendar item's details at the right edge. An event is edited or deleted here by admins; any
 * other item links to its own page, where it is managed.
 */
export default function EventDetailsDrawer({ item, canEditEvents, onClose, onEditEvent, onDeleteEvent }) {
  const view = CALENDAR_ITEM_VIEW[item.type];
  const path = view.path?.(item);
  const event = item.type === CALENDAR_ITEM_TYPE.event ? item.details : null;
  const fields = view.fields(item).filter(({ value }) => value);

  return (
    <Modal title={item.title} onClose={onClose} variant="drawer">
      <div className="drawer-summary">
        <span className={`drawer-summary-icon calendar-tone--${item.type}`} aria-hidden="true">
          <CalendarItemIcon item={item} size={22} />
        </span>
        <div className="drawer-summary-text">
          <span className={`calendar-type-badge calendar-tone--${item.type}`}>{view.category(item)}</span>
          <time className="drawer-summary-date" dateTime={item.date}>
            {formatLongDate(item.date)}
          </time>
        </div>
      </div>

      <dl className="drawer-fields">
        {fields.map(({ label, value }) => (
          <div key={label} className="drawer-field">
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      {(path || (event && canEditEvents)) && (
        <div className="drawer-actions">
          {path && (
            <Button as={Link} to={path}>
              {view.linkLabel}
            </Button>
          )}
          {event && canEditEvents && (
            <>
              <Button variant="outlined" color="neutral" onClick={() => onEditEvent(event)}>
                Edit event
              </Button>
              <Button variant="soft" color="danger" onClick={() => onDeleteEvent(event)}>
                Delete event
              </Button>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}
