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
      <DashboardHero agenda={dashboardQuery.data?.agenda} isLoading={isLoading} />
      <DashboardStats counts={dashboardQuery.data?.counts} isLoading={isLoading} />
      <section className="content-grid">
        <UpcomingWidget query={dashboardQuery} />
        <MyTasksWidget query={dashboardQuery} user={user} />
      </section>
      <RecentActivityWidget query={dashboardQuery} />
    </div>
  );
}
