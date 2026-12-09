const PANEL_CONTENT = {
  settings: {
    title: 'Settings',
    description: 'Manage app preferences and account controls.',
  },
};

const UtilityPanel = ({
  panelKey,
  onClose,
  onDeleteAccount,
  deletingAccount = false,
  deleteAccountError = '',
  isAuthenticated = false,
  theme = 'light',
  onThemeChange,
  nickname = '',
  onNicknameChange,
}) => {
  const panel = PANEL_CONTENT[panelKey] || {
    title: 'Coming Soon',
    description: 'This section is under construction.',
  };

  const isSettingsPanel = panelKey === 'settings';

  return (
    <div className="profile-panel-overlay" role="presentation" onClick={onClose}>
      <aside
        className="profile-panel"
        role="dialog"
        aria-modal="true"
        aria-label={panel.title}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="profile-panel-header">
          <h2>{panel.title}</h2>
          <button
            type="button"
            className="profile-panel-close"
            onClick={onClose}
            aria-label="Close settings"
          >
            ×
          </button>
        </div>

        <div className="profile-section">
          <h3>{isSettingsPanel ? 'General' : 'Coming soon'}</h3>
          {isSettingsPanel ? (
            <div className="settings-fields">
              <div className="settings-field">
                <span id="settings-theme-label">Theme</span>
                <div className="theme-choice-group" role="group" aria-labelledby="settings-theme-label">
                  <button
                    className={`theme-choice ${theme === 'light' ? 'selected' : ''}`}
                    type="button"
                    aria-pressed={theme === 'light'}
                    onClick={() => onThemeChange('light')}
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
                      <circle cx="12" cy="12" r="4" />
                      <path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
                    </svg>
                    <span>Light</span>
                  </button>
                  <button
                    className={`theme-choice ${theme === 'dark' ? 'selected' : ''}`}
                    type="button"
                    aria-pressed={theme === 'dark'}
                    onClick={() => onThemeChange('dark')}
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5 8.5 8.5 0 1 0 20.5 14.2Z" />
                    </svg>
                    <span>Dark</span>
                  </button>
                </div>
              </div>

              <label className="settings-field">
                <span>Your nickname</span>
                <input
                  type="text"
                  value={nickname}
                  onChange={(event) => onNicknameChange(event.target.value)}
                  maxLength={32}
                  placeholder="What should Kittu call you?"
                />
                <span className="settings-hint">Used in greetings and saved on this device.</span>
              </label>
              <p className="settings-save-status" role="status">
                <span className="settings-save-dot" />
                Changes save automatically
              </p>
            </div>
          ) : (
            <p className="profile-empty">{panel.description}</p>
          )}
        </div>

        {isSettingsPanel && isAuthenticated ? (
          <div className="profile-section utility-danger-section">
            <h3>Danger Zone</h3>
            <p className="profile-empty">
              Delete your account and permanently remove your chats, memory profile, and user record
              from Supabase.
            </p>

            {deleteAccountError ? (
              <p className="utility-error-text" role="alert">
                {deleteAccountError}
              </p>
            ) : null}

            <button
              type="button"
              className="profile-delete-btn"
              onClick={onDeleteAccount}
              disabled={deletingAccount}
            >
              {deletingAccount ? 'Deleting account...' : 'Delete account'}
            </button>
          </div>
        ) : null}
      </aside>
    </div>
  );
};

export default UtilityPanel;
