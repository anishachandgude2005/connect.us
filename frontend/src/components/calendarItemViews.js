import { CALENDAR_ITEM_TYPE } from '../constants/calendar';
import { applianceDetailPath, documentPath, taskPath } from '../constants/routes';
import { formatTime } from '../utils/date';
import {
  CakeIcon,
  CheckSquareIcon,
  FileTextIcon,
  HeartIcon,
  ShieldCheckIcon,
  SparklesIcon,
  StarIcon,
  UtensilsIcon,
  WrenchIcon,
} from './Icons';

// Keys are EVENT_TYPES; an event of any other type takes the event view's own icon.
export const EVENT_TYPE_ICON = {
  Birthday: CakeIcon,
  Anniversary: HeartIcon,
  'Family Function': UtensilsIcon,
  Festival: SparklesIcon,
  Other: StarIcon,
};

// Keys as the calendar API sends `details.cover`.
const COVER_LABEL = { warranty: 'Warranty', amc: 'AMC' };

function joinParts(parts) {
  return parts.filter(Boolean).join(' · ');
}

/**
 * How each calendar item reads: `describe` is its one-line summary in a list (the calendar's agenda
 * and Upcoming, the dashboard's Coming up), `category` and `fields` fill its details drawer (empty
 * values are left out), and `icon` marks it (CalendarItemIcon). Its title leads to `path`, labelled
 * `linkLabel`. Events have no page of their own: the calendar edits them in place, and other pages
 * link to their day with calendarDayPath.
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
    category: ({ details }) => details.event_type,
    fields: ({ details }) => [
      { label: 'Time', value: formatTime(details.event_time) || 'All day' },
      { label: 'Repeats', value: details.is_recurring_yearly ? 'Every year' : 'Does not repeat' },
      { label: 'For', value: details.related_user_name },
      { label: 'Location', value: details.location },
      { label: 'Notes', value: details.description },
      { label: 'Added by', value: details.created_by_name },
    ],
    icon: StarIcon,
    path: null,
    linkLabel: '',
  },
  [CALENDAR_ITEM_TYPE.task]: {
    describe: ({ details }) =>
      joinParts([`Task for ${details.assigned_name}`, `${details.priority} priority`, details.status]),
    category: () => 'Task due',
    fields: ({ details }) => [
      { label: 'Assigned to', value: details.assigned_name },
      { label: 'Priority', value: details.priority },
      { label: 'Status', value: details.status },
    ],
    icon: CheckSquareIcon,
    path: (item) => taskPath(item.reference_id),
    linkLabel: 'Open task',
  },
  [CALENDAR_ITEM_TYPE.document]: {
    describe: ({ details }) =>
      joinParts([details.category, details.owner_name ? `Belongs to ${details.owner_name}` : 'Family document']),
    category: () => 'Document expires',
    fields: ({ details }) => [
      { label: 'Document', value: details.name },
      { label: 'Category', value: details.category },
      { label: 'Belongs to', value: details.owner_name || 'The whole family' },
    ],
    icon: FileTextIcon,
    path: (item) => documentPath(item.reference_id),
    linkLabel: 'Open document',
  },
  [CALENDAR_ITEM_TYPE.appliance]: {
    describe: () => 'Appliance cover',
    category: ({ details }) => `${COVER_LABEL[details.cover] ?? 'Cover'} ends`,
    fields: ({ details }) => [
      { label: 'Appliance', value: details.name },
      { label: 'Cover', value: COVER_LABEL[details.cover] },
    ],
    icon: ShieldCheckIcon,
    path: (item) => applianceDetailPath(item.reference_id),
    linkLabel: 'Open appliance',
  },
  [CALENDAR_ITEM_TYPE.maintenance]: {
    describe: ({ details }) => joinParts(['Maintenance visit', details.service_provider]),
    category: () => 'Maintenance visit',
    fields: ({ details }) => [
      { label: 'Appliance', value: details.appliance_name },
      { label: 'Visit', value: details.maintenance_type },
      { label: 'Service provider', value: details.service_provider },
    ],
    icon: WrenchIcon,
    path: (item) => applianceDetailPath(item.details.appliance_id),
    linkLabel: 'Open appliance',
  },
};
