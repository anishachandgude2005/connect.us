import { Link } from 'react-router';
import { CALENDAR_ITEM_VIEW } from '../../components/calendarItemViews';
import EmptyState from '../../components/ui/EmptyState';
import Skeleton from '../../components/ui/Skeleton';
import { CALENDAR_ITEM_TYPE } from '../../constants/calendar';
import { calendarItemKey } from '../../utils/calendar';
import { daysFromToday, formatLongDate, formatRelativeDays } from '../../utils/date';

const SKELETON_ROWS = 3;

function AgendaItem({ item, context }) {
  const view = CALENDAR_ITEM_VIEW[item.type];
  const path = view.path?.(item);
  const event = item.type === CALENDAR_ITEM_TYPE.event ? item.details : null;

  return (
    <li className="agenda-item">
      <span className={`calendar-swatch calendar-swatch--${item.type}`} aria-hidden="true" />
      <div className="agenda-item-body">
        <div className="cell-title">
          {path ? (
            <Link to={path} className="cell-link cell-link--underline">
              {item.title}
            </Link>
          ) : (
            item.title
          )}
        </div>
        <div className="cell-subtitle">{view.describe(item)}</div>
        {event?.description && <p className="agenda-item-notes">{event.description}</p>}
      </div>
      {event && context.isAdmin && (
        <span className="table-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => context.onEditEvent(event)}
            aria-label={`Edit ${item.title}`}
          >
            Edit
          </button>
          <button
            type="button"
            className="btn-danger-soft"
            onClick={() => context.onDeleteEvent(event)}
            aria-label={`Delete ${item.title}`}
          >
            Delete
          </button>
        </span>
      )}
    </li>
  );
}

/** Everything on one day. `context`: { isAdmin, onEditEvent(event), onDeleteEvent(event) }. */
export default function DayAgenda({ day, items, isLoading, hasHiddenTypes, context }) {
  return (
    <section className="card calendar-agenda" aria-labelledby="calendar-agenda-title" aria-busy={isLoading}>
      <div className="table-toolbar">
        <div>
          <h3 id="calendar-agenda-title" className="panel-title">
            {formatLongDate(day)}
          </h3>
          <p className="panel-subtitle">{formatRelativeDays(daysFromToday(day))}</p>
        </div>
      </div>

      {isLoading && (
        <ul className="agenda-list">
          {Array.from({ length: SKELETON_ROWS }, (_, index) => (
            <li key={index} className="agenda-item">
              <Skeleton width={10} height={10} />
              <div className="agenda-item-body">
                <Skeleton width="60%" />
                <Skeleton width="40%" height={11} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {!isLoading && items.length === 0 && (
        <EmptyState
          title="Nothing on this day"
          description={hasHiddenTypes ? 'Some kinds of item are turned off above.' : undefined}
        />
      )}
      {!isLoading && items.length > 0 && (
        <ul className="agenda-list">
          {items.map((item) => (
            <AgendaItem key={calendarItemKey(item)} item={item} context={context} />
          ))}
        </ul>
      )}
    </section>
  );
}
