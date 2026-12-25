import '../../styles/Dashboard.css';
import { useDashboard } from '../../hooks/useDashboard';
import { useSession } from '../../hooks/useSession';
import DashboardHero from './DashboardHero';
import DashboardStats from './DashboardStats';
import MyTasksWidget from './MyTasksWidget';
import RecentActivityWidget from './RecentActivityWidget';
import UpcomingWidget from './UpcomingWidget';

export default function DashboardPage() {
  const { user } = useSession();
  const dashboardQuery = useDashboard();
  const isLoading = dashboardQuery.isPending;

  return (
    <div className="dashboard">
      <DashboardHero user={user} agenda={dashboardQuery.data?.agenda} isLoading={isLoading} />
      <DashboardStats counts={dashboardQuery.data?.counts} isLoading={isLoading} />
      <div className="dashboard-main">
        <UpcomingWidget query={dashboardQuery} />
        <MyTasksWidget query={dashboardQuery} user={user} />
      </div>
      <RecentActivityWidget query={dashboardQuery} />
    </div>
  );
}
