import { useState } from 'react';
import { Outlet, useMatch, useNavigation } from 'react-router';
import Header from '../Header';
import Sidebar from '../Sidebar';
import { ROUTES } from '../../constants/routes';
import { useSession } from '../../hooks/useSession';

export default function AppLayout() {
  const { user, family } = useSession();
  const navigation = useNavigation();
  // The dashboard's banner greets the user, so the header doesn't say it twice.
  const isDashboard = Boolean(useMatch(ROUTES.dashboard));
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  return (
    <div className="app-shell">
      {/* The next page's code is still downloading; the current page stays until it arrives. */}
      {navigation.state === 'loading' && <div className="route-progress" role="progressbar" aria-label="Loading page" />}
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        familyName={family?.name}
      />

      <div className="main-area">
        <Header user={user} onOpenSidebar={() => setIsSidebarOpen(true)} showGreeting={!isDashboard} />

        <main className="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
