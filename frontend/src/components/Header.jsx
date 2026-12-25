import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import '../styles/Header.css';
import { ROUTES } from '../constants/routes';
import { endSession } from '../services/session';
import { getFirstName, getGreeting, getInitials } from '../utils/format';
import { BellIcon, ChevronDownIcon, LogOutIcon, MenuIcon, SearchIcon, SettingsIcon } from './Icons';

export default function Header({ user, showSearch, searchQuery, onSearchChange, onOpenSidebar }) {
  const searchInputRef = useRef(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const firstName = getFirstName(user?.full_name);
  const greeting = firstName ? `${getGreeting()}, ${firstName}!` : `${getGreeting()}!`;

  function closeMenuOnEscape(event) {
    if (event.key === 'Escape') setIsMenuOpen(false);
  }

  useEffect(() => {
    if (!showSearch) return undefined;
    function focusSearchOnShortcut(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener('keydown', focusSearchOnShortcut);
    return () => window.removeEventListener('keydown', focusSearchOnShortcut);
  }, [showSearch]);

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button type="button" className="mobile-menu-btn" onClick={onOpenSidebar} aria-label="Open navigation menu">
          <MenuIcon size={20} />
        </button>
        <div>
          <h1 className="topbar-greeting">{greeting}</h1>
          <p className="topbar-subtitle">Here&apos;s what&apos;s happening with your family today.</p>
        </div>
      </div>

      <div className="topbar-right">
        {showSearch && (
          <label className="search-box" aria-label="Search this page">
            <SearchIcon className="search-box-icon" size={16} />
            <input
              ref={searchInputRef}
              type="text"
              className="search-box-input"
              placeholder="Search this page..."
              value={searchQuery}
              onChange={(event) => onSearchChange(event.target.value)}
            />
            <kbd className="search-box-kbd">⌘K</kbd>
          </label>
        )}

        <button type="button" className="icon-btn" aria-label="Notifications" title="Notifications">
          <BellIcon size={18} />
        </button>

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
