import { useEffect, useRef } from 'react';
import '../styles/Header.css';
import { BellIcon, ChevronDownIcon, MenuIcon, SearchIcon } from './Icons';

export default function Header({ searchQuery, onSearchChange, onOpenSidebar }) {
  const searchInputRef = useRef(null);

  useEffect(() => {
    function handleKeyDown(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="mobile-menu-btn"
          onClick={onOpenSidebar}
          aria-label="Open navigation menu"
        >
          <MenuIcon size={20} />
        </button>
        <div>
          <h1 className="topbar-greeting">Good morning, Anisha!</h1>
          <p className="topbar-subtitle">
            Here&apos;s what&apos;s happening with your family today.
          </p>
        </div>
      </div>

      <div className="topbar-right">
        <label className="search-box" aria-label="Search anything">
          <SearchIcon className="search-box-icon" size={16} />
          <input
            ref={searchInputRef}
            type="text"
            className="search-box-input"
            placeholder="Search anything..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
          />
          <kbd className="search-box-kbd">⌘K</kbd>
        </label>

        <button
          type="button"
          className="icon-btn"
          aria-label="Notifications"
          title="Notifications"
        >
          <BellIcon size={18} />
          <span className="notification-dot" aria-hidden="true" />
        </button>

        <button type="button" className="profile-pill">
          <span className="profile-avatar" aria-hidden="true">
            AC
          </span>
          <span className="profile-info">
            <span className="profile-name">Anisha Chandgude</span>
            <span className="profile-role">Family admin</span>
          </span>
          <ChevronDownIcon className="profile-chevron" size={14} />
        </button>
      </div>
    </header>
  );
}
