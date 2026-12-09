import { useEffect, useMemo, useRef, useState } from 'react';
import KGPTLogo from './KGPTLogo';

const ChatTopbar = ({
  isSidebarOpen,
  onToggleSidebar,
  user,
  isAuthenticated,
  onOpenLogin,
  onOpenSettings,
  onOpenPersonalization,
  onLogout,
}) => {
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef(null);

  useEffect(() => {
    if (!isProfileMenuOpen) {
      return;
    }

    const handlePointerDown = (event) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) {
        setIsProfileMenuOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setIsProfileMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isProfileMenuOpen]);

  const avatarInitials = useMemo(() => {
    const source = `${user?.displayName || user?.email || 'Guest'}`.trim();
    if (source.includes('@')) {
      return source.charAt(0).toUpperCase();
    }

    return source
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join('')
      .toUpperCase();
  }, [user]);

  const closeProfileMenu = () => setIsProfileMenuOpen(false);

  return (
    <div className="top-bar">
      <button
        className="menu-btn"
        type="button"
        onClick={onToggleSidebar}
        aria-label={isSidebarOpen ? 'Close sidebar' : 'Open sidebar'}
        aria-expanded={isSidebarOpen}
        aria-controls="kgpt-sidebar"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <line x1="4" y1="6" x2="20" y2="6" />
          <line x1="4" y1="12" x2="20" y2="12" />
          <line x1="4" y1="18" x2="20" y2="18" />
        </svg>
      </button>

      <div className="companion-identity">
        <div className="companion-avatar" aria-hidden="true">
          <KGPTLogo className="brand-mark brand-mark-top" alt="" />
        </div>
        <div className="companion-copy">
          <div className="top-title">Kittu</div>
          <div className="companion-subtitle">
            <span className="companion-status-dot" />
            Your AI companion
          </div>
        </div>
      </div>

      <div className="topbar-actions">
        <button
          className="topbar-icon-btn"
          type="button"
          onClick={onOpenSettings}
          aria-label="Chat settings"
          title="Chat settings"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
            <circle cx="15" cy="7" r="2" />
            <circle cx="9" cy="17" r="2" />
          </svg>
        </button>

        <div className="topbar-profile-menu" ref={profileMenuRef}>
          <button
            className="topbar-profile-btn"
            type="button"
            onClick={
              isAuthenticated
                ? () => setIsProfileMenuOpen((previous) => !previous)
                : onOpenLogin
            }
            aria-label={isAuthenticated ? 'Open profile menu' : 'Sign in'}
            aria-haspopup={isAuthenticated ? 'menu' : undefined}
            aria-expanded={isAuthenticated ? isProfileMenuOpen : undefined}
            title={isAuthenticated ? user?.displayName || user?.email || 'Profile' : 'Sign in'}
          >
            {user?.photoURL ? (
              <img src={user.photoURL} alt="" className="topbar-profile-image" />
            ) : (
              <span className="topbar-profile-initials">{avatarInitials || 'U'}</span>
            )}
          </button>

          {isAuthenticated && isProfileMenuOpen ? (
            <div className="profile-dropdown" role="menu" aria-label="Profile menu">
              <div className="profile-menu-account" role="none">
                <span className="profile-menu-name">
                  {user?.displayName || 'Your account'}
                </span>
                <span className="profile-menu-email">{user?.email}</span>
              </div>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  closeProfileMenu();
                  onOpenPersonalization();
                }}
              >
                Personalization
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  closeProfileMenu();
                  onLogout();
                }}
              >
                Log out
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default ChatTopbar;
