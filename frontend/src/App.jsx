import { useState } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import Dashboard from './pages/Dashboard';
import './App.css';

const MODULE_META = {
  members: {
    title: 'Family Members',
    description:
      'Manage your family workspace, invite members, and keep shared household roles organized.',
  },
  emergency: {
    title: 'Emergency Profiles (ICE Hub)',
    description:
      'Quick-access blood types, allergies, regular medications, and emergency contacts for every member.',
  },
  documents: {
    title: 'Document Vault & Expiry Engine',
    description:
      'Track passports, insurance policies, ID cards, external cloud links, and automated renewal timelines.',
  },
  appliances: {
    title: 'Appliances & Maintenance',
    description:
      'Log household appliances, warranty end dates, AMC schedules, and service technician contacts.',
  },
  purchases: {
    title: 'Purchase Request Board',
    description:
      'Submit product links with priority levels and track requests from Requested to Delivered.',
  },
  calendar: {
    title: 'Family Calendar',
    description:
      'View birthdays, festivals, family events, and auto-generated renewal or maintenance dates.',
  },
  tasks: {
    title: 'Tasks',
    description:
      'Shared household checklist combining chores with auto-generated document and maintenance tasks.',
  },
  settings: {
    title: 'Settings',
    description:
      'Configure family workspace preferences and automated 30 / 15 / 7-day email alerts.',
  },
  help: {
    title: 'Help Center',
    description:
      'Guides and documentation for using Connect.us with your family.',
  },
};

function App() {
  const [activeNav, setActiveNav] = useState('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const activeModule = MODULE_META[activeNav];

  return (
    <div className="app-shell">
      <Sidebar
        activeNav={activeNav}
        onSelectNav={setActiveNav}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />

      <div className="main-area">
        <Header
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenSidebar={() => setIsSidebarOpen(true)}
        />

        <main className="main-content">
          {activeNav === 'dashboard' ? (
            <Dashboard
              onNavigate={setActiveNav}
              searchQuery={searchQuery}
            />
          ) : (
            <section className="module-placeholder card">
              <span className="status-badge status-badge--purple">
                Module View
              </span>
              <h2 className="module-placeholder-title">
                {activeModule?.title}
              </h2>
              <p className="module-placeholder-desc">
                {activeModule?.description}
              </p>
              <button
                type="button"
                className="btn-primary"
                onClick={() => setActiveNav('dashboard')}
              >
                Back to Dashboard
              </button>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
