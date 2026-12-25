import { Link } from 'react-router';
import {
  ArrowUpRightIcon,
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

// Keys as the API's `counts` sends them; DASHBOARD_STAT_PATH says where each card leads.
const STAT_CARDS = [
  { key: 'members', label: 'Family members', icon: UsersIcon },
  { key: 'open_tasks', label: 'Open tasks', icon: CheckSquareIcon },
  { key: 'overdue_tasks', label: 'Overdue tasks', icon: ClockIcon },
  { key: 'documents_expiring', label: `Documents expiring within ${EXPIRY_WARNING_DAYS} days`, icon: FileTextIcon },
  { key: 'appliances_service_due', label: 'Appliances due for service', icon: WrenchIcon },
  { key: 'pending_purchases', label: 'Purchases waiting for review', icon: ShoppingBagIcon },
];

export default function DashboardStats({ counts, isLoading }) {
  return (
    <section className="stats-grid" aria-label="Key numbers" aria-busy={isLoading}>
      {STAT_CARDS.map(({ key, label, icon: Icon }) => (
        <Link key={key} to={DASHBOARD_STAT_PATH[key]} className="stat-card">
          <span className="stat-card-left">
            <span className="stat-icon-wrap">
              <Icon size={19} />
            </span>
            <span className="stat-text">
              <span className="stat-label">{label}</span>
              {isLoading ? <Skeleton width={36} height={24} /> : <span className="stat-value">{counts?.[key] ?? '—'}</span>}
            </span>
          </span>
          <ArrowUpRightIcon className="stat-arrow" size={16} />
        </Link>
      ))}
    </section>
  );
}
