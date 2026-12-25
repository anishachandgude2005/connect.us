import { Link } from 'react-router';
import { CALENDAR_ITEM_VIEW } from '../../components/calendarItemViews';
import { CalendarIcon } from '../../components/Icons';
import Badge from '../../components/ui/Badge';
import { Timeline, TimelineItem } from '../../components/ui/Timeline';
import { DASHBOARD_UPCOMING_DAYS } from '../../constants/dashboard';
import { ROUTES, calendarDayPath } from '../../constants/routes';
import { calendarItemKey } from '../../utils/calendar';
import { daysFromToday, formatRelativeDays } from '../../utils/date';
import DashboardWidget from './DashboardWidget';

function UpcomingItem({ item }) {
  const view = CALENDAR_ITEM_VIEW[item.type];
  const daysAway = daysFromToday(item.date);
  return (
    <TimelineItem date={item.date} aside={daysAway === 0 ? <Badge>Today</Badge> : formatRelativeDays(daysAway)}>
      {/* Events have no page of their own; they open their day on the calendar. */}
      <Link to={view?.path?.(item) ?? calendarDayPath(item.date)} className="list-row-title list-row-link">
        {item.title}
      </Link>
      <span className="list-row-meta">{view?.describe(item)}</span>
    </TimelineItem>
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
      icon={CalendarIcon}
      action={{ to: ROUTES.calendar, label: 'View calendar' }}
      query={query}
      isEmpty={items.length === 0}
      emptyState={{
        title: 'Nothing coming up',
        description: `No events, due dates or renewals in the next ${DASHBOARD_UPCOMING_DAYS} days.`,
      }}
      footer={hasMore && `Showing the next ${items.length} of ${upcoming.total}. The calendar has the rest.`}
    >
      <Timeline>
        {items.map((item) => (
          <UpcomingItem key={calendarItemKey(item)} item={item} />
        ))}
      </Timeline>
    </DashboardWidget>
  );
}
