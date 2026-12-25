import { CALENDAR_ITEM_TYPE } from '../constants/calendar';
import { applianceDetailPath, documentPath, taskPath } from '../constants/routes';
import { formatTime } from '../utils/date';

function joinParts(parts) {
  return parts.filter(Boolean).join(' · ');
}

/**
 * How each calendar item reads in a list (the calendar's day agenda, the dashboard's Coming up),
 * and where its title leads. Events have no page of their own: the calendar edits them in place,
 * and other pages link to their day with calendarDayPath.
 */
export const CALENDAR_ITEM_VIEW = {
  [CALENDAR_ITEM_TYPE.event]: {
    describe: ({ details }) =>
      joinParts([
        details.event_type,
        formatTime(details.event_time) || 'All day',
        details.location,
        details.related_user_name && `For ${details.related_user_name}`,
        details.is_recurring_yearly && 'Every year',
      ]),
    path: null,
  },
  [CALENDAR_ITEM_TYPE.task]: {
    describe: ({ details }) =>
      joinParts([`Task for ${details.assigned_name}`, `${details.priority} priority`, details.status]),
    path: (item) => taskPath(item.reference_id),
  },
  [CALENDAR_ITEM_TYPE.document]: {
    describe: ({ details }) =>
      joinParts([details.category, details.owner_name ? `Belongs to ${details.owner_name}` : 'Family document']),
    path: (item) => documentPath(item.reference_id),
  },
  [CALENDAR_ITEM_TYPE.appliance]: {
    describe: () => 'Appliance cover',
    path: (item) => applianceDetailPath(item.reference_id),
  },
  [CALENDAR_ITEM_TYPE.maintenance]: {
    describe: ({ details }) => joinParts(['Maintenance visit', details.service_provider]),
    path: (item) => applianceDetailPath(item.details.appliance_id),
  },
};
