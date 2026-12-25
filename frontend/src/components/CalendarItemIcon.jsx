import { CALENDAR_ITEM_TYPE } from '../constants/calendar';
import { CALENDAR_ITEM_VIEW, EVENT_TYPE_ICON } from './calendarItemViews';

/** What marks a calendar item: an event its event type's icon, anything else its kind's. */
export default function CalendarItemIcon({ item, className = '', size = 18 }) {
  const Icon =
    (item.type === CALENDAR_ITEM_TYPE.event && EVENT_TYPE_ICON[item.details.event_type]) ||
    CALENDAR_ITEM_VIEW[item.type].icon;
  return <Icon className={className} size={size} />;
}
