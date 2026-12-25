import { useState } from 'react';
import { Link } from 'react-router';
import '../styles/Header.css';
import { ROUTES } from '../constants/routes';
import { GREETING_SUBTITLE } from '../constants/ui';
import { endSession } from '../services/session';
import { formatGreeting, getInitials } from '../utils/format';
import { ChevronDownIcon, LogOutIcon, MenuIcon, SettingsIcon } from './Icons';
import NotificationBell from './NotificationBell';

export default function Header({ user, onOpenSidebar, showGreeting = true }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  function closeMenuOnEscape(event) {
    if (event.key === 'Escape') setIsMenuOpen(false);
  }

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button type="button" className="mobile-menu-btn" onClick={onOpenSidebar} aria-label="Open navigation menu">
          <MenuIcon size={20} />
        </button>
        {showGreeting && (
          <div>
            <h1 className="topbar-greeting">{formatGreeting(user?.full_name)}</h1>
            <p className="topbar-subtitle">{GREETING_SUBTITLE}</p>
          </div>
        )}
      </div>

      <div className="topbar-right">
        <NotificationBell />

        <div className="user-menu" onKeyDown={closeMenuOnEscape}>
          <button
            type="button"
            className="profile-pill"
            aria-haspopup="menu"
            aria-expanded={isMenuOpen}
            onClick={() => setIsMenuOpen((open) => !open)}
          >
            <span className="profile-avatar" aria-hidden="true">
              {getInitials(user?.full_name)}
            </span>
            <span className="profile-info">
              <span className="profile-name">{user?.full_name}</span>
              <span className="profile-role">{user?.role}</span>
            </span>
            <ChevronDownIcon className="profile-chevron" size={14} />
          </button>

          {isMenuOpen && (
            <>
              <div className="user-menu-backdrop" onClick={() => setIsMenuOpen(false)} aria-hidden="true" />
              <div className="user-menu-panel" role="menu">
                <Link to={ROUTES.profile} className="user-menu-item" role="menuitem" onClick={() => setIsMenuOpen(false)}>
                  <SettingsIcon size={15} />
                  My profile
                </Link>
                <button type="button" className="user-menu-item user-menu-item--danger" role="menuitem" onClick={endSession}>
                  <LogOutIcon size={15} />
                  Log out
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
