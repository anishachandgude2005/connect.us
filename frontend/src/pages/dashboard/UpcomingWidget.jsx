import { Link } from 'react-router';
import { CALENDAR_ITEM_VIEW } from '../../components/calendarItemViews';
import { DASHBOARD_UPCOMING_DAYS } from '../../constants/dashboard';
import { ROUTES, calendarDayPath } from '../../constants/routes';
import { calendarItemKey } from '../../utils/calendar';
import { daysFromToday, formatRelativeDays, parseDateOnly } from '../../utils/date';
import DashboardWidget from './DashboardWidget';

const WEEKDAY_FORMAT = { weekday: 'short' };

function UpcomingItem({ item }) {
  const view = CALENDAR_ITEM_VIEW[item.type];
  const day = parseDateOnly(item.date);
  return (
    <li className="list-row">
      <span className="list-row-left">
        <span className="date-pill" aria-hidden="true">
          <span className="date-pill-day">{day?.getDate()}</span>
          <span className="date-pill-weekday">{day?.toLocaleDateString('en-IN', WEEKDAY_FORMAT)}</span>
        </span>
        <span className="list-row-text">
          {/* Events have no page of their own; they open their day on the calendar. */}
          <Link to={view?.path?.(item) ?? calendarDayPath(item.date)} className="list-row-title list-row-link">
            {item.title}
          </Link>
          <span className="list-row-meta">{view?.describe(item)}</span>
        </span>
      </span>
      <span className="activity-time">{formatRelativeDays(daysFromToday(item.date))}</span>
    </li>
  );
}

export default function UpcomingWidget({ query }) {
  const upcoming = query.data?.upcoming;
  const items = upcoming?.items ?? [];
  const hasMore = Boolean(upcoming && upcoming.total > items.length);

  return (
    <DashboardWidget
      title="Coming up"
      subtitle={`Events, due dates, renewals and visits in the next ${DASHBOARD_UPCOMING_DAYS} days`}
      action={{ to: ROUTES.calendar, label: 'View calendar' }}
      query={query}
      isEmpty={items.length === 0}
      emptyState={{
        title: 'Nothing coming up',
        description: `No events, due dates or renewals in the next ${DASHBOARD_UPCOMING_DAYS} days.`,
      }}
      footer={hasMore && `Showing the next ${items.length} of ${upcoming.total}. The calendar has the rest.`}
    >
      <ul className="card-list">
        {items.map((item) => (
          <UpcomingItem key={calendarItemKey(item)} item={item} />
        ))}
      </ul>
    </DashboardWidget>
  );
}
