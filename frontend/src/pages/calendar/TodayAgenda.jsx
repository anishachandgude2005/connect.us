import CalendarItemIcon from '../../components/CalendarItemIcon';
import { CALENDAR_ITEM_VIEW } from '../../components/calendarItemViews';
import { CalendarIcon, ChevronRightIcon, StarIcon } from '../../components/Icons';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import Skeleton from '../../components/ui/Skeleton';
import { calendarItemKey } from '../../utils/calendar';
import { daysFromToday, formatRelativeDays, formatWeekdayDate } from '../../utils/date';

const SKELETON_ROWS = 2;

function AgendaItem({ item, onOpen }) {
  const view = CALENDAR_ITEM_VIEW[item.type];
  return (
    <li>
      <button type="button" className={`agenda-item agenda-item--${item.type}`} onClick={() => onOpen(item)}>
        <span className={`agenda-item-icon calendar-tone--${item.type}`} aria-hidden="true">
          <CalendarItemIcon item={item} size={18} />
        </span>
        <span className="agenda-item-body">
          <span className="agenda-item-title">{item.title}</span>
          <span className="agenda-item-meta">{view.describe(item)}</span>
        </span>
        <span className="agenda-item-open" aria-hidden="true">
          <ChevronRightIcon size={16} />
        </span>
      </button>
    </li>
  );
}

function AgendaEmpty({ day, isToday, hasHiddenTypes, canAddEvents, onAddEvent }) {
  return (
    <EmptyState
      title={isToday ? 'Nothing planned for today' : 'Nothing on this day'}
      description={hasHiddenTypes ? 'Some kinds of item are turned off above.' : 'Enjoy the free time.'}
      action={
        canAddEvents && (
          <Button variant="outlined" color="neutral" onClick={() => onAddEvent(day)}>
            Add an event
          </Button>
        )
      }
    />
  );
}

/**
 * Everything on the picked day: today until another day is picked, so it opens as the Today card.
 * Each item opens its details.
 */
export default function TodayAgenda({ day, items, isLoading, hasHiddenTypes, canAddEvents, onOpenItem, onAddEvent }) {
  const daysAway = daysFromToday(day);
  const isToday = daysAway === 0;
  const HeadingIcon = isToday ? StarIcon : CalendarIcon;

  function renderBody() {
    if (isLoading) {
      return (
        <ul className="agenda-list" aria-hidden="true">
          {Array.from({ length: SKELETON_ROWS }, (_, index) => (
            <li key={index} className="agenda-item agenda-item--skeleton">
              <Skeleton width={40} height={40} />
              <span className="agenda-item-body">
                <Skeleton width="60%" />
                <Skeleton width="40%" height={11} />
              </span>
            </li>
          ))}
        </ul>
      );
    }
    if (items.length === 0) {
      return (
        <AgendaEmpty
          day={day}
          isToday={isToday}
          hasHiddenTypes={hasHiddenTypes}
          canAddEvents={canAddEvents}
          onAddEvent={onAddEvent}
        />
      );
    }
    return (
      <ul className="agenda-list">
        {items.map((item) => (
          <AgendaItem key={calendarItemKey(item)} item={item} onOpen={onOpenItem} />
        ))}
      </ul>
    );
  }

  return (
    <Card className="calendar-side-card" aria-labelledby="calendar-agenda-title" aria-busy={isLoading}>
      <div className="calendar-card-head">
        <div className="calendar-card-heading">
          <span className="calendar-card-icon calendar-card-icon--soft" aria-hidden="true">
            <HeadingIcon size={18} />
          </span>
          <h3 id="calendar-agenda-title" className="calendar-card-title">
            {formatRelativeDays(daysAway)}
          </h3>
        </div>
        <time className="calendar-agenda-date" dateTime={day}>
          {formatWeekdayDate(day)}
        </time>
      </div>
      {renderBody()}
    </Card>
  );
}
