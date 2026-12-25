import { useEffect, useState } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import Dashboard from './pages/Dashboard';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import VerifyEmailPage from './pages/VerifyEmailPage';
import FamilySetupPage from './pages/FamilySetupPage';
import InviteFamilyPage from './pages/InviteFamilyPage';
import FamilyMembersPage from './pages/FamilyMembersPage';
import EmergencyProfilesPage from './pages/EmergencyProfilesPage';
import TasksPage from './pages/TasksPage';
import PurchasesPage from './pages/PurchasesPage';
import DocumentsPage from './pages/DocumentsPage';
import AppliancesPage from './pages/AppliancesPage';
import CalendarPage from './pages/CalendarPage';
import { apiRequest, getStoredToken, saveToken } from './api';
import './App.css';

const MODULE_META = {
  appliances: {
    title: 'Appliances & Maintenance',
    description:
      'Log household appliances, warranty end dates, AMC schedules, and service technician contacts.',
  },
  calendar: {
    title: 'Family Calendar',
    description:
      'View birthdays, festivals, family events, and auto-generated renewal or maintenance dates.',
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
  const [authScreen, setAuthScreen] = useState('landing');
  const [user, setUser] = useState(null);
  const [family, setFamily] = useState(null);
  const [devCode, setDevCode] = useState('');
  const [checkingSession, setCheckingSession] = useState(true);

  const [activeNav, setActiveNav] = useState('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    async function restoreSession() {
      const token = getStoredToken();
      if (!token) {
        setAuthScreen('landing');
        setCheckingSession(false);
        return;
      }
      try {
        const data = await apiRequest('/auth/me');
        setUser(data.user);
        setFamily(data.family);
        if (!data.user.is_verified) {
          setAuthScreen('verify');
        } else if (!data.user.family_id) {
          showFamilySetup(data.user);
        } else {
          setAuthScreen('app');
        }
      } catch (error) {
        if (error.status === 401) {
          saveToken('');
        }
        setUser(null);
        setFamily(null);
        setDevCode('');
        setAuthScreen('landing');
      } finally {
        setCheckingSession(false);
      }
    }
    restoreSession();
  }, []);

  useEffect(() => {
    function handleAuthHistoryPop(event) {
      if (
        event.state?.connectUsAuthScreen === 'family-setup' &&
        user?.is_verified &&
        !user.family_id
      ) {
        setAuthScreen('family-setup');
      } else if (authScreen === 'family-setup') {
        setAuthScreen(
          !user ? 'landing' : user.family_id ? 'app' : 'verify'
        );
      }
    }

    window.addEventListener('popstate', handleAuthHistoryPop);
    return () => window.removeEventListener('popstate', handleAuthHistoryPop);
  }, [authScreen, user]);

  function showFamilySetup(authenticatedUser) {
    if (!authenticatedUser?.id) {
      setAuthScreen('landing');
      return;
    }
    if (!authenticatedUser.is_verified) {
      setAuthScreen('verify');
      return;
    }
    if (authenticatedUser.family_id) {
      setActiveNav('dashboard');
      setAuthScreen('app');
      return;
    }

    if (window.history.state?.connectUsAuthScreen !== 'family-setup') {
      window.history.pushState(
        {
          ...(window.history.state || {}),
          connectUsAuthScreen: 'family-setup',
        },
        '',
        window.location.href
      );
    }
    setAuthScreen('family-setup');
  }

  function handleFamilySetupBack() {
    if (window.history.state?.connectUsAuthScreen === 'family-setup') {
      window.history.back();
    } else {
      setAuthScreen('verify');
    }
  }

  function handleEmailChanged(data) {
    setUser(data.user);
    setDevCode(data.dev_verification_code || '');
    setAuthScreen('verify');
  }

  function handleAuthSuccess(data, remember = true) {
    saveToken(data.token, remember);
    setUser(data.user);
    setFamily(data.family || null);
    setDevCode(data.dev_verification_code || '');

    if (!data.user.is_verified) {
      setAuthScreen('verify');
    } else if (!data.user.family_id) {
      showFamilySetup(data.user);
    } else {
      setActiveNav('dashboard');
      setAuthScreen('app');
    }
  }

  function handleVerified(updatedUser, updatedFamily) {
    setUser(updatedUser);
    setFamily(updatedFamily || null);
    setDevCode('');
    if (!updatedUser.family_id) {
      showFamilySetup(updatedUser);
    } else {
      setActiveNav('dashboard');
      setAuthScreen('app');
    }
  }

  function handleFamilyCreated(createdFamily) {
    setFamily(createdFamily);
    setUser((prev) =>
      prev ? { ...prev, family_id: createdFamily.id, role: 'Family admin' } : prev
    );
    setAuthScreen('invite-family');
  }

  function handleFamilyJoined(joinedFamily) {
    setFamily(joinedFamily);
    setUser((prev) =>
      prev ? { ...prev, family_id: joinedFamily.id, role: 'Member' } : prev
    );
    setActiveNav('dashboard');
    setAuthScreen('app');
  }

  function handleLogout() {
    saveToken('');
    setUser(null);
    setFamily(null);
    setDevCode('');
    setActiveNav('dashboard');
    setAuthScreen('landing');
  }

  if (checkingSession) {
    return (
      <div className="public-shell" style={{ justifyContent: 'center', alignItems: 'center' }}>
        <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>
          Loading Connect.us...
        </p>
      </div>
    );
  }

  if (authScreen === 'landing') {
    return <LandingPage onNavigate={setAuthScreen} />;
  }

  if (authScreen === 'login') {
    return (
      <LoginPage
        onNavigate={setAuthScreen}
        onAuthSuccess={handleAuthSuccess}
      />
    );
  }

  if (authScreen === 'signup') {
    return (
      <SignupPage
        onNavigate={setAuthScreen}
        onAuthSuccess={handleAuthSuccess}
      />
    );
  }

  if (authScreen === 'change-email') {
    return (
      <SignupPage
        user={user}
        changeEmailMode
        onCancelEmailChange={() => setAuthScreen('verify')}
        onEmailChanged={handleEmailChanged}
      />
    );
  }

  if (authScreen === 'verify') {
    return (
      <VerifyEmailPage
        user={user}
        devCode={devCode}
        onVerified={handleVerified}
        onChangeEmail={() => setAuthScreen('change-email')}
        onDevCodeUpdate={setDevCode}
      />
    );
  }

  if (authScreen === 'family-setup') {
    return (
      <FamilySetupPage
        onFamilyCreated={handleFamilyCreated}
        onFamilyJoined={handleFamilyJoined}
        onBack={handleFamilySetupBack}
        onLogout={handleLogout}
      />
    );
  }

  if (authScreen === 'invite-family') {
    return (
      <InviteFamilyPage
        family={family}
        onFinish={(updatedFamily) => {
          if (updatedFamily) setFamily(updatedFamily);
          setActiveNav('dashboard');
          setAuthScreen('app');
        }}
      />
    );
  }

  const activeModule = MODULE_META[activeNav];

  return (
    <div className="app-shell">
      <Sidebar
        activeNav={activeNav}
        onSelectNav={setActiveNav}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        familyName={family?.name}
        user={user}
        onLogout={handleLogout}
      />

      <div className="main-area">
        <Header
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenSidebar={() => setIsSidebarOpen(true)}
          user={user}
        />

        <main className="main-content">
          {activeNav === 'dashboard' ? (
            <Dashboard
              onNavigate={setActiveNav}
              searchQuery={searchQuery}
              user={user}
            />
          ) : activeNav === 'members' ? (
            <FamilyMembersPage
              searchQuery={searchQuery}
              onFamilyUpdated={setFamily}
              user={user}
            />
          ) : activeNav === 'emergency' ? (
            <EmergencyProfilesPage searchQuery={searchQuery} user={user} />
          ) : activeNav === 'tasks' ? (
            <TasksPage searchQuery={searchQuery} />
          ) : activeNav === 'purchases' ? (
            <PurchasesPage searchQuery={searchQuery} user={user} />
          ) : activeNav === 'documents' ? (
            <DocumentsPage searchQuery={searchQuery} user={user} />
          ) : activeNav === 'appliances' ? (
            <AppliancesPage searchQuery={searchQuery} user={user} />
          ) : activeNav === 'calendar' ? (
            <CalendarPage searchQuery={searchQuery} user={user} />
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
