import { NavLink } from 'react-router';
import '../styles/Sidebar.css';
import { ROUTES } from '../constants/routes';
import { endSession } from '../services/session';
import { classNames } from '../utils/classNames';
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
  ChevronRightIcon,
  LogOutIcon,
} from './Icons';

const WORKSPACE_ITEMS = [
  { to: ROUTES.dashboard, label: 'Dashboard', icon: DashboardIcon },
  { to: ROUTES.members, label: 'Family Members', icon: UsersIcon },
  { to: ROUTES.emergency, label: 'Emergency Profiles', icon: ShieldPlusIcon },
  { to: ROUTES.documents, label: 'Documents', icon: FileTextIcon },
  { to: ROUTES.appliances, label: 'Appliances & Maintenance', icon: WrenchIcon },
  { to: ROUTES.purchases, label: 'Purchase Requests', icon: ShoppingBagIcon },
  { to: ROUTES.calendar, label: 'Calendar', icon: CalendarIcon },
  { to: ROUTES.tasks, label: 'Tasks', icon: CheckSquareIcon },
];

function navItemClass({ isActive }) {
  return classNames('nav-item', isActive && 'nav-item--active');
}

export default function Sidebar({ isOpen, onClose, familyName }) {
  return (
    <>
      {isOpen && <div className="sidebar-backdrop" onClick={onClose} aria-hidden="true" />}
      <aside className={`sidebar ${isOpen ? 'sidebar--open' : ''}`}>
        <div className="sidebar-top">
          <div className="brand">
            <BrandLogoIcon size={36} />
            <span className="brand-name">
              <span className="brand-name-dark">Connect</span>
              <span className="brand-name-accent">.us</span>
            </span>
          </div>

          <div className="workspace-switcher workspace-switcher--static">
            <span className="workspace-switcher-icon">
              <HomeIcon size={16} />
            </span>
            <span className="workspace-switcher-text">
              <span className="workspace-switcher-title">{familyName}</span>
              <span className="workspace-switcher-sub">Family workspace</span>
            </span>
          </div>

          <div className="nav-section-label">WORKSPACE</div>

          <nav className="nav-list" aria-label="Workspace navigation">
            {WORKSPACE_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} className={navItemClass} onClick={onClose}>
                {({ isActive }) => (
                  <>
                    <Icon className="nav-item-icon" size={17} />
                    <span className="nav-item-label">{label}</span>
                    {isActive && <ChevronRightIcon className="nav-item-chevron" size={14} />}
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="sidebar-bottom">
          <NavLink to={ROUTES.profile} className={navItemClass} onClick={onClose}>
            <SettingsIcon className="nav-item-icon" size={17} />
            <span className="nav-item-label">My profile</span>
          </NavLink>
          <button type="button" className="nav-item nav-item--logout" onClick={endSession}>
            <LogOutIcon className="nav-item-icon" size={17} />
            <span className="nav-item-label">Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
}
