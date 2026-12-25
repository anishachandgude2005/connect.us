import { Link } from 'react-router';
import {
  ArrowRightIcon,
  CheckSquareIcon,
  ClockIcon,
  FileTextIcon,
  ShoppingBagIcon,
  UsersIcon,
  WrenchIcon,
} from '../../components/Icons';
import Skeleton from '../../components/ui/Skeleton';
import { DASHBOARD_STAT_PATH } from '../../constants/dashboard';
import { EXPIRY_WARNING_DAYS } from '../../constants/expiry';

const STAT_TONE_CLASS = {
  danger: 'stat-value--danger',
  warning: 'stat-value--warning',
};

// Keys as the API's `counts` sends them; DASHBOARD_STAT_PATH says where each leads. `tone` colours a count above zero.
const PRIMARY_STATS = [
  { key: 'members', label: 'Family members', icon: UsersIcon },
  { key: 'open_tasks', label: 'Open tasks', icon: CheckSquareIcon },
  { key: 'overdue_tasks', label: 'Overdue tasks', icon: ClockIcon, tone: 'danger' },
  { key: 'documents_expiring', label: `Documents expiring within ${EXPIRY_WARNING_DAYS} days`, icon: FileTextIcon, tone: 'warning' },
];

// Less pressing than the four above, so they sit underneath as a compact row.
const SECONDARY_STATS = [
  { key: 'appliances_service_due', label: 'Appliances due for service', icon: WrenchIcon },
  { key: 'pending_purchases', label: 'Purchases waiting for review', icon: ShoppingBagIcon },
];

function valueClass(value, tone) {
  return value > 0 && tone ? `stat-value ${STAT_TONE_CLASS[tone]}` : 'stat-value';
}

export default function DashboardStats({ counts, isLoading }) {
  return (
    <section className="dashboard-stats" aria-label="Key numbers" aria-busy={isLoading}>
      <div className="stats-grid">
        {PRIMARY_STATS.map(({ key, label, icon: Icon, tone }) => (
          <Link key={key} to={DASHBOARD_STAT_PATH[key]} className="stat-card">
            <span className="stat-icon-wrap" aria-hidden="true">
              <Icon size={22} />
            </span>
            <span className="stat-text">
              <span className="stat-label">{label}</span>
              {isLoading ? (
                <Skeleton width={36} height={26} />
              ) : (
                <span className={valueClass(counts?.[key], tone)}>{counts?.[key] ?? '—'}</span>
              )}
            </span>
            <span className="stat-arrow" aria-hidden="true">
              <ArrowRightIcon size={14} />
            </span>
          </Link>
        ))}
      </div>

      <div className="secondary-stats">
        {SECONDARY_STATS.map(({ key, label, icon: Icon }) => (
          <Link key={key} to={DASHBOARD_STAT_PATH[key]} className="secondary-stat">
            <Icon className="secondary-stat-icon" size={16} />
            <span className="secondary-stat-label">{label}</span>
            {isLoading ? (
              <Skeleton width={18} height={16} />
            ) : (
              <span className="secondary-stat-value">{counts?.[key] ?? '—'}</span>
            )}
            <ArrowRightIcon className="secondary-stat-arrow" size={12} />
          </Link>
        ))}
      </div>
    </section>
  );
}
