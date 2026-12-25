import { useState } from 'react';
import { Outlet, useLocation, useMatches, useNavigation } from 'react-router';
import Header from '../Header';
import Sidebar from '../Sidebar';
import { useSession } from '../../hooks/useSession';

export default function AppLayout() {
  const { user, family } = useSession();
  const location = useLocation();
  const matches = useMatches();
  const navigation = useNavigation();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [legacySearch, setLegacySearch] = useState({ path: '', query: '' });

  // The header search only drives pages that have not been rebuilt yet; rebuilt pages own their search.
  const showLegacySearch = matches.some((match) => match.handle?.legacySearch);
  // A query typed on one page must not silently filter the next one.
  const searchQuery = legacySearch.path === location.pathname ? legacySearch.query : '';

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
        <Header
          user={user}
          showSearch={showLegacySearch}
          searchQuery={searchQuery}
          onSearchChange={(query) => setLegacySearch({ path: location.pathname, query })}
          onOpenSidebar={() => setIsSidebarOpen(true)}
        />

        <main className="main-content">
          <Outlet context={{ searchQuery }} />
        </main>
      </div>
    </div>
  );
}
