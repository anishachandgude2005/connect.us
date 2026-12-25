import { Link } from 'react-router';
import { CalendarIcon, CheckSquareIcon, FileTextIcon, ShoppingBagIcon, WrenchIcon } from '../../components/Icons';
import { ACTIVITY_PATH, ACTIVITY_TYPE } from '../../constants/dashboard';
import { formatTimeAgo } from '../../utils/date';
import DashboardWidget from './DashboardWidget';

const ACTIVITY_ICON = {
  [ACTIVITY_TYPE.task]: CheckSquareIcon,
  [ACTIVITY_TYPE.document]: FileTextIcon,
  [ACTIVITY_TYPE.purchase]: ShoppingBagIcon,
  [ACTIVITY_TYPE.event]: CalendarIcon,
  [ACTIVITY_TYPE.appliance]: WrenchIcon,
  [ACTIVITY_TYPE.maintenance]: WrenchIcon,
};

function ActivityItem({ item }) {
  const Icon = ACTIVITY_ICON[item.type] ?? CheckSquareIcon;
  const toPath = ACTIVITY_PATH[item.type];
  return (
    <li className="list-row">
      <span className="list-row-left">
        <span className="activity-icon-wrap" aria-hidden="true">
          <Icon size={16} />
        </span>
        {toPath ? (
          <Link to={toPath(item.reference_id)} className="list-row-title list-row-title--wrap list-row-link">
            {item.summary}
          </Link>
        ) : (
          <span className="list-row-title list-row-title--wrap">{item.summary}</span>
        )}
      </span>
      <time className="activity-time" dateTime={item.at}>
        {formatTimeAgo(item.at)}
      </time>
    </li>
  );
}

export default function RecentActivityWidget({ query }) {
  const activity = query.data?.recent_activity ?? [];
  return (
    <DashboardWidget
      title="Recent activity"
      subtitle="The latest changes across the family"
      query={query}
      isEmpty={activity.length === 0}
      emptyState={{ title: 'No activity yet', description: 'New tasks, documents, requests and events show up here.' }}
    >
      <ul className="card-list">
        {activity.map((item) => (
          <ActivityItem key={`${item.type}-${item.reference_id}-${item.summary}`} item={item} />
        ))}
      </ul>
    </DashboardWidget>
  );
}
