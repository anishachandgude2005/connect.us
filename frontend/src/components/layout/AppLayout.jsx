import { useState } from 'react';
import { Outlet, useNavigation } from 'react-router';
import Header from '../Header';
import Sidebar from '../Sidebar';
import { useSession } from '../../hooks/useSession';

export default function AppLayout() {
  const { user, family } = useSession();
  const navigation = useNavigation();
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
        <Header user={user} onOpenSidebar={() => setIsSidebarOpen(true)} />

        <main className="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
