import { useId, useState } from 'react';
import { CALENDAR_ITEM_VIEW } from '../../components/calendarItemViews';
import { CalendarIcon, ChevronDownIcon } from '../../components/Icons';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import Skeleton from '../../components/ui/Skeleton';
import { Timeline, TimelineItem } from '../../components/ui/Timeline';
import { CALENDAR_UPCOMING_DAYS, UPCOMING_PREVIEW_COUNT } from '../../constants/calendar';
import { useCalendar } from '../../hooks/useCalendar';
import { calendarItemKey, upcomingRange } from '../../utils/calendar';
import { classNames } from '../../utils/classNames';
import { daysFromToday, formatRelativeDays } from '../../utils/date';

const SKELETON_ROWS = 3;

function UpcomingSkeleton() {
  return (
    <ul className="agenda-list" aria-hidden="true">
      {Array.from({ length: SKELETON_ROWS }, (_, index) => (
        <li key={index} className="agenda-item agenda-item--skeleton">
          <Skeleton width={42} height={44} />
          <span className="agenda-item-body">
            <Skeleton width="60%" />
            <Skeleton width="40%" height={11} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Everything from tomorrow through the next CALENDAR_UPCOMING_DAYS, soonest first, whatever month the
 * grid shows. Hidden kinds stay hidden here too. "View all" lists the rest in place.
 */
export default function UpcomingEvents({ hiddenTypes, onOpenItem }) {
  const titleId = useId();
  const [isExpanded, setIsExpanded] = useState(false);
  const query = useCalendar(upcomingRange(CALENDAR_UPCOMING_DAYS));
  const items = (query.data?.items ?? []).filter((item) => !hiddenTypes.includes(item.type));
  const visibleItems = isExpanded ? items : items.slice(0, UPCOMING_PREVIEW_COUNT);
  const canExpand = items.length > UPCOMING_PREVIEW_COUNT;

  function renderBody() {
    if (query.isPending) return <UpcomingSkeleton />;
    if (query.isError) {
      return (
        <ErrorState
          title="Could not load what’s coming up"
          error={query.error}
          onRetry={query.refetch}
          retrying={query.isFetching}
        />
      );
    }
    if (items.length === 0) {
      return (
        <EmptyState
          title="Nothing coming up"
          description={
            hiddenTypes.length > 0
              ? 'Some kinds of item are turned off above.'
              : `Nothing is planned or due in the next ${CALENDAR_UPCOMING_DAYS} days.`
          }
        />
      );
    }
    return (
      <Timeline>
        {visibleItems.map((item) => (
          <TimelineItem key={calendarItemKey(item)} date={item.date} aside={formatRelativeDays(daysFromToday(item.date))}>
            <button type="button" className="upcoming-title" onClick={() => onOpenItem(item)}>
              {item.title}
            </button>
            <span className="upcoming-meta">{CALENDAR_ITEM_VIEW[item.type].describe(item)}</span>
          </TimelineItem>
        ))}
      </Timeline>
    );
  }

  return (
    <Card className="calendar-side-card" aria-labelledby={titleId} aria-busy={query.isPending}>
      <div className="calendar-card-head">
        <div className="calendar-card-heading">
          <span className="calendar-card-icon calendar-card-icon--soft" aria-hidden="true">
            <CalendarIcon size={18} />
          </span>
          <div>
            <h3 id={titleId} className="calendar-card-title">
              Upcoming
            </h3>
            <p className="calendar-card-subtitle">The next {CALENDAR_UPCOMING_DAYS} days</p>
          </div>
        </div>
        {canExpand && (
          <button
            type="button"
            className="calendar-card-action"
            onClick={() => setIsExpanded((expanded) => !expanded)}
            aria-expanded={isExpanded}
          >
            <span>{isExpanded ? 'Show less' : 'View all'}</span>
            <ChevronDownIcon
              className={classNames('calendar-card-action-chevron', isExpanded && 'calendar-card-action-chevron--up')}
              size={13}
            />
          </button>
        )}
      </div>
      {renderBody()}
    </Card>
  );
}
