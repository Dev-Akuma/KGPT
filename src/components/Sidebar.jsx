import { memo, useMemo, useState } from 'react';
import KGPTLogo from './KGPTLogo';

const Sidebar = ({
  isOpen,
  onToggleSidebar,
  onClose,
  conversations,
  chatsLoading,
  activeConversationId,
  isAuthenticated,
  onSelectConversation,
  onSelectPersona,
  onDeleteConversation,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const filteredConversations = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) {
      return conversations;
    }

    return conversations.filter((conversation) =>
      conversation.title.toLowerCase().includes(query),
    );
  }, [conversations, searchTerm]);

  return (
    <aside id="kgpt-sidebar" className={`sidebar ${isOpen ? 'open' : 'collapsed'}`}>
      <div className="sidebar-header">
        {isOpen ? (
          <>
            <KGPTLogo className="brand-mark brand-mark-sidebar" />
            <div className="sidebar-title">Messages</div>
            <button className="sidebar-close" onClick={onClose} aria-label="Close sidebar">
              ×
            </button>
          </>
        ) : (
          <button
            className="sidebar-toggle-btn"
            onClick={onToggleSidebar}
            aria-label="Open sidebar"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>
        )}
      </div>

      {isOpen ? (
        <>
          <label className="sidebar-search">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m16 16 4 4" />
            </svg>
            <input
              type="search"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search"
              aria-label="Search conversations"
            />
          </label>

          <section className="sidebar-people" aria-labelledby="sidebar-people-heading">
            <h2 className="sidebar-section-heading" id="sidebar-people-heading">
              People
            </h2>
            <button
              className="persona-item active"
              type="button"
              onClick={onSelectPersona}
              title="Start a conversation with Kittu"
            >
              <span className="persona-avatar">
                <KGPTLogo className="brand-mark" alt="" />
              </span>
              <span className="persona-copy">
                <span className="persona-name">Kittu</span>
                <span className="persona-status">Your AI companion</span>
              </span>
              <span className="persona-online" aria-label="Available" />
            </button>
          </section>

          <section className="sidebar-conversations" aria-labelledby="sidebar-conversations-heading">
            <h2 className="sidebar-section-heading" id="sidebar-conversations-heading">
              Recent chats
            </h2>
            <div className="history-list" role="list" aria-label="Recent conversations">
              {chatsLoading ? (
                <div className="sidebar-status">Loading chats...</div>
              ) : null}

              {!chatsLoading && isAuthenticated && filteredConversations.length === 0 ? (
                <div className="sidebar-status">
                  {searchTerm.trim()
                    ? 'No conversations match your search.'
                    : 'Your conversations will appear here.'}
                </div>
              ) : null}

              {!isAuthenticated && !searchTerm.trim() ? (
                <div className="sidebar-status">Sign in to save your chat history.</div>
              ) : null}

              {isAuthenticated
                ? filteredConversations.map((conversation) => (
                    <div className="history-row" role="listitem" key={conversation.id}>
                      <button
                        className={`history-item ${
                          conversation.id === activeConversationId ? 'active' : ''
                        }`}
                        type="button"
                        onClick={() => onSelectConversation(conversation.id)}
                        title={conversation.title}
                      >
                        <span className="history-item-title">{conversation.title}</span>
                      </button>
                      <button
                        className="history-delete-btn"
                        type="button"
                        aria-label={`Delete conversation ${conversation.title}`}
                        title="Delete conversation"
                        onClick={() => {
                          if (window.confirm('Delete this conversation?')) {
                            onDeleteConversation(conversation.id);
                          }
                        }}
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M3 6h18" />
                          <path d="M8 6V4h8v2" />
                          <path d="m19 6-1 14H6L5 6" />
                          <path d="M10 11v5M14 11v5" />
                        </svg>
                      </button>
                    </div>
                  ))
                : null}
            </div>
          </section>
        </>
      ) : (
        <button
          className="persona-collapsed"
          type="button"
          onClick={onSelectPersona}
          aria-label="Start a conversation with Kittu"
          title="Kittu"
        >
          <KGPTLogo className="brand-mark" alt="" />
        </button>
      )}
    </aside>
  );
};

export default memo(Sidebar);
