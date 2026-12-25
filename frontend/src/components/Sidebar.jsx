import '../styles/Sidebar.css';
import {
  BrandLogoIcon,
  HomeIcon,
  DashboardIcon,
  UsersIcon,
  ShieldPlusIcon,
  FileTextIcon,
  WrenchIcon,
  ShoppingBagIcon,
  CalendarIcon,
  CheckSquareIcon,
  SettingsIcon,
  HelpCircleIcon,
  ChevronDownIcon,
  ChevronRightIcon,
} from './Icons';

const WORKSPACE_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: DashboardIcon },
  { id: 'members', label: 'Family Members', icon: UsersIcon },
  { id: 'emergency', label: 'Emergency Profiles', icon: ShieldPlusIcon },
  { id: 'documents', label: 'Documents', icon: FileTextIcon },
  { id: 'appliances', label: 'Appliances & Maintenance', icon: WrenchIcon },
  { id: 'purchases', label: 'Purchase Requests', icon: ShoppingBagIcon },
  { id: 'calendar', label: 'Calendar', icon: CalendarIcon },
  { id: 'tasks', label: 'Tasks', icon: CheckSquareIcon },
];

export default function Sidebar({
  activeNav,
  onSelectNav,
  isOpen,
  onClose,
  familyName,
  user,
  onLogout,
}) {
  const isAdmin = user?.role === 'Family admin';
  return (
    <>
      {isOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <aside className={`sidebar ${isOpen ? 'sidebar--open' : ''}`}>
        <div className="sidebar-top">
          <div className="brand">
            <BrandLogoIcon size={36} />
            <span className="brand-name">
              <span className="brand-name-dark">Connect</span>
              <span className="brand-name-accent">.us</span>
            </span>
          </div>

          <button type="button" className="workspace-switcher">
            <span className="workspace-switcher-icon">
              <HomeIcon size={16} />
            </span>
            <span className="workspace-switcher-text">
              <span className="workspace-switcher-title">
                {familyName || 'Sharma Family'}
              </span>
              <span className="workspace-switcher-sub">Family workspace</span>
            </span>
            <ChevronDownIcon className="workspace-switcher-chevron" size={14} />
          </button>

          <div className="nav-section-label">WORKSPACE</div>

          <nav className="nav-list" aria-label="Workspace navigation">
            {WORKSPACE_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-item ${isActive ? 'nav-item--active' : ''}`}
                  onClick={() => {
                    onSelectNav(item.id);
                    onClose();
                  }}
                >
                  <Icon className="nav-item-icon" size={17} />
                  <span className="nav-item-label">{item.label}</span>
                  {isActive && (
                    <ChevronRightIcon className="nav-item-chevron" size={14} />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="sidebar-bottom">
          {isAdmin && (
            <button
              type="button"
              className={`nav-item ${activeNav === 'settings' ? 'nav-item--active' : ''}`}
              onClick={() => {
                onSelectNav('settings');
                onClose();
              }}
            >
              <SettingsIcon className="nav-item-icon" size={17} />
              <span className="nav-item-label">Settings</span>
            </button>
          )}
          <button
            type="button"
            className={`nav-item ${activeNav === 'help' ? 'nav-item--active' : ''}`}
            onClick={() => {
              onSelectNav('help');
              onClose();
            }}
          >
            <HelpCircleIcon className="nav-item-icon" size={17} />
            <span className="nav-item-label">Help center</span>
          </button>
          <button
            type="button"
            className="nav-item nav-item--logout"
            onClick={onLogout}
          >
            <span className="nav-item-logout-spacer" />
            <span className="nav-item-label">Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
}
